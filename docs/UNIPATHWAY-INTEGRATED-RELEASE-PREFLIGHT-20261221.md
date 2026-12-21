# Integrated release preflight · 21 December 2026

## Release under review

Latest main `d9341a1371cdd44d2ba1809d183fbcea2cbc9b38` includes the previously merged classroom screen handoff #582. This is an isolated integration review of the exact changes from #578 (creator and January handover), #581 (connected workspaces and lab/campaign/family planning), and #583 (commissioning navigation and mandatory gate reporting). It is not an authorisation to merge, run SQL, grant permissions, provision staff, send messages, collect payments, publish materials or deploy.

The three review heads changed mutually exclusive files except for the test command in package.json. Preserve every existing command, add all four new DB commands, and run the optional 136-assertion creator/January handover mode and isolated Creator browser rehearsal in CI. No dependency change. Preserve #582 from current main. Existing approvals/feature flags are not overridden.

## Read-only hosted reconciliation

Verified the matching Lovable UNIPATHWAY project's current source SHA and managed database, not the different EDUCLOUD-UNIPATHWAY project. The 66 Drizzle entries remain through 0065 (the recent eight exact SQL hashes and journal times match; the earlier 66-entry reconciliation was previously recorded). 0066–0068 are not present. Current metadata:

- Lab scope exists as `uni_lab_session_scope(uuid,uuid,boolean,text)` with trailing default, and linked lesson helper, tutor-intake and institutional-access functions exist. Campaign and family-planning schemas/RPCs have not been installed.
- Existing creator tables use RLS. Zero creator drafts; no private Creator revision/receipt schema or handover RPC. January review foundation exists but there are no enabled publication gates; no January-specific restrictive MFA policies on the three lesson tables, no v2 overlay function. Do not present draft import as ready before the approved forward changes.
- Broad managed-release v10 is **73 present metadata only, 37 missing, 2 review required** (112 checks; not a functional pass count). Missing items span campaign, identity hook, payment attempts/recovery/multi-rail and franchise vault/scanner/receipts. Leave these dependent services disabled; do not create tables to satisfy a count.
- **P0 security discrepancy:** the live internal `public.seed_unipathway_launch_gates(uuid)` SECURITY DEFINER routine still grants EXECUTE to anon, although authenticated is denied and service_role retains access. The metadata shows the expected seed routine and same-owner enabled tenant-init trigger. Do not call the routine from an anonymous session or change live readiness data. Use the existing `supabase/migrations/20261210224734_unipathway_launch_seed_execute_boundary.sql` equivalent as a managed forward change after backup/approval. Its existing rehearsal verifies removal of client access, preservation of service and trigger and existing evidence; after rollout verify grants from catalogues. Record the managed application in the real deployment ledger, not a fabricated entry.

## Targeted sequence, separate approvals

1. Exact integrated CI green. Compare against the current main and hosted backup; no write while backup timestamp, restore route or dependency is uncertain. Confirm the production app will remain compatible during rollout and no automatic activation. Repeat the read-only preflight if the schema changes.
2. With explicit database rollout approval and verified latest backup, commission the tracked launch gate privilege correction first. Verify anon and authenticated no execute, service/owner condition unchanged, existing trigger and evidence retained. Use the approved managed migration path; do not perform untracked ad hoc DDL in Lovable.
3. Plan tracked Drizzle 0066–0068 in journal order (lab presence confirmation, independently reviewed campaign drafts, centre-scoped January family and tutor planning). Check every new API grant and RLS policy, especially because new public tables are not automatically exposed by Supabase. Confirm exact installed checksum journal, test permitted and denied roles, revoked membership, centre separation, retries and cleanup. No campaign delivery or trial reservation.
4. Creator and ordinary January lesson forward candidates are separate from the three Drizzle entries. Do not apply these review-only files as though already tracked. Reconcile the current live baseline and prepare a managed forward migration/ledger plan preserving exact reviewed semantics in order: Creator revision history, three-table January restrictive session overlay, January v2 session boundary (existing managed spec), then atomic private handover receipt. Rehearse each with the approved foundation and dependency checks. Keep the January publication gates empty/disabled at every step. If any collision or existing schema differs, stop rather than edit historical migrations.
5. Run positive and negative synthetic authenticated tests in an isolated centre (author module assignment, independent review, feedback, stale revision, private download, immutable handover receipt, exact replay, January draft only; cross-centre, revoked access, MFA, guardian child isolation, marketing consent, case task and lab attendance). Do not grant real people roles; clean up synthetic data under a separate hosted QA approval.
6. Explicitly authorise code merge/production release after the compatible DB and integrated checks are recorded. Test public and sign-in, actual scoped browser sessions, installed PWA, signed iOS/Android and physical teaching devices separately. Do not authorise January learner publication or staff assignments from this step.

## Reviewed SQL SHA-256

These are the exact reviewed bytes, not claims of hosted application.

| File/tag | SHA-256 |
|---|---|
| `0066_lab_presence_confirmation` | `b1e2920bc3a6617e3d4f12018904c6009fdbf09ff1a64be6e404b01fa411c950` |
| `0067_campaign_draft_review` | `8120c7b2e6abae2178c656d60857de4d3424038b0f9d94b05d3c34dd2c964e69` |
| `0068_january_family_and_tutor_planning` | `0969739bbb932e6c5e1edf77cf7311c73a73cf4d770dd0a857e027ae5c466f53` |
| `scripts/activation/unipathway-course-studio-forward-candidate.sql` | `ecfa9eb7196d65a76ed26e3019501d0c9302923f2592c6f4d0217f17bbe3f3bd` |
| `scripts/activation/unipathway-january-learning-overlay-forward-candidate.sql` | `570b3ab51bb0cb338b73bc953fe6feace8671bc2b8c8afefba59c9a105bfdb9f` |
| `scripts/activation/unipathway-course-studio-handover-receipt-candidate.sql` | `64313d9b3b37f1b0960e71989a100d4cdd4a9c7ac3700b87e0b36d43e4b732f4` |
| `scripts/activation/unipathway-january-pack-session-forward.sql` | `84653752618057b504b35df89dc49dfa55ac6bb24c7a823757205e19b9cc8956` |

## Other commissioning gates

Use the [January continuation register](UNIPATHWAY-COMMISSIONING-CONTINUATION-20261221.md) and [connected review](UNIPATHWAY-CONNECTED-REVIEW-20261221.md). Keep regulatory and awarding-body claims evidence-backed; 62 draft learning materials require genuine academic review; physical setup, staff contract/qualification evidence, approved January price/capacity register, mailbox and provider acceptance and private native install tests need separate receipts. The broader source inventory and existing metadata cannot establish active provider, regulatory or real class functionality.

## Integration CI repair
The old #583 Production CI reported six readiness-review fixture failures due to missing React Router context and a lint failure from an unnecessarily escaped character in the route-test regex. Updated the real router fixture (including active-role and loading-boundary tests) and corrected the regex without weakening validation. The new exact integrated head must pass CI; earlier green evidence is not sufficient.
