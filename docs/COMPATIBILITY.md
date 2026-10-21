# Device compatibility and focus protection

Reviewed 20 October 2026. Minimum OS support is a dependency requirement, not proof that every device has been tested.

| Environment | Core habits and timer | Selected-app blocking | Quiet notifications |
| --- | --- | --- | --- |
| Android 7+ custom DayZero build | ARM64/ARM32 standalone release APK compiled; packaging verified; hardware testing pending | Native module compiled; phone validation pending | Separate DND rule; user permission required |
| Android 12+ custom build | Same | Same; OEM background restrictions may interrupt service | Also requires Alarms & reminders access for the end deadline |
| Android Expo Go SDK 57 | JS bundle checked | Unavailable; custom module is absent from Expo Go | Unavailable from DayZero in Expo Go |
| iPhone/iPad iOS 16.4+ | Supported by SDK 57; hardware testing pending | Not implemented in this build; needs Family Controls authorization, entitlement, native picker/shields and Device Activity extension | User enables system Focus manually |
| Android/iOS below those minimum versions | Unsupported | Unsupported | Unsupported |
| Desktop/mobile web | Browser bundle checked; local timer/history | Unavailable | Unavailable |
| Tablets/foldables | Portrait layout; physical and large-text testing pending | Same platform restrictions | Same platform restrictions |
| Watch, TV, desktop native OS | Not targeted | Not targeted | Not targeted |

SDK 57 requires React Native 0.86, React 19.2.3, minimum Node 22.13.x, Android compile/target SDK 36, and Xcode 26.4+ for iOS builds. These are the current [Expo SDK 57 requirements](https://docs.expo.dev/versions/v57.0.0/). Cloud Functions deploy with Node 22; local checks in this workspace used bundled Node 24, which causes an engine warning for that backend workspace.

## Android behavior

Open Settings → App blocking and quiet notifications. Select distracting apps, enable the desired switches and grant the relevant system permissions. Starting a minute-based habit's timer activates the selected controls. Missing permissions stop activation with an explanation; the app does not claim protection is active.

The accessibility service observes window package identifiers only. A selected app opening during focus triggers Android's Home action. It does not kill processes, read screen text, retrieve window content, inspect messages, or upload app identifiers. Settings, Home, the current default phone app, system phone UI and DayZero are excluded; defaults are rechecked during a session. Multi-window, work profiles, secondary users, PiP, alternate dialers and OEM behavior still need testing. This is voluntary blocking that the user can disable, not an enforcement boundary.

Quiet mode creates a separate AutomaticZenRule and retains the user's DND exceptions. It cannot promise absolute silence if allowed callers/apps or system alerts are exempt. Ending or expiring focus removes DayZero's own rule and leaves other rules alone. Android's exact alarm handles the deadline while JS is suspended. A connected ConditionProvider and foreground reconciliation provide additional cleanup. Reboot/update ends protection. A force-stop, revoked alarm/DND permission or OEM process restriction can interfere with cleanup; the user must retain access to system DND settings. Older or replaced alarm callbacks must never stop a newer session.

Nothing restarts protection automatically on launch or after reboot. Signing out, ending the timer, switching islands or clearing app data releases protection. Deleting the local/cloud profile also clears the selected app list and focus options on this device. No special permission is automatically granted or revoked.

Android 14+ [restricts process killing to the calling app](https://developer.android.com/about/versions/14/behavior-changes-all). DayZero uses no force-close APIs. [Google Play requires disclosure, consent and an Accessibility API declaration/review](https://support.google.com/googleplay/android-developer/answer/10964491?hl=en). The service is correctly marked as not an accessibility tool. Store review and privacy-policy updates remain required before distribution.

## Building and testing Android

The source module is in `modules/dayzero-focus`. Its Kotlin code and ARM64/ARM32 native dependencies compiled successfully into debug and standalone release APKs. The local SDK, NDK 27.1, CMake 3.22.1, Ninja 1.13.2 and full JDKs are installed in this workspace. It has not been exercised on a physical device. See the [reproducible Windows build procedure](ANDROID-WINDOWS-BUILD.md); use `npm run android:release` on this Windows workspace for the standalone APK.

With Android Studio, SDK 36 and a compatible full JDK configured:

```powershell
npm ci
npx expo run:android --device
```

Or configure an Expo account/project and run an internal EAS build:

```powershell
npx eas-cli build --platform android --profile preview
```

The preview profile produces an APK. A local debug-signed APK was produced and its signature and contents verified; no EAS build or production-signed release was produced. Debug builds require Metro and are not standalone releases.

Test on Pixel and Samsung, at least one older Android device, and a device with aggressive background management. Cover:

- Permission denied, granted, revoked during focus, and granted again.
- Selected/unselected apps; changing the default launcher/dialer; Settings and emergency access.
- One-minute and long sessions, screen off, app backgrounded, process death, reboot and force-stop.
- Timer expiry, manual completion, skip, early cancellation, sign-out and deletion.
- Existing user DND schedules/exemptions; ending DayZero must leave them intact.
- Starting a second session after the first; stale callbacks must not end the second.
- TalkBack, large text, dark theme, portrait tablet/foldable layout and reduced motion.

## iPhone work still required

Apple's [Family Controls framework](https://developer.apple.com/documentation/familycontrols) provides authorization and selection for Screen Time integration. Distribution requires [Apple's approval for the Family Controls entitlement](https://developer.apple.com/documentation/familycontrols/requesting-the-family-controls-entitlement). This project does not yet contain an iOS Screen Time extension or native shield implementation. The app explains this and directs the user to system Screen Time/Focus settings instead of showing ineffective switches. A Mac/Xcode, Apple developer signing and entitlement approval are needed for the remaining integration and device testing.
