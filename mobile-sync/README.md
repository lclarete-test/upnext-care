# UpNext Care Sync — development pilot

Status: unbuilt native-app source prototype. Not a release or a production integration.
This branch preserves the existing site and manual check-ins. It does not register any developer accounts or change live Firebase rules.

## Build a development client

Use a local checkout of this branch. In its parent directory create an Expo blank app (stable SDK supported by the native libraries), then copy the pilot source into the generated project:

    npx create-expo-app@latest upnext-sync-dev --template blank
    cp mobile-sync/App.js mobile-sync/app.json upnext-sync-dev/
    cd upnext-sync-dev
    npx expo install expo-dev-client expo-build-properties firebase
    npm install @kingstinct/react-native-healthkit@12.2.0 react-native-nitro-modules react-native-health-connect
    npx expo install --check
    npx expo prebuild
    npx expo run:ios --device
    # or: npx expo run:android --device

Confirm native dependency compatibility and commit the generated lockfile before release. Do not use Expo Go; these modules require a native build. iOS requires Xcode/signing or an EAS development build; Android requires a compatible device with Health Connect. Bundle identifiers are proposals and must be verified before registration.

## What the pilot does

- Requests read access to steps and body mass only. No writing to Apple Health or Health Connect.
- Reads up to seven local calendar days, using platform aggregate steps and the latest weight measurement per day in kg. It never invents a zero for a missing record. Android source apps must expose the data through Health Connect.
- Displays data in memory. Staging upload is disabled by default and explicitly rejects the existing production Firebase project.
- In a separately created test Firebase project, a verified email/password test user with an existing participant profile can review and explicitly approve the records. Batch writes go only to users/{uid}/healthDaily/{source}_{date}, never to the manual check-in collection. Repeated syncs use the same IDs.
- No persistent auth session, no analytics, no background scheduler, no Google sign-in, no account linking, no automated deletion propagation. These are required before production rollout, not features of this pilot.

## Test environment

1. Create a separate Firebase project; register a web app, enable email/password Auth, configure Firestore. Use synthetic test data only. Create verified test accounts and their participant documents using an authorized administrator.
2. Copy .env.example into .env and configure only the test project. Expo public environment settings are bundled into the client and are not secrets. Never include service account keys.
3. Integrate the example rules fragment with the actual staging rules, ensure no broader rule permits access, and use emulator tests to prove that anonymous users, other UIDs and unverified users cannot read/write. Never deploy the fragment as a complete ruleset over existing rules.
4. Verify Apple Health and Health Connect permissions, partial denial, no data, overlapping devices, kg/lb conversion, local dates/DST, duplicate uploads, revocation, deletion, logout and errors. Compare daily values against the phone's health app.
5. Implement secure durable consent state and account-bound device linking, Google sign-in, source preference and reconciliation (never sum the same day across platforms), deletion propagation, explicit disconnect, and native background tasks (HealthKit observer delivery; Health Connect WorkManager or supported equivalent). Background updates are opportunistic, not guaranteed.
6. Complete privacy/retention and access-control review before production. Health data must not enter GA, PostHog, session recordings or advertising/marketing flows. No health research use without a separate appropriately reviewed consent. Confirm applicable HIPAA/FTC/state requirements and cloud agreements for the intended provider model.

## Developer enrollment

Apple: https://developer.apple.com/programs/enroll/ (organization account recommended if eligible; legal entity, D-U-N-S, signing authority, identity verification, annual fee). Enable HealthKit and, later, Background Delivery for the signed target. Distribute initial test via TestFlight.
Google: https://play.google.com/console/ (verify developer identity/organization; declare health data permissions and privacy policy in Play Console). Test with internal distribution.
Never share account passwords, MFA codes or signing keys in chat or the repository.

## References

- https://developer.apple.com/documentation/healthkit/setting-up-healthkit
- https://developer.apple.com/documentation/healthkit/executing-observer-queries
- https://developer.android.com/health-and-fitness/health-connect/get-started
- https://developer.android.com/health-and-fitness/health-connect/read-data
- https://docs.expo.dev/guides/using-firebase/
- https://matinzd.github.io/react-native-health-connect/docs/get-started/
- https://github.com/kingstinct/react-native-healthkit
