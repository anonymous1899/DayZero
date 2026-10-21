# Android builds on Windows

Run from the original project directory:

```powershell
npm run android:apk
# For a deliberate native-cache reset:
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/build-android.ps1 -Variant Debug -Clean
```

For a fresh Git clone, first run `npm ci` and
`npx expo prebuild --platform android --no-install`. The generated root Android
project is ignored by Git; custom native source lives in `modules/dayzero-focus`
and persistent Expo configuration lives in `app.json` and `plugins/`. Do not
regenerate an existing customized Android project just to clear caches.

The script stages the project and installed dependencies at the physical path
`C:\DayZeroBuild`. The original source, assets, dependency tree and custom native
module stay in place. Do not point BuildRoot at another project. An ownership
marker prevents accidental reuse of an unrelated directory. The build script
backs up Android configuration, local modules and Expo plugins in the workspace's
`work/android-native-<timestamp>` directory before cleaning native caches.

The script requires installed dependencies, a generated Android project, Node,
a full JDK and Android SDK. In this workspace it locates the existing local
toolchain under `work/`; JAVA_HOME, ANDROID_HOME and GRADLE_USER_HOME can override
that discovery. The optional S: mapping shortens only SDK/cache paths. The app
itself uses a real short directory because Expo package discovery resolves SUBST
project aliases to their original physical locations.

## Findings

- Original project: `C:\Users\aliad\Documents\Codex\2026-10-19\i\outputs\DayZero`.
- Windows `LongPathsEnabled` is 0. No registry modification was made.
- The failed CMake log explicitly warned that generated object paths exceeded
  `CMAKE_OBJECT_PATH_MAX=250`, including gesture-handler, screens and safe-area.
- Reusing generated autolinking and CMake state across C:, R: and S: left mixed
  absolute paths. Editing autolinking JSON was not a durable fix: discovery can
  expand package locations back to the long physical path.
- No future-dated files were found in the checked Reanimated, Expo core and
  CMake input trees. The original Ninja message alone does not prove clock skew.
- Ninja 1.10.2 shipped with SDK CMake 3.22.1. The local SDK's Ninja was updated
  to official Ninja 1.13.2; an isolated long-path test still regenerated, so a
  Ninja update alone did not solve the failure.

The selected template toolchain is React Native 0.86.3 / Expo 57, AGP 8.12.0,
Gradle 9.3.1, Kotlin 2.1.20, NDK 27.1.12297006 (Clang 18.0.2), CMake 3.22.1,
compile/target SDK 36, minimum SDK 24. Reanimated 4.5.1's installed compatibility
metadata supports React Native 0.86 and Worklets 0.10.x; this app uses 0.10.1.
New Architecture and Hermes remain enabled. No dependency downgrade was applied.

The clean operation removes staged Android Gradle project state and generated
native `build` / `.cxx` directories. Downloaded Gradle dependencies and installed
packages are retained. Package `build/` and `dist/` directories containing shipped
JavaScript must be copied, not treated as disposable native caches. The script
does not run Expo prebuild or edit `build.ninja`.

The clean debug build succeeded, followed by an incremental build in 7m 20s
(31 tasks executed, 536 up to date). Neither successful build reported the old
Ninja manifest loop or CMake path-length warnings. APK signature, ZIP integrity,
alignment and required ARM libraries were verified; see [validation](../VALIDATION.md).
The helper defaults to one Gradle worker to reduce peak memory use on this
8 GB machine. Use `-Workers 2` on a machine with more memory. `-StageOnly`
synchronizes the owned build copy without invoking Gradle. Staging mirrors
current source files while excluding native caches, so deleted app files do
not linger in later builds.

## If Ninja regeneration occurs again

Use the exact failing ABI directory printed by Gradle:

```powershell
& "$env:ANDROID_HOME\cmake\3.22.1\bin\ninja.exe" -C '<failing .cxx ABI directory>' -d explain -n
```

Inspect the first dirty/missing input, its actual path and timestamp. Check
`CMakeCache.txt`, `CMakeFiles/VerifyGlobs.cmake` and the generated autolinking JSON
for obsolete roots. Fix the input/path/toolchain, then clean that generated
cache. Do not edit generated Ninja rules or disable regeneration.

Reanimated's official [Windows build guide](https://docs.swmansion.com/react-native-reanimated/docs/guides/building-on-windows/)
documents compatible toolchains, short paths, modern Ninja and cache cleanup.

## Output and use

Gradle's debug output is
`C:\DayZeroBuild\android\app\build\outputs\apk\debug\app-debug.apk`.
After a successful build, the script verifies the file exists and copies it to
`../DayZero-Android-Debug.apk` beside the original project, then prints SHA-256.
Debug builds use Expo's development client and need a Metro development server.
A Release build embeds JavaScript; use `-Variant Release` when a standalone test
APK is required. The template's debug signing key is for local testing, not a
production store signing identity.


For a warm build after all dependencies are cached, `scripts/build-android.ps1 -Variant Release -Offline` avoids repository lookups. Omit `-Offline` on the first build. The mirror protects native caches discovered in both the original dependencies and the owned staged checkout, including caches that never existed in the original source tree. The helper prefers its local SDK/JDK over unrelated inherited environment paths.
