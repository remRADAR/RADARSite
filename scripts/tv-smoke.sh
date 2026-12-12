#!/usr/bin/env bash
# Android TV emulator smoke test.
#
# WHY THIS IS A FILE AND NOT AN INLINE `script:` BLOCK
# ----------------------------------------------------
# reactivecircus/android-emulator-runner@v2 does NOT run the `script:` input as
# one shell program. It splits the input on newlines and runs EACH LINE as its
# own `sh -c` invocation. Consequences:
#
#   * shell variables do not survive from one line to the next
#     (`PKG="x"` on one line, `echo "$PKG"` on the next prints an empty string)
#   * any multi-line construct (function definition, if/for/while block) is a
#     syntax error, because the shell only ever sees the first line of it
#
# The first CI run proved this on all five legs: the emulator booted fine, then
# the script died immediately with
#     == target:  /  on API  ==
#     /usr/bin/sh: 1: Syntax error: end of file unexpected (expecting "}")
#
# So the whole test lives here and the workflow calls it as ONE line:
#     script: bash scripts/tv-smoke.sh
#
# Inputs (exported by the workflow step):
#   PKG            application id, resolved from the built APK
#   ACT            launchable activity, resolved from the built APK
#   APK            path to the APK
#   API            emulator API level (matrix value)
#   BOOT_DEADLINE  seconds to wait for sys.boot_completed
set -euo pipefail

: "${PKG:?PKG is required}"
: "${ACT:?ACT is required}"
: "${APK:?APK is required}"
: "${API:?API is required}"
BOOT_DEADLINE="${BOOT_DEADLINE:-600}"

echo "== target: $PKG / $ACT on API $API =="

# --- failure report ---------------------------------------------------------
# Written from inside the emulator session, while adb still has a device. The
# workflow's `Report smoke failure` step only cats this file: by the time it
# runs the emulator has been killed, and a bare `adb shell ...` with no device
# blocks forever waiting for one (that is what hung the first run for 43 min).
report() {
  local rc=$?
  if [ "$rc" -ne 0 ]; then
    {
      echo "=== API $API (exit $rc) ==="
      echo "--- logcat (last 120) ---"
      timeout 20 adb logcat -d -v brief 2>/dev/null | tail -120 || echo "no logcat"
      echo "--- package present? ---"
      timeout 20 adb shell pm list packages 2>/dev/null | grep -i radar || echo "package not installed"
      echo "--- focus ---"
      timeout 20 adb shell dumpsys window 2>/dev/null | grep -E "mCurrentFocus|mFocusedApp" || true
    } > /tmp/smoke-report.txt 2>&1
    cat /tmp/smoke-report.txt
  fi
}
trap report EXIT

# --- platform-compat helpers ------------------------------------------------
# `pidof` only exists in toybox from Android 6 onward and is missing or
# unreliable on some API 24 TV images, so fall back to parsing `ps`. Both forms
# are normalised to a bare PID (or empty).
#
# `pidof` can return SEVERAL pids: from API 26 onward the WebView runs in
# sandboxed children named `<pkg>:sandboxed_processN`. Stripping spaces would
# glue them into one bogus number, so take the first token instead.
pkg_pid() {
  local p
  p=$(adb shell pidof "$PKG" 2>/dev/null | tr -d '\r' \
      | awk '{print $1; exit}' || true)
  if [ -z "$p" ]; then
    # API 24 `ps` has no -A flag; plain `ps` lists all processes.
    # Match the NAME column exactly ($NF) so a `:sandboxed_process` child is
    # never mistaken for the app process itself.
    p=$(adb shell ps 2>/dev/null | tr -d '\r' \
        | awk -v pkg="$PKG" '$NF == pkg {print $2; exit}' || true)
  fi
  echo "$p"
}

# `dumpsys window` prints mCurrentFocus on every API, but the field is absent
# on some API 24/28 builds unless the `windows` sub-command is used. Try both
# and concatenate.
focused_window() {
  {
    adb shell dumpsys window 2>/dev/null | tr -d '\r' || true
    adb shell dumpsys window windows 2>/dev/null | tr -d '\r' || true
  } | grep -E "mCurrentFocus|mFocusedApp" || true
}
# ----------------------------------------------------------------------------

# --- assertion 1: the emulator finished booting -----------------------------
adb wait-for-device
ELAPSED=0
while [ "$ELAPSED" -lt "$BOOT_DEADLINE" ]; do
  BOOTED=$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r' || true)
  if [ "$BOOTED" = "1" ]; then echo "boot_completed after ${ELAPSED}s"; break; fi
  sleep 2
  ELAPSED=$((ELAPSED + 2))
done
if [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r' || true)" != "1" ]; then
  echo "::error::Emulator did not finish booting within ${BOOT_DEADLINE}s"
  exit 1
fi

# Some API 24 TV images report boot_completed before the launcher window
# exists; give the home screen a moment so the focus check is not racing it.
sleep 5
adb shell input keyevent 82 || true   # dismiss keyguard

# API 24-28 TV images can come up on a first-run setup overlay (language /
# "accept" screen) that sits above the launcher. It is not the app's fault, but
# it would make the focus assertion fail for the wrong reason, so clear it.
for _ in 1 2 3; do
  adb shell input keyevent KEYCODE_BACK || true
  sleep 1
done
adb shell input keyevent KEYCODE_HOME || true
sleep 2

# --- assertion 2: the APK installs ------------------------------------------
echo "== install =="
INSTALL_OUT=$(adb install -r -t "$APK" 2>&1) || true
echo "$INSTALL_OUT"
echo "$INSTALL_OUT" | grep -q "Success" || {
  echo "::error::APK failed to install on Android TV API $API"
  exit 1
}

adb logcat -c || true

# --- assertion 3: the app launches ------------------------------------------
echo "== launch =="
START_OUT=$(adb shell am start -W -n "$PKG/$ACT" 2>&1) || true
echo "$START_OUT"
echo "$START_OUT" | grep -qE "Status: ok|LaunchState: COLD|LaunchState: WARM" || {
  echo "::error::App did not launch (am start did not report ok)"
  exit 1
}

# Settle: the shell loads the live site over the network, so give the WebView
# time to attach and the first paint to happen.
sleep 25

# --- assertion 4: the process is still alive --------------------------------
echo "== still alive? =="
PID=$(pkg_pid)
if [ -z "$PID" ]; then
  echo "::error::App process is gone 25s after launch - it crashed or was killed"
  adb logcat -d -v brief | tail -200 || true
  exit 1
fi
echo "pid=$PID"

# --- assertion 5: it is still the focused window ----------------------------
echo "== still foreground? =="
FOCUS=$(focused_window)
echo "$FOCUS"
echo "$FOCUS" | grep -q "$PKG" || {
  echo "::error::App is running but no longer the focused window"
  exit 1
}

# --- assertion 6: no crash/ANR dialog on screen -----------------------------
if echo "$FOCUS" | grep -qiE "Application Not Responding|has stopped|isn't responding"; then
  echo "::error::Crash/ANR dialog is on screen"
  exit 1
fi

# --- assertion 7: no crash or ANR in logcat ---------------------------------
# The scan must be scoped to THIS app. A bare `FATAL EXCEPTION` grep matches
# any process on the device, and the Android TV system image ships services
# that crash on their own during boot - on API 28 the DVR service throws
#     E/AndroidRuntime( 3786): FATAL EXCEPTION: AsyncDvrDbTask-0
# while the app under test (pid 3888) is perfectly healthy. That is a false
# failure, so match the app's own pid, its package name, or an ANR naming it.
echo "== crash scan in logcat =="
CRASHES=$(adb logcat -d -v brief 2>/dev/null \
  | grep -E "FATAL EXCEPTION|ANR in $PKG|Force finishing activity.*$PKG" \
  | grep -E "\( *$PID\)|$PKG" || true)
if [ -n "$CRASHES" ]; then
  echo "$CRASHES"
  echo "::error::Crash or ANR recorded in logcat"
  exit 1
fi
echo "no FATAL EXCEPTION / ANR attributable to $PKG (pid $PID)"

# --- assertion 8: the WebView actually painted ------------------------------
# Everything above proves the process is alive and focused. None of it proves
# anything was drawn: a WebView that never loaded its URL leaves a healthy,
# focused, blank screen. Capture a frame and reject it if it is a flat colour.
#
# The capture is retried because `screencap` can return a partially-written PNG
# on a slow emulator, and because the first frame after a cold start can
# legitimately still be the splash.
echo "== did the WebView paint? =="
PAINT_OK=0
for attempt in 1 2 3; do
  timeout 30 adb exec-out screencap -p > "/tmp/tv-paint-$API.png" 2>/dev/null || true
  if [ -s "/tmp/tv-paint-$API.png" ] \
     && python3 scripts/check-tv-screenshot.py "/tmp/tv-paint-$API.png"; then
    PAINT_OK=1
    break
  fi
  echo "paint check attempt $attempt did not pass; retrying in 5s"
  sleep 5
done
if [ "$PAINT_OK" -ne 1 ]; then
  # Keep the blank frame for the artifact upload, otherwise a paint failure
  # would leave nothing to look at.
  cp "/tmp/tv-paint-$API.png" "/tmp/tv-api-$API.png" 2>/dev/null || true
  echo "::error::The app is running and focused but the WebView painted nothing (blank screen) on API $API"
  adb logcat -d -v brief 2>/dev/null \
    | grep -iE "chromium|webview|console|net::|ERR_" | tail -40 || true
  exit 1
fi

# --- assertion 9: D-pad navigation does not kill it -------------------------
echo "== D-pad smoke: focus must move and the app must survive =="
for k in DPAD_DOWN DPAD_DOWN DPAD_RIGHT DPAD_LEFT DPAD_UP; do
  adb shell input keyevent "$k"
  sleep 0.4
done
adb shell input keyevent DPAD_CENTER
sleep 2
adb shell input keyevent KEYCODE_BACK
sleep 2

PID2=$(pkg_pid)
if [ -z "$PID2" ]; then
  echo "::error::App died during D-pad navigation"
  adb logcat -d -v brief | tail -200 || true
  exit 1
fi
echo "survived D-pad navigation, pid=$PID2"

CRASHES2=$(adb logcat -d -v brief 2>/dev/null \
  | grep -E "FATAL EXCEPTION|ANR in $PKG" \
  | grep -E "\( *$PID2\)|$PKG" || true)
if [ -n "$CRASHES2" ]; then
  echo "$CRASHES2"
  echo "::error::Crash or ANR after D-pad navigation"
  exit 1
fi

echo "== screenshot =="
timeout 30 adb exec-out screencap -p > "/tmp/tv-api-$API.png" || true
ls -l "/tmp/tv-api-$API.png" || true

echo "SMOKE TEST PASSED on Android TV API $API"
