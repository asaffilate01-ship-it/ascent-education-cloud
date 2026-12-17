# UniPathway school release

## What a family can do

Start at `/tuition/plan` or a school route such as `/tuition/o-levels`. Select a year, board, two subjects and delivery preferences. Review the budget before requesting a trial. The admissions handoff uses validated browser navigation state. A copied link will not reproduce personal selections. The calculator uses January 2027 monthly catalogue fees and whole months. It provides an estimate only. Private candidates and revision require a quote. No discounts, credit agreements, payment collection or exam registration are created.

Use `/prospectus` to download a text guide or print to PDF. Projects are starter activities, not scheduled clubs. The revision check is a short ungraded exercise, not an official mock exam or predicted grade. Personalised follow-up through the existing study coach requires signed-in access and available quota. Review tutor consent, commercial terms, accessibility and course content with the centre before promotion.

## Enabling live trial reservations

1. Keep the enquiry fallback available. Identify the intended active centre and verify a recoverable backup. Review tracked migration history and verify profiles, tenant status, roles and the institutional session function against the restricted hosted installation.
2. Require the institutional identity installation and verified `unipathway_identity.session_approved()`. Where the public wrapper is absent, use the reviewed tracked input `scripts/activation/institutional-session-check.sql` first. Verify anonymous denial and revocation. Stop on any signature or policy mismatch.
3. Apply `scripts/activation/school-trials.sql` once as a tracked transaction with a trusted owner. Never deploy the synthetic fixture. Verify RLS, private schema restrictions and RPC grants. The site initially has no registration. Confirm empty lists and denied mutations before registration.
4. Register only the verified public centre tenant in the singleton school_trials.site through a reviewed operator change. Use an admissions admin or centre director to publish approved tutor details and a future session. Public times and tutor summaries are intentionally visible. Protect private evidence and never include learner details in public fields.
5. Check two accounts competing for the last seat, duplicate submissions, cross-centre denial, revoked sessions, cancellation and staff agenda. Reservations are per account, not per child. Only empty sessions can be withdrawn. Reconcile any existing reservations before a rollback.
6. Highlights are optional. Publish de-identified copy with separate author and reviewer, private evidence and consent references, expiry and withdrawal controls. No examples are seeded.

To suspend listings and RPC changes, remove the registration through an approved operator migration, retain bookings for reconciliation and revert the UI release if necessary. Do not drop history.

## Verification

Run the application test suite, TypeScript, production build and `node scripts/test-school-trials.mjs`. With the built site and a Chromium executable configured via CHROMIUM_PATH, run `node scripts/test-school-pathways.mjs` and `node scripts/test-public-journeys.mjs`. Review phone, tablet, desktop, zoom, dark theme and keyboard navigation. Test real identity, CRM delivery, paid provider limits, signed iOS and Android links and centre devices separately. A Git merge does not verify those services.
