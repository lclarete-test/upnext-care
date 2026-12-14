# DPP coach workspace

Routes: /coaches/ (verified organization owner), /coaches/?demo=1 (fictional preview), /coaches/join/?org=<slug> (public recruitment after publication).

The coach workspace reuses existing Firebase Auth, careOrgs, careCohorts, careEnrollments and careInvitations. Organization profile, recognition-by-delivery-mode, billing setup and recruitment drafts are saved privately under users/{uid}/dppCoachSettings/{orgId}. No staff delegation is implemented. The live cohort roster is limited to the selected organization's DPP cohorts. The existing reimbursement pilot is linked but never connected to real participant identifiers.

The public listing exposes only explicitly published organization name, description, optional coach name, languages and delivery modes. It does not expose recognition codes, billing setup or rosters. A verified visitor may submit one interest request per organization using a consent checkbox; only the owner and the requester can read that request. A request does not enroll the participant. The owner can create an existing seven-day, email-bound cohort invitation and open an email draft; actual delivery is manual. No email provider, claims integration or live payer verification is implemented.

Deployment checklist:
1. Review this branch and run the Firebase emulator access tests and model tests. Use synthetic data only.
2. Deploy updated Firestore rules to the existing project separately from GitHub Pages; verify the public listing and interest access controls. Never relax the existing DPP personal record rules.
3. Verify the portal with a verified test owner and test participant, including slug collision, unpublish, wrong-email invitation, organization isolation, and mobile layout.
4. Publish the website after checks. The initial public link uses a path and query rather than a subdomain. Wildcard DNS/TLS and tenant routing are a later task. Do not publish live participant data or claim HIPAA compliance based on this prototype.

No analytics/session recording scripts are loaded on these new pages. The DPP coach workspace and public recruitment interface support English, Portuguese and Spanish via the persistent language selector. The organization can provide a public description in each language; missing descriptions fall back to the available copy with a disclosure. The coach and recruitment sign-in, registration, verification and password reset UI is localized. Invitation email language may be chosen per recipient. The linked general partner hub (including invitation acceptance and session/attendance management) remains English. Add staff roles, audit logging, automated email delivery and payer-specific verification in future iterations.

Onboarding v3: Organization, Lifestyle Coach, CDC Recognition, and Delivery Mode are independent sections. Recognition overview is an organization-level self-report, with optional codes and notes for multiple records. Legacy per-mode recognition and billing fields are retained; old statuses are summarized without inferring uniform recognition. Billing is an intake questionnaire adapted from CMS-20134 and NY Medicaid NDPP enrollment references, not an official enrollment application. No taxpayer, banking or patient data is requested.
