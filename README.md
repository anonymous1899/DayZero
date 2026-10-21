
# DayZero — Build a Life, Not Just a Streak

An Expo / React Native / TypeScript habit app for Android, iOS and browser preview. The island is a lightweight SVG scene with native animations. Local progress is persisted; Firebase accounts support profile sync, anonymous squads and cooperative rewards. The Spark backend uses direct Firestore access with private-by-owner data and self-reported shared counts; the original server-validated Functions backend is preserved as an alternative.

## Standalone Android and free-plan backend

Version 1.2 uses Firebase Spark without Cloud Functions or billing. Email/password accounts, guest accounts, profile sync, private invite squads, shared progress and account erasure have passed live integration testing. Paid purchases are not configured. See [free-plan deployment and capacity](docs/FREE-PLAN.md).

Build the standalone Android release with `npm run android:release`. The release embeds JavaScript and uses a production signing key kept outside Git. See [installation](docs/INSTALL-ANDROID.md).

## Try it now

The development session has a browser preview at **http://127.0.0.1:4173**. This link works only on this computer while its preview process is running.

To start from source, install Node.js LTS (22 or 24), open this folder and run:

```powershell
npm ci
npm run web
```

No credentials are required for the device-only island. The app includes onboarding, habit creation and 30-day journeys, count/manual check-ins, persistent focus sessions, XP/milestone rewards, monthly skip tokens, free comeback missions, category-driven island growth, customization, calendars, light/dark mode, JSON export and local deletion.

### App blocking and quiet notifications

Settings → App blocking and quiet notifications contains opt-in controls for a custom Android build. The Android module selects distracting apps, redirects blocked apps to Home during focus and adds a temporary Do Not Disturb rule. It requires Accessibility/DND permissions and, on Android 12+, exact-alarm permission for quiet-mode expiry. The module compiled into the verified ARM64/ARM32 debug APK; phone testing remains pending. It cannot run in Expo Go. iOS automatic Screen Time blocking is not implemented; the screen gives manual Screen Time/Focus instructions. See [compatibility, native build instructions and test matrix](docs/COMPATIBILITY.md) and [validation results and remaining advisories](VALIDATION.md).

### Test the backend without a Firebase account

Install Java 21 or newer, then:

```powershell
npm run functions:build
npm run demo
```

This starts Auth, Firestore and Functions emulators for **demo-dayzero** and the Expo browser app. No live Firebase project is used. Choose a cloud account from the profile screen to create a separate emulator island; the device-only island stays in a guest backup. Demo accounts are disposable. Stop the demo with Ctrl+C. Emulator data is local; do not use it as a production backup.

The Firebase Emulator UI runs at http://127.0.0.1:4000. A squad begins cooperative missions at five members and holds at most ten. Invite codes are private; no direct messages exist. Email verification and password-reset links are printed by the Auth emulator rather than emailed.

### Android debug APK

A debug APK is available in GitHub Releases. Follow [installation and Metro setup](docs/INSTALL-ANDROID.md). On Windows, rebuild with `npm run android:apk` using the [permanent short-path build procedure](docs/ANDROID-WINDOWS-BUILD.md). The debug APK needs Metro and does not embed JavaScript.

### Android phone

1. Install a version of Expo Go compatible with Expo SDK 57. Put phone and computer on the same Wi-Fi.
2. Run `npx expo start --lan` and scan the QR code with Expo Go. This exercises the local-first app without credentials.
3. If Expo Go doesn't support the selected SDK, use a development build. Install Android Studio/SDK and Java, enable USB debugging, connect the phone, then run `npx expo run:android --device`.
4. For emulator-backed cloud tests on the phone, set `EXPO_PUBLIC_EMULATOR_HOST` to the computer's LAN IP and run `npm run demo -- --phone`. Configure emulator hosts to `0.0.0.0` in firebase.json for this controlled LAN test, allow the ports through your firewall as needed, and return them to localhost afterward. Never expose emulators to the public internet. A phone's localhost refers to the phone, not the computer.
5. Try notification permission, reminders, app backgrounding, a one-minute timer, offline restart and large-text settings on real hardware. Web preview does not deliver native notifications or validate store purchases.

iOS runs in compatible Expo Go or an EAS development build. Building iOS locally needs macOS and Xcode. Store distribution requires the respective developer accounts and signing configuration.

### Suggested five-minute walkthrough

- Complete onboarding and select “Read a few pages.” Set the goal to one, commit, and add one page. Confirm 25 XP and a checked day.
- Reload/restart. Check that progress remains, then view Journey's calendar and Build's category growth.
- Create a one-minute focus habit. Start its timer, close/reopen the app, finish it, and confirm rewards are awarded once.
- Create another habit and use a skip. Confirm the monthly token balance changes and XP doesn't increase.
- In profile settings, test light/dark/system appearance, reduced animation, data export, reminder permission and anonymous progress privacy.
- In demo mode, connect an anonymous account, create a squad and share its invite with other local test accounts. No private habit names are shared.

## Architecture

- `app/`: Expo Router onboarding, bottom tabs, habit detail, account, premium and recovery routes.
- `src/ui.tsx`, `src/Island.tsx`: accessible reusable controls, theme tokens and a small isometric island renderer.
- `functions/src/engine.ts`: deterministic shared rules for immutable contracts, progress, XP, milestones, skip limits, recovery, premium cosmetics and weekly boundaries. Both clients and server use this engine; only server state is authoritative in cloud mode.
- `src/store.ts`: Zustand + AsyncStorage, persistent timers and durable operation queue, storage error handling and optimistic reconciliation.
- `src/freeCloud.ts`, `src/freeCloudModel.ts`: Spark transport, account sync transactions, private invite squads and self-reported anonymous summaries.
- `src/cloud.ts`: persistent Firebase Auth, anonymous/email linking, sign-in/recovery, automatic foreground/retry sync, cloud export/deletion and guest/cloud separation.
- `src/scheduling.ts`, `src/reminders.ts`: timezone-aware rolling reminder plan, OS permission handling, automatic rescheduling and focus notifications.
- `functions/src/index.ts`: authenticated callable APIs, atomic request deduplication, server-only reward derivation, squads, weekly awards, verified entitlements, privacy-filtered views, erasure and deletion retries.
- `src/billing.ts`: RevenueCat native products/purchase/restore adapter and server verification. It is disabled until native store keys and launch policy configuration exist.
- `src/telemetry.ts`: optional Sentry crash reporting and anonymous aggregate usage counts, gated by both build configuration and user consent.

The backend uses a bounded aggregate world document: max eight active habits and 100 lifetime contracts. This avoids unbounded mobile queries and keeps transactions simple. A seven-day offline acceptance window prevents old/future actions from minting rewards; rejected actions appear in the profile sync report. Dates use the account's fixed IANA timezone. Core goals remain locked; reminder times and manual accessibility completion remain available. Timers measure elapsed wall-clock time and survive app restarts. Habit actions are self-reported, not device-certified physical activity.

## Backend selection

The current standalone configuration uses the deployed Spark project described in [FREE-PLAN.md](docs/FREE-PLAN.md). Deploy only `auth,firestore` for that configuration. It permits validated-shape owner writes and member-only anonymous progress reads; it does not use Cloud Functions or server-certified completion rewards.

### Optional original Cloud Functions backend

Copy `.env.example` to `.env` and fill in the public Firebase web app configuration. These identifiers belong in the client; administrative keys do not. Enable Anonymous and Email/Password sign-in. No secrets are hardcoded.

```powershell
npx firebase login
npx firebase projects:list
npx firebase firestore:databases:list --project YOUR_PROJECT_ID
npx firebase firestore:databases:get "(default)" --project YOUR_PROJECT_ID
```

Inspect the actual database edition and location before provisioning or deploying. The local emulator was explicitly started in Standard edition. For a separate Functions deployment, configure project IAM, email policies, quotas and a billing budget before exposing APIs. The Functions design requires Blaze billing and is not the currently selected Spark backend.

After selecting the project and configuring the billing secrets below, deploy the included backend and rules:

```powershell
npm run functions:build
npx firebase deploy --only firestore,functions --project YOUR_PROJECT_ID
```

For account/sync/squad testing without billing secrets, deploy only those individual callable functions plus Firestore; purchase verification/webhook functions require their configured secrets. The original `firestore.rules` denies client writes and supports sanitized server views. The default Spark deployment instead selects `firestore.spark.rules`; do not confuse these access models. Review [SECURITY.md](SECURITY.md) and the tests before a public release.

## Store purchases and production launch

Create Apple and Google store products in RevenueCat and map them to the `dayzero_plus` entitlement. Set the platform's public SDK key in `.env`. Set server secrets with:

```powershell
npx firebase functions:secrets:set REVENUECAT_SECRET_KEY --project YOUR_PROJECT_ID
npx firebase functions:secrets:set REVENUECAT_WEBHOOK_SECRET --project YOUR_PROJECT_ID
```

Configure the RevenueCat webhook to the deployed revenuecatWebhook URL and make its Authorization header exactly match REVENUECAT_WEBHOOK_SECRET. Both webhook and callable verification re-fetch the current subscriber from RevenueCat. No client premium flag is trusted for server-granted cosmetics. Store purchase/restore needs a native build and actual sandbox testing; no payment has been performed or claimed to work end-to-end in this delivery.

Set your actual publisher name, support email, HTTPS privacy policy and HTTPS terms URLs. `npm run launch:check` checks these public configuration fields; it deliberately fails until real launch details are supplied. It does not certify a release. Optional Sentry needs a DSN and an explicit build flag, plus per-user consent. Telemetry stays off by default.

EAS development, preview APK and production profiles, app icons and splash assets are supplied. See [docs/STORE-RELEASE.md](docs/STORE-RELEASE.md) for signing, billing sandbox, physical-device QA, store disclosures and submission steps.

## Validation

```powershell
npm run typecheck
npm test
npm run functions:build
npm run test:spark
npm run test:rules
npm run test:integration
npx expo install --check
npm run export:web
```

Rule and integration test scripts start disposable emulators and require their ports to be free. Stop `npm run demo` before running them. To use already-running emulators, set FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 and FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099, then execute the corresponding tsx tests directly.

See [VALIDATION.md](VALIDATION.md) for measured results and explicit remaining account/device gates. This project has a reproducible package lock; use `npm ci` rather than updating dependency versions arbitrarily.

Official integration references: [Expo notifications](https://docs.expo.dev/versions/v57.0.0/sdk/notifications/), [Firebase callable functions](https://firebase.google.com/docs/functions/callable), [RevenueCat Expo](https://www.revenuecat.com/docs/getting-started/installation/expo), [purchase restoration](https://www.revenuecat.com/docs/getting-started/restoring-purchases).