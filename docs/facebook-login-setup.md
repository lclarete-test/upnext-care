# Facebook Login — activation and test checklist

Status: code implemented on a draft branch; not live, no OAuth credentials configured, no real authentication tests performed.

## Meta / Firebase setup
1. At https://developers.facebook.com/apps/ create or reuse the UpNext Care application with the Facebook Login use case for consumer sign-in. Use an authorized administrator. Do not request Facebook Pages, marketing, health or other permissions. Only basic profile and email are needed.
2. Configure the site: https://upnextcare.com/ and the authorized app domain. Review the app's privacy policy URL and data deletion instructions/callback requirements before submitting for public use. Confirm the actual UpNext Care retention/deletion procedure and publish accurate notices. Do not invent a privacy policy or claim that deletion is automatic.
3. Add this exact Valid OAuth Redirect URI to Facebook Login:
   https://dpp-comunidade-brasileira.firebaseapp.com/__/auth/handler
4. In Firebase project dpp-comunidade-brasileira, Authentication > Sign-in method > Facebook, enable the provider and enter the Meta App ID and App Secret directly into the console. Never paste the App Secret into this repository, site source, chat or email.
5. Confirm upnextcare.com is an authorized Firebase domain and one-account-per-email is enabled. Check the production access rules before changing settings. Do not change existing providers or existing UIDs.
6. Initially restrict Facebook app access to authorized test accounts. Use synthetic account data in testing. Enable public access only after completing Meta's required checks and confirming privacy and deletion requirements. Public app review/verification requirements depend on the actual dashboard.

## Integration
- Main workspace (/hub/): Facebook sign-in and explicit Link Facebook for existing verified accounts.
- DPP (/dpp/): sign-in and registration with Facebook; English, Spanish and Portuguese labels; eligibility and participant profile checks remain in place. Email verification is required before enrollment or workspace access.
- When an email is already associated with Google/password, sign in to the original account first; use Link Facebook in the hub. No automatic merge or account overwrite. No OAuth tokens are retained by application code.
- Uses Firebase OAuth popup; no Facebook SDK, Meta Pixel, Facebook access token export, or health data transmitted to Meta by this integration. Mobile popup behavior needs device testing; no cross-origin redirect fallback is implemented.
- Account creation/authentication never enrolls a person in a partner cohort on its own. Existing authorization checks remain.

## Before release
- Check the auth provider with a tester on desktop and iPhone Safari / Android Chrome: new account, existing Google/email account collision, explicit linking, same Firebase UID and preserved history, denied permissions, missing email, email not verified, popup cancellation and provider disabled.
- DPP: eligible and ineligible paths, consent, verified email, existing participant and nonparticipant, one enrollment only, existing Google/email regression. Confirm existing Firestore rules enforce UID and verification independently of frontend.
- Hub: patient/partner roles, invitation access, unauthenticated and unverified access, no role escalation, existing auth methods. Check sign-out and provider-link UI.
- Confirm no health metrics, form content or health-specific events enter third-party analytics. Review existing analytics separately; this PR does not modify unrelated existing tracking.
- Confirm privacy policy and data-deletion process with the owner, then complete applicable Meta review and release. Keep Facebook disabled/PR unmerged until test and review gates are satisfied.

Official reference: https://firebase.google.com/docs/auth/web/facebook-login
