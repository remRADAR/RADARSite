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

It runs on a matrix of two API levels, both with the `android-tv` system image
(no Google Play Services — the stricter case, since the app must not need GMS):

| API | Android | Stands in for |
|---|---|---|
| 30 | Android 11 TV | Mi Box S, Fire TV Stick 4K, first-gen TCL/Hisense |
| 34 | Android 14 TV | Chromecast with Google TV, Shield TV, current Sony/Philips |

Profile `tv_1080p`, `arch: x86`, `-gpu swiftshader_indirect`, headless.

### What it asserts, in order

1. **Boot** — `sys.boot_completed` reaches `1` within 180 s, else fail.
2. **Install** — `adb install -r -t` output contains `Success`, else fail
   (catches `INSTALL_FAILED_NO_MATCHING_ABIS`, a bad minSdk, a manifest merge
   error).
3. **Launch** — `am start -W` reports `Status: ok` / `LaunchState: COLD|WARM`,
   else fail. Package and activity are read from the APK with `aapt2`, not
   hardcoded, so a rename cannot silently pass.
4. **Stays up** — after a 25 s settle (the shell loads the live site over the
   network), `pidof <pkg>` must still return a PID. Empty → fail with the last
   200 logcat lines.
5. **Still foreground** — `dumpsys window` `mCurrentFocus` must contain the
   package. Catches a launch that immediately bounces back to the TV launcher.
6. **No crash/ANR** — logcat must contain no `FATAL EXCEPTION`, `ANR in <pkg>`
   or `Force finishing activity … <pkg>`.
7. **D-pad survives** — sends `DPAD_DOWN ×2`, `DPAD_RIGHT`, `DPAD_LEFT`,
   `DPAD_UP`, `DPAD_CENTER`, `KEYCODE_BACK`; the process must still be alive and
   logcat still clean. This is the only automated check that the remote path
   does not kill the app.
8. **Screenshot** — `screencap` uploaded as `tv-smoke-screenshot-api-<n>` even
   on failure, so a red run is diagnosable.

The job is skipped for `assembleTvRelease` (that path needs
`keystore.properties` and is not what this gate covers).

### Run it locally

```bash
sdkmanager --install "system-images;android-34;android-tv;x86"
avdmanager create avd -n radartv -k "system-images;android-34;android-tv;x86" -d tv_1080p
emulator -avd radartv -no-window -gpu swiftshader_indirect &
adb wait-for-device
adb install -r android/app/build/outputs/apk/tv/debug/app-tv-debug.apk
adb shell am start -W -n net.radarcharts.app.debug/net.radarcharts.app.MainActivity
sleep 25 && adb shell pidof net.radarcharts.app.debug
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
| Android TV emulator (x86_64) | 24–34 | x86_64 | config |
| Android TV emulator (x86) | 24–30 | x86 | config |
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
