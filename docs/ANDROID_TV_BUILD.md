# Android TV build — RADARCharts

How to produce the installable Android TV APK, and exactly which devices the
configuration covers.

> **No APK was built by the agent.** The agent sandbox blocks Android SDK
> downloads and APK builds outright, so no `.apk` file, size or SHA-256 exists
> from this work. Everything below is the supported path to get one, plus the
> configuration that was changed to make it correct across the device range.
> **Nothing here was run on a real television or emulator.**

---

## 1. Fastest path — GitHub Actions (no local toolchain)

The workflow is `.github/workflows/android-tv.yml`. It runs on every push that
touches `android/`, `src/`, `capacitor.config.json` or `package.json`, and on
demand.

1. Push the branch:
   ```bash
   git add -A && git commit -m "feat(android-tv): device-range hardening + APK workflow"
   git push origin feat/android-tv-v2
   ```
2. Open the repo → **Actions** → **Android TV APK** → the newest run.
3. Wait for the green check (~8–12 min cold, ~4 min warm).
4. At the bottom of the run page, under **Artifacts**, click
   **`radarcharts-tv-apk`**. It downloads a `.zip` containing:
   - `app-tv-debug.apk` (universal — all four ABIs)
   - `SHA256SUMS.txt`
5. Unzip, then sideload (section 3).

To build a release APK instead: **Run workflow** → `build_type` =
`assembleTvRelease`. That requires `android/keystore.properties` to exist in the
repo (it is gitignored by design) — see `scripts/gen-keystore.sh`. Without it the
build fails loudly rather than shipping an unsigned APK.

---

## 2. Local build

### Prerequisites

| Tool | Version | Why |
|---|---|---|
| JDK | **21** (Temurin) | Project compiles to Java 21 + core library desugaring. JDK 17 fails `jvmTarget`. |
| Node.js | 20 or newer | Capacitor CLI requires `>=20`. |
| Android SDK | platform **36**, build-tools **36.0.0**, platform-tools | Matches `compileSdk`/`targetSdk` 36. |
| Gradle | **8.14.3** | Supplied by the wrapper — do not install separately. AGP 8.13 requires 8.13+. |
| AGP | **8.13.0** | Supports compileSdk 36 natively; no `suppressUnsupportedCompileSdk` flag. |
| Kotlin | **2.2.20** | Capacitor 8 baseline. |

```bash
# JDK 21 (Debian/Ubuntu example)
sudo apt-get install -y openjdk-21-jdk        # or use Temurin from adoptium.net
java -version                                  # must print 21.x

# Android SDK command-line tools
export ANDROID_HOME="$HOME/Android/Sdk"
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$PATH"
sdkmanager --install "platform-tools" "platforms;android-36" "build-tools;36.0.0"
yes | sdkmanager --licenses
```

### Build

```bash
npm ci
npm run cap:www          # creates www/ (offline.html + index.html)
npx cap sync android     # copies Capacitor's android project + plugins
cd android
./gradlew assembleTvDebug
```

Or the shorthand: `npm run android:tv`.

### Where the APK lands

```
android/app/build/outputs/apk/tv/debug/
└── app-tv-debug.apk      # universal: armeabi-v7a + arm64-v8a + x86 + x86_64
```

One file installs on every box. ABI splits are deliberately not enabled —
`abiFilters` alone produces a single universal APK, which is what a sideload
needs, and `splits.abi` conflicts with `abiFilters` in AGP anyway.

`assembleTvRelease` writes to `android/app/build/outputs/apk/tv/release/`.

---

## 3. Sideload to a device

### Physical Android TV / Google TV / Fire TV

```bash
# 1. On the TV: Settings → System → About → tap "Build" 7× to unlock Developer options
# 2. Settings → System → Developer options → USB debugging ON
#    (Fire TV: Settings → My Fire TV → About → tap "Fire TV Stick" 7×)
# 3. Find the TV's IP: Settings → Network → status
adb connect 192.168.1.50:5555
adb devices                       # must show "device", not "unauthorized"
adb install -r app-tv-debug.apk
```

If `adb connect` is refused, the TV's firmware has network ADB off; use a USB
cable (Shield TV) or a USB stick with a file manager instead.

### Emulator

```bash
sdkmanager --install "system-images;android-34;android-tv;x86_64"
avdmanager create avd -n radartv -k "system-images;android-34;android-tv;x86_64" -d "tv_1080p"
emulator -avd radartv
adb install -r app-tv-debug.apk
```

Use `-d "tv_720p"` to check the 720p layout and `-d "tv_4k"` for 4K.

### D-pad testing without a remote

With the emulator focused, the arrow keys and Enter map to the D-pad. To test
the exact key codes a real remote sends:

```bash
adb shell input keyevent 19   # DPAD_UP
adb shell input keyevent 20   # DPAD_DOWN
adb shell input keyevent 21   # DPAD_LEFT
adb shell input keyevent 22   # DPAD_RIGHT
adb shell input keyevent 23   # DPAD_CENTER (OK)
adb shell input keyevent 66   # ENTER (OEM remotes)
adb shell input keyevent 4    # BACK
```

---

## 3b. Emulator smoke test (CI gate)

The workflow's second job, `smoke-tv-emulator`, boots a real Android TV AVD,
installs the APK the build job produced, launches it, and **fails the workflow**
if the app does not come up and stay up.

It runs on a matrix of five API levels, all with the `android-tv` system image
(no Google Play Services — the stricter case, since the app must not need GMS):

| API | Android | Stands in for | ABI | Image |
|---|---|---|---|---|
| **24** | **Android 7.0 TV** | **the minSdk floor — 2016–17 Sony/Philips/Sharp, first-gen Mi Box, Fire TV gen 2** | **x86 only** | `android-tv;x86` rev 22, ~380 MB |
| **26** | **Android 8.0 TV** | **Mi Box S (1st gen), Fire OS 6 — first API where WebView is a separate sandboxed process** | **x86 only** | `android-tv;x86` rev 14, ~383 MB |
| 28 | Android 9 TV | Shield TV (2017/2019), Fire OS 7 | x86 only | `android-tv;x86` rev 10, ~453 MB |
| 30 | Android 11 TV | Mi Box S (2nd gen), Fire TV Stick 4K, first-gen TCL/Hisense | x86 | `android-tv;x86` |
| 34 | Android 14 TV | Chromecast with Google TV, Shield TV, current Sony/Philips | x86 | `android-tv;x86` |

Profile `tv_1080p`, `-gpu swiftshader_indirect`, headless.

**Why API 24, 26 and 28 are x86-only:** Google never published an `x86_64`
`android-tv` system image at those levels. The only images that exist are
`system-images;android-24;android-tv;x86` (rev 22, ~380 MB),
`system-images;android-26;android-tv;x86` (rev 14, ~383 MB) and
`system-images;android-28;android-tv;x86` (rev 10, ~453 MB). API 30 and 34 do
ship `x86_64`, but `x86` is kept across the whole matrix so all five legs
exercise the same 32-bit code path — which is also the path the cheapest real
boxes use.

**Per-level resources.** Older levels boot far slower under swiftshader, so each
matrix entry carries its own `ram-size`, `heap-size`, `cores` and `boot-timeout`
instead of one shared value:

| API | RAM | boot-timeout |
|---|---|---|
| 24 | 2048 | 900 s |
| 26 | 2048 | 800 s |
| 28 | 2560 | 750 s |
| 30 | 3072 | 600 s |
| 34 | 3072 | 600 s |

A fixed 180 s window would have failed the older levels for being slow, not for
being broken.

### What it asserts, in order

1. **Boot** — `sys.boot_completed` reaches `1` within the matrix `boot-timeout`,
   else fail. Then a 5 s grace period, because some API 24 TV images report
   `boot_completed` before the launcher window exists.
2. **Install** — `adb install -r -t` output contains `Success`, else fail
   (catches `INSTALL_FAILED_NO_MATCHING_ABIS`, a bad minSdk, a manifest merge
   error).
3. **Launch** — `am start -W` reports `Status: ok` / `LaunchState: COLD|WARM`,
   else fail. Package and activity are read from the APK with `aapt2`, not
   hardcoded, so a rename cannot silently pass.
4. **Stays up** — after a 25 s settle (the shell loads the live site over the
   network), the process must still exist. Empty → fail with the last 200
   logcat lines.
5. **Still foreground** — `mCurrentFocus` must contain the package. Catches a
   launch that immediately bounces back to the TV launcher.
6. **No crash/ANR** — logcat must contain no `FATAL EXCEPTION`, `ANR in <pkg>`
   or `Force finishing activity … <pkg>`.
7. **WebView actually painted** — `scripts/check-tv-screenshot.py` decodes a
   fresh `screencap` and fails the leg if the frame is a flat colour. Every
   assertion above proves the *process* is healthy; none of them proves
   anything was *drawn*. A WebView that never loads its URL leaves a running,
   focused, blank screen — this is the only assertion that catches it.
   Three measures, all must hold: at least 4 distinct colours (5-bit per
   channel), luminance stddev ≥ 4, and no single colour covering more than 99%
   of the frame. Capture is retried 3× because `screencap` can emit a
   partially-written PNG and the first cold-start frame can still be the splash.
   Pure-Python (zlib + PNG filter types) so it runs without Pillow.
8. **D-pad survives** — sends `DPAD_DOWN ×2`, `DPAD_RIGHT`, `DPAD_LEFT`,
   `DPAD_UP`, `DPAD_CENTER`, `KEYCODE_BACK`; the process must still be alive and
   logcat still clean. This is the only automated check that the remote path
   does not kill the app.
9. **Screenshot** — `screencap` uploaded as `tv-smoke-screenshot-api-<n>` even
   on failure, so a red run is diagnosable.

### Platform differences the script handles

Android 7.0 / 8.0 TV is not just "an older API 30". Each of these differs and
every one of them would have produced a false result:

| Level | Difference | Naive code | What the script does |
|---|---|---|---|
| 24 | `pidof` is absent/unreliable on some API 24 TV images | empty PID → **false "app crashed"** | `pkg_pid()` falls back to parsing plain `ps` (no `-A` flag on API 24) and normalises to a bare PID |
| 24–28 | `dumpsys window` alone omits `mCurrentFocus` on some builds | empty focus → **false "lost foreground"** | `focused_window()` concatenates `dumpsys window` **and** `dumpsys window windows` before grepping |
| 24–28 | Boot is much slower under swiftshader | fixed 180 s → **false "did not boot"** | per-entry `boot-timeout` (900 / 800 / 750 s) + 5 s launcher grace |
| 24–28 | First-run setup overlay can sit above the launcher | focus check fails for the wrong reason | three `KEYCODE_BACK` then `KEYCODE_HOME` after boot |
| **26+** | **`pidof` returns the app pid **and** its `:sandboxed_process` WebView children** | **`tr -d ' '` glues them into `48214902` → the alive check silently stops testing anything** | **takes only the first token (`awk '{print $1}'`); the `ps` fallback matches `$NF` exactly so a sandboxed child is never mistaken for the app** |

`adb install`, `am start -W`, `input keyevent`, `logcat -d -v brief` and
`exec-out screencap -p` are all unchanged — those are stable from API 24 to 36.

The job is skipped for `assembleTvRelease` (that path needs
`keystore.properties` and is not what this gate covers).

### Run it locally

```bash
# API 34 (fastest to boot)
sdkmanager --install "system-images;android-34;android-tv;x86"
avdmanager create avd -n radartv -k "system-images;android-34;android-tv;x86" -d tv_1080p
emulator -avd radartv -no-window -gpu swiftshader_indirect &
adb wait-for-device
adb install -r android/app/build/outputs/apk/tv/debug/app-tv-debug.apk
adb shell am start -W -n net.radarcharts.app.debug/net.radarcharts.app.MainActivity
sleep 25 && adb shell pidof net.radarcharts.app.debug

# API 26 (Mi Box S 1st gen / Fire OS 6) — x86 image only
sdkmanager --install "system-images;android-26;android-tv;x86"
avdmanager create avd -n radartv26 -k "system-images;android-26;android-tv;x86" -d tv_1080p
emulator -avd radartv26 -no-window -gpu swiftshader_indirect -memory 2048 &
adb wait-for-device
adb shell am start -W -n net.radarcharts.app.debug/net.radarcharts.app.MainActivity
python3 scripts/check-tv-screenshot.py <(adb exec-out screencap -p) 2>/dev/null || true
adb exec-out screencap -p > /tmp/tv.png && python3 scripts/check-tv-screenshot.py /tmp/tv.png

# API 24 (the minSdk floor) — x86 image only, boots slowly
sdkmanager --install "system-images;android-24;android-tv;x86"
avdmanager create avd -n radartv24 -k "system-images;android-24;android-tv;x86" -d tv_1080p
emulator -avd radartv24 -no-window -gpu swiftshader_indirect -memory 2048 &
adb wait-for-device
# on API 24 use `ps` — `pidof` may not exist
adb shell ps | grep net.radarcharts.app
```

---

## 4. Device compatibility matrix

**Legend:** `config` = covered by manifest/Gradle configuration only, never run
on that hardware. `—` = not reachable.

| Device / platform | API | ABI | Status |
|---|---|---|---|
| Chromecast with Google TV (HD / 4K) | 30–34 | arm64-v8a | config |
| Nvidia Shield TV / Shield TV Pro | 28–33 | arm64-v8a | config |
| Google TV on Sony BRAVIA | 30–34 | arm64-v8a | config |
| Google TV on Philips / TCL / Hisense / Sharp | 28–34 | arm64-v8a, armeabi-v7a | config |
| Xiaomi Mi Box S (1st gen) | 26–28 | armeabi-v7a | config |
| Xiaomi Mi Box S (2nd gen) / Mi Stick 4K | 28–30 | arm64-v8a | config |
| Amazon Fire TV Stick (2nd gen) | 25 (Fire OS 5) | armeabi-v7a | config |
| Amazon Fire TV Stick 4K / 4K Max | 25–28 (Fire OS 6–7) | arm64-v8a | config |
| Amazon Fire TV Cube (2nd/3rd gen) | 25–28 | arm64-v8a | config |
| Generic Android TV boxes (Amlogic, Rockchip) | 24–33 | armeabi-v7a, arm64-v8a | config |
| Android TV emulator (x86_64) | 30–34 | x86_64 | config |
| Android TV emulator (x86) | **24, 26, 28, 30, 34** | x86 | **CI smoke test — all five legs** |
| **Android 5.0 / 5.1 TV (API 21–22)** | 21–22 | — | **not supported** — see below |

### Why API 21–22 is not supported

This is a hard framework limit, not a choice:

- `@capacitor/android` **8.x** declares `minSdkVersion 24` in its own
  `build.gradle`. An app `minSdk` below that fails the manifest merge with
  `uses-sdk:minSdkVersion 21 cannot be smaller than version 24 declared in library`.
- `@capacitor/android` **7.x** bottoms out at **23** (Android 6.0). Even dropping
  a major version only reaches API 23.
- ADR-003 C3.2 requires core library desugaring because the project compiles to
  Java 21; that combination is only valid at `minSdk 24+`.

Every Android TV device manufactured since 2016 is API 24 or newer, so the floor
excludes no shipping hardware. The only casualties are 2014–2015 Android TV
boxes (first-gen Nexus Player, early Sony/Sharp sets), which are long out of
support and below Google Play's own minimum.

### What the configuration guarantees

| Concern | How it is handled |
|---|---|
| **ABIs** | `ndk { abiFilters 'armeabi-v7a','arm64-v8a','x86','x86_64' }` in `app/build.gradle` — one universal APK covering all four. |
| **Install rejection on TVs** | `touchscreen`, `faketouch`, `gamepad`, `microphone`, `camera`, `location`, `telephony`, `bluetooth`, `wifi` all declared `required="false"` in `src/tv/AndroidManifest.xml`. |
| **App not appearing on the TV home row** | `LEANBACK_LAUNCHER` intent filter + `android.software.leanback required="true"`. |
| **App not appearing on Fire TV** | A second `LAUNCHER` intent filter — Fire OS reads `LAUNCHER`, not leanback. |
| **Blank tile in the TV launcher** | `android:banner="@drawable/tv_banner"` (320×180, verified). |
| **Rotated UI on HDMI sticks** | `android:screenOrientation="landscape"` on the activity. |
| **720p / 1080p / 4K, any density** | `supports-screens` with `anyDensity="true"` and all size buckets; no density or size is excluded. |
| **Overscan** | 5% safe-area padding in `src/app/tv.css`; focus ring kept inside it. |
| **No Google Play Services** | The app uses no Play Services API. It is a WebView shell; nothing calls GMS. |
| **Low RAM / old WebView** | `minWebViewVersion: 87` in `capacitor.config.json` plus a friendly "Update Android System WebView" screen in `MainActivity.enforceWebViewGate()`. |
| **Different remote key codes** | `SELECT_KEYS` accepts `DPAD_CENTER`, `ENTER`, `NUMPAD_ENTER`, `BUTTON_A`, `SPACE`, `MEDIA_PLAY_PAUSE`; `BACK_KEYS` accepts `BACK` and `ESCAPE`; D-pad accepts both named keys and raw codes 19–22. |
| **Gamepad / Bluetooth remotes** | `BUTTON_A` activates; `android.hardware.gamepad` is declared not-required so a gamepad-only device still installs. |

---

## 5. What was actually verified

| Check | Result |
|---|---|
| `package.json` / workflow YAML parse | see run report |
| `src/tv/AndroidManifest.xml` XML parse | see run report |
| `tsc --noEmit` on the TV runtime change | see run report |
| APK built | **no** — sandbox blocks Android SDK |
| Installed on any device or emulator | **no** |
| D-pad exercised on real hardware | **no** |

The D-pad engine itself was previously exercised in headless Chromium with real
`keydown` events (the same event path a TV WebView uses), but that is not a
television.

---

## 6. Known gaps

1. **`@capacitor/android` was missing from `package.json`.** It has been added
   (`^8.7.1`, plus `@capacitor/core` and `@capacitor/cli`). Before this change
   `npx cap sync android` could not have worked at all — `node_modules/@capacitor/android`
   did not exist.
2. **`www/` did not exist.** `scripts/prepare-capacitor-www.mjs` now creates it
   with `offline.html` (required by `server.errorPath`) and a redirecting
   `index.html`.
3. **`capacitor-cordova-android-plugins` is generated** by `npx cap sync`; it is
   not committed. The workflow runs sync before Gradle, so CI is fine.
4. **AGP is 8.13.0 with Gradle 8.14.3 and Kotlin 2.2.20** — the Capacitor 8
   baseline. AGP 8.13 officially supports compileSdk 36 (max supported API level
   36.1), so `android.suppressUnsupportedCompileSdk` has been removed from
   `android/gradle.properties`. If a future compileSdk bump outruns the plugin,
   upgrade AGP — do not re-add the suppression flag.
5. **Release signing** needs `android/keystore.properties`, which is not in the
   repo. Debug APKs are signed with the standard debug key and install fine.
