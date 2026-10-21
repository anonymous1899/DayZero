# Firebase Spark backend

DayZero's production configuration selects `EXPO_PUBLIC_CLOUD_BACKEND=spark`. No billing account was linked, no Cloud Functions were deployed, and no paid services were enabled. Firestore reports Standard edition and `freeTier: true`; Auth has anonymous and email/password providers enabled. The project is `dayzero-flashcode-2026`, region `us-central1`.

## Data model and privacy

- `sparkUsers/{uid}/private/world`: owner-only profile, habits and recent operation receipts. Private records are not readable by squad members.
- `sparkUsers/{uid}/private/squad`: owner-only membership and current-week baseline.
- `sparkSquads/{18-character invite}`: squad name and pseudonymous account IDs. Authenticated exact document reads require knowing the invite; listing squads is denied. Membership changes affect only the requesting user, atomically with their private membership record. Ten members maximum.
- `sparkSquads/{invite}/progress/{uid}`: bounded anonymous alias/count/day/week/visibility fields. No habit names, email, profile name, goals or arbitrary extra fields. Only that member may publish; current members may read.

Sharing off sends zeroed counts on the next successful sync. Other members may already have seen previously shared values. Invite codes confer admission and should be treated as private. Counts and cosmetic XP are self-reported in this backend, not proof of real-world activity. The original Cloud Functions backend remains in source for a future server-authoritative deployment. No client may write premium entitlement documents. Store purchases are not configured in this release.

Sync transactions deduplicate recent operation IDs, apply the shared habit engine, retain rejected-action feedback, and publish only anonymous summaries. Idle sync reads the owner's private world but does not write it or update summaries unnecessarily. Profiles are account-specific; the device island remains a separate local guest backup. No private guest history is silently uploaded or merged into rewards.

## Free quota and capacity

Verified 20 October 2026 from official Firebase documentation:

| Firestore Standard resource | Spark allowance |
| --- | --- |
| Reads | 50,000/day |
| Writes | 20,000/day |
| Deletes | 20,000/day |
| Stored data | 1 GiB |
| Outbound transfer | 10 GiB/month |

Quotas are shared across the project; daily Firestore quotas reset around midnight Pacific time. One free database per project. No TTL, backups or point-in-time recovery were enabled.

At a hypothetical 50 billed reads and 15 writes per daily active user, reads limit the arithmetic to 1,000 daily active users before margin. Target 500 initially and measure actual reads, rule-dependent reads, transaction retries, bandwidth and stored state. This is a planning estimate, not a tested capacity guarantee. Large histories/receipt arrays, multiple devices, long foreground sessions and frequent Squad refreshes increase transfer/read usage and can reduce capacity substantially. Registered account count is not equivalent to daily active use.

Authentication has separate anti-abuse/email quotas. Current documented Spark limits include 1,000 verification emails/day and 150 password-reset emails/day; account creation has a 100/hour/IP limit. Identity Platform, if enabled later, has separate Spark active-user limits. Phone/SMS login is not implemented. On Spark, quota exhaustion can deny online reads/writes until quota recovery; queued local actions and offline habits remain available, subject to the app's bounded local queue. No automatic paid upgrade is performed.

Sources:
- https://firebase.google.com/docs/firestore/quotas
- https://firebase.google.com/docs/auth/limits
- https://firebase.google.com/docs/projects/billing/firebase-pricing-plans

## Reproduce setup

Use Node 22/24 and Java 21+. `npm ci`, then configure the public Firebase client values from `.env.example` in `.env.production`; leave emulator host blank. Obtain this registered Web app's SDK configuration with the authenticated Firebase CLI. Client identifiers are public configuration, not service-account credentials. Never place admin credentials or signing secrets in the bundle.

`npx -y firebase-tools@latest deploy --only auth,firestore --project dayzero-flashcode-2026` deploys the selected Spark rules/index exclusions and Auth configuration. **Do not run an unqualified deploy for Spark:** the preserved Functions code needs the Blaze plan and purchase secrets. Original Functions emulator tests continue to use `firestore.rules`; Spark access tests use `firestore.spark.rules`.

`npm test`, `npm run typecheck`, and `npm run test:spark` cover the engine and access boundaries. `scripts/smoke-free-cloud.ts --live` is an explicit live test that creates five temporary anonymous accounts, verifies profiles/Squads/rewards/privacy/export, then deletes those accounts and their private data. It reads the local downloaded SDK config from `../../work/firebase-client-config.json` and asserts the expected project before proceeding. `scripts/smoke-email-profile.ts --live` separately verifies email/password registration, sign-in and saved profile-name restoration using a temporary reserved-domain address without sending mail; it deletes the fixture afterward. Do not run these casually against another project.

## Production signing

The Android release uses `plugins/withProductionSigning.js`. `scripts/build-android.ps1` loads a key path, alias and passwords from the local workspace `work/release-signing.json`, outside the Git repository. Back up that file and its keystore securely; losing the key prevents signing future compatible updates. Do not upload either file to GitHub Releases. Native configuration was backed up before the signing change.

These are prototype Security Rules tested for the stated access model; independently review them before broad distribution. Privacy/security boundaries have emulator coverage; this does not make self-reported completion counts server-verified.
