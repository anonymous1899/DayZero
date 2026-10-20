# Validation — 20 October 2026

## Passed in this workspace

- 26 automated tests: habit economy/date/contract behavior, notification scheduling, native SVG regression, cloud authentication/sync/idempotency/squad/erasure and Firestore rules attack matrix. All passed after the gRPC patch.
- App TypeScript check and backend TypeScript compilation.
- Expo SDK 57 dependency alignment check.
- Expo detects the local `dayzero-focus` Android module through autolinking.
- Android debug APK native build succeeded for ARM64 and ARM32 (567 tasks; first clean build 1h 7m). The custom focus Kotlin module compiled and is present in the APK's DEX files.
- Repeat build through the permanent helper succeeded in 7m 20s: 31 tasks executed and 536 up to date. No manifest regeneration loop or native compilation failure returned.
- APK signature (v2), ZIP integrity, 16 KB packaging alignment, package identity (`app.dayzero.mobile`), minimum SDK 24 and target SDK 36 verified. Required app, Reanimated, Worklets and Expo core native libraries exist for both ARM architectures.
- APK output: `C:\DayZeroBuild\android\app\build\outputs\apk\debug\app-debug.apk`; delivered copy: `../DayZero-Android-Debug.apk` (141,044,356 bytes). SHA-256: `a4708caa9d90fda07f596555f706c38900461829d69fd4b50f22faef37cfccc2`.
- Android, iOS and browser JavaScript production exports. These do not compile the new Kotlin module or prove native runtime correctness.

## Errors fixed

- Removed literal spaces rendered as text inside the island SVG. These caused React Native's “Text strings must be rendered within a Text component” error. Added a source-level regression check.
- Replaced the SDK 57 notifications barrel import with targeted local-notification imports. The barrel eagerly required `ExpoTopicSubscriptionModule`, absent from the user's Expo Go 57.0.9 Android client. No remote push/topic APIs are used by DayZero. Recheck these package subpaths on any notifications upgrade.
- Added a dedicated Android focus-notification channel and foreground notification presentation handler.
- Pinned Reanimated 4.5.1 and Worklets 0.10.1 to Expo 57's bundled native versions. Automatically installed newer peers were incompatible with the Expo core peer range.
- Overrode transitive `@grpc/grpc-js` to patched 1.14.6; reran backend/security tests.

## Outstanding verification and release work

- The debug APK is signed with the template's Android debug key and requires Metro (`npx expo start --dev-client`) because it does not embed the JavaScript bundle. It is a development build, not a standalone production release. Physical-device testing of blocking, DND, lifecycle and timer cleanup remains pending. No device was connected. Expo Go cannot test the custom native controls.
- iOS automatic app blocking is not implemented. It requires Apple's Family Controls entitlement and additional native Screen Time extension work. iOS Focus must be enabled by the user.
- No claim of compatibility with every device. See [device matrix and native test checklist](docs/COMPATIBILITY.md).
- No live Firebase deployment, real store purchase, signed iOS build or store approval was tested. Existing release setup still requires real service/account configuration.
- Production dependency audit still reports **40 affected package entries: 20 high and 20 moderate, zero critical**. This includes inherited toolchain advisories and backend/transitive packages; it does not mean 40 independent exploitable app bugs. The audit initially reported 44 entries; patching gRPC removed four inherited entries. See [audit JSON](docs/DEPENDENCY-AUDIT.json). Remaining advisories require upstream patches or reviewed dependency changes before release. Do not apply `npm audit fix --force`: suggested changes include incompatible Expo downgrades.
- Current published `braces` 3.0.3 and `node-forge` 1.4.0 remain flagged without a published patched version at audit time. The `uuid` and URI decoder changes suggested by the audit cross dependency API/major boundaries and were not blindly forced into the SDK-pinned tree.

The live Expo logs identified the original phone errors. Their fixes passed static checks and bundle validation, but confirmation on the user's phone is still required.

The Windows native build used a separate physical short path and clean native/project Gradle state; original app source and native configuration were preserved. The prior build explicitly warned of paths exceeding CMake's 250-character object-path limit and reused generated absolute roots across aliases. The successful build had no Ninja manifest regeneration error or CMake path warning. See [Windows build procedure and evidence](docs/ANDROID-WINDOWS-BUILD.md).
