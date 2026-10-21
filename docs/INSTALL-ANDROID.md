# Install the standalone Android release

`DayZero-Android-Release.apk` is the standalone release. It embeds its JavaScript and assets and does not need Expo Go, Metro, or a running computer. Android 7+ ARM64/ARM32 are the build targets; hardware testing remains necessary.

The release uses a new production signing key. Android cannot install it over the earlier debug APK signed with a different key. **Export your local progress from the old app before uninstalling it.** Reinstalling deletes that old app's private device data. Account-backed data belongs to the signed-in account; the old offline device island is a separate backup. Expo Go data is also separate.

Download the release from this repository's GitHub Releases, transfer it to the phone, and allow installation through your browser/file manager. Open DayZero directly. Create an account in Settings to use the live free-plan backend and invite-only Squads. Solo habits also work offline; account creation, sync and Squads require internet and available Firebase quota.

In Settings, select apps and enable focus controls. Android may require **Allow restricted settings** in system app info before enabling DayZero Accessibility. Grant DND and exact-alarm access when the focus controls request it. Blocking requires this native APK, not Expo Go. It returns selected apps to Home and respects DND exceptions; it does not force-kill other processes.

Test a short focus session, reminder permission and test notification, app restart, archiving/restoring and time editing. Test both gesture and three-button system navigation. App blocking and alarm delivery remain subject to device/OS settings; there is no claim of compatibility with every device.

## Previous debug build

The older `DayZero-Android-Debug.apk` remains a development client and requires `npx expo start --dev-client`. Use the Release APK for standalone testing.

# Install the Android debug APK

Download `DayZero-Android-Debug.apk` from this repository's Releases page, transfer
it to your Android phone and open it. Allow installation from your chosen browser
or file manager when Android asks. This test build targets ARM64/ARM32 devices
running Android 7 or newer. It is signed with the Android debug key.

This is an Expo development-client APK, so Expo Go is not needed. It does not
embed JavaScript and requires a Metro server:

```powershell
npm ci
npx expo start --dev-client
```

Keep the phone and computer on the same network, then open the development
server in DayZero's development client. A standalone release APK that runs
without Metro has not been produced by this debug-build validation.

Once the app loads, open You → App blocking and quiet notifications. Select apps,
choose the controls you want and grant the requested Accessibility, Do Not
Disturb and Alarms & reminders access. Start a minute-based habit timer. On some
Android versions, sideloaded apps require Allow restricted settings from the
app's system information menu before Accessibility can be enabled.

Blocking returns selected apps to Home; it does not force-kill processes. Home,
Settings, DayZero and the default dialer remain available. Quiet mode follows
your existing DND exceptions. End protection in DayZero to restore access.

The APK's signature, integrity, alignment and native module contents were checked.
No physical-device validation has been performed, so test permission denial,
revocation, timer expiry, backgrounding, reboot and manual cancellation before
relying on focus protection. See [compatibility](COMPATIBILITY.md).

The default app stores progress on this device. Live accounts, purchases and
optional telemetry need real service configuration. Expo Go's saved data does
not automatically transfer to this separate app. Export a progress backup first.
