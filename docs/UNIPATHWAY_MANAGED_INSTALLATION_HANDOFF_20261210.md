# UniPathway hosted release blocker handoff — 10 December 2026

Scope: existing published UNIPATHWAY project 2c97a03a-f146-4ff5-a22b-3765cf2f538f, not Dishbee. The last hosted v4 managed preflight had 66 metadata probes (64 missing, one present metadata-only, one review required); the launch register had 42 pending checks and 20 integrations recorded not configured, seven required. These are recorded status values, not proof of every provider's real-world availability.

## First independently reviewed managed installation

Read-only metadata checked again on 10 December 2026: seed function exists; is volatile SECURITY DEFINER returning void; tenant-init function is SECURITY DEFINER returning trigger, shares the same owner; expected enabled tenants trigger exists; anonymous EXECUTE true; authenticated EXECUTE false; service-role EXECUTE true. All guards in scripts/activation/unipathway-launch-seed-execute-forward.sql match. This identifies a specific least-privilege remediation: remove public/anon/authenticated execution while retaining owner/service and trigger behavior. No function body, tenant record or provider setting is changed.

The Prepare managed seed ACL migration workflow generates a timestamped migration in an isolated runner using the pinned Supabase CLI and copies the reviewed SQL byte-for-byte. The artifact is a **candidate**, not a committed production migration or deployment. Its source revision and checksum are retained. Do not reuse an old timestamp or apply it as raw hosted SQL. Before installation: confirm the actual managed project's migration history, backup and restore acceptance, reviewed source SHA and the current exact guard checks. Use the approved managed migration installation mechanism. After installation, verify anon/authenticated EXECUTE false, service-role EXECUTE true and the enabled trigger still present. Record the tracked migration receipt and separate acceptance. No provider calls or production database writes were performed in preparing this handoff.

## Next dependency order

1. Seed grant correction; identity approval foundation; actual Auth hook, confirmed institutional accounts and MFA acceptance; independently review privileged RPCs and storage.
2. Managed additive equivalents for verified payment ledger, invoice reservations/recovery, multi-rail payment records; agent settlement, network, governance and statements. Do not replay historical migrations or mark pending readiness as pass.
3. Franchise foundation, access overlay, receipt review, central service requests and completed delivery evidence. Independently verify two tenant roles, legal capacity, contract execution, source receipt attribution, refunds and actual staff attendance/time before issuing bills.
4. Employer privacy, STEMCoach, private WhatsApp, public vacancies, workforce and campaign draft governance, in dependency order. Real integration credentials and provider tests remain required.
5. Verify all P0–P9 requirements with actual approved accounts, devices, deployed source revision and physical site procedures. Keep release flags off until their specific gates pass.

## Campaign increment

The existing email-campaign routes now have a default-off persistent draft workspace; an approved centre marketing user may create immutable versions and a separate centre director may review the latest version. Old approvals do not carry forward. Opt-in audience labels and opaque consent/exclusion references are not recipient-level consent. No raw contact lists, email dispatch, scheduled sending, open/click metrics, AI provider request or contact export is enabled. Existing academic AI course-builder misuse is removed. Marketing staff can export a local plaintext draft when persistence is unavailable. Hosted centre MFA, exact-role isolation, retention, consent and delivery-provider controls remain prerequisites. Managed v6 inventory contains 22 steps / 72 metadata probes; use a fresh matching report after CI. No Lovable build credits used.
