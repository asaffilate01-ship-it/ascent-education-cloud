# Hosted UniPathway schema reconciliation — 6 December 2026

The actual Lovable UNIPATHWAY project was confirmed by GitHub commit parity and an enabled Supabase database. A read-only catalog inspection confirmed existing tenants, profiles, memberships, payments, applications and employer tables; the commission, WhatsApp, physical-security base and private extension tables remain missing. The repository has a tracked Drizzle migration directory. Do not apply unrecorded DDL, replay historical SQL, or target Dishbee.

## Ordered release gates

1. Run `scripts/activation/unipathway-hosted-missing-schema-preflight.sql` against the verified project. Record only metadata. Check actual column types, RLS, privileges, active role scope and migration history; obtain backup/restore evidence.
2. Reconcile centre-fee migration with the hosted payment and tenant contracts. The source forward candidate now records a successful accrual even when the amount is zero and computes fractional refunds cumulatively. Run the new offline database rehearsal. Do not wire payouts until settlement signature, attribution and approval tests pass.
3. Reconcile base physical security (legacy centre visitors/access/occupancy and emergency tables are not the same as existing `unipathway_cctv_cameras`). Create a new tracked additive migration using the actual predecessor schema; test the existing physical-security rehearsal. Keep server and browser activation flags false. Only then consider the facilities base/read/write forward scripts, PR #267 and dependent PR #268 in that order. Never operate locks, cameras, evacuation or fire controls on unverified data.
4. Reconcile the durable public enquiry quota and message routing (PR #300) before activating the branded Resend or secure-contact flows. Check existing contact routes and service-role-only access. PR #302 depends on overlapping admissions work.
5. Reconcile WhatsApp source (draft PR #245) with the final tenant/consent/retention/idempotency contract. Keep automated replies disabled until a staffed inbox, HMAC, provider acceptance and approved policies exist.
6. Existing employer tables do not establish the privacy patch (draft PR #149) is applied. Review policy/trigger definitions and perform direct signed-in isolation tests before publishing the new frontend.
7. Apply only reviewed, tracked additive migrations through the Lovable-managed migration mechanism. If that requires the Lovable agent, obtain explicit credit authorisation first. Re-run the catalog preflight, verify actual API grants and two-centre negative tests, and then publish approved gates in dependency order. No migration or live activation is implied by this branch.

The catalog preflight is read-only and is a limited inventory, not a readiness certificate. No production learner rows, credentials, provider settings or feature flags were modified.
