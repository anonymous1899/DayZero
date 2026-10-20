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
