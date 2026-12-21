# UniPathway release review · 21 December 2026

## Decision

Keep this branch in review. The hosted project and GitHub main both identified 3b3acee as the latest source. The hosted Drizzle ledger matched all 66 migration file hashes from 0000 through 0065. Matching source and ledger entries alone cannot prove which assets a customer's browser received or that individual operations succeed.

Read-only catalogue checks found 249 of 255 literal client RPC names. The absent six break specific journeys or leave optional services inactive. All 267 public tables, 12 archive tables and two tutor intake tables inspected have RLS enabled. Fifty-three public tables have no direct policies. Some rely on purpose-specific functions, including the lab assignment register. Test both permitted access and denial under actual identities before declaring hosted access correct.

This review combines retrievable UniPathway decisions, current code, project history and database metadata. The search did not provide a complete export of past conversations.

## What changes on this branch

| Journey | Change | Acceptance still needed |
|---|---|---|
| All roles | The section selector precedes long shortcut lists. Skip shortcuts moves keyboard focus to the work area. Distinct component keys prevent duplicate notebooks. | Check the busiest populated home for each role and the active-role switch with real centre memberships. |
| Family and admissions | The selected course, mode, paper and indicative fee stay beside the request. Staff can return to assigned tasks. Eligible dashboard items open the corresponding applicant review. | Apply 0068 before testing two siblings, another family, withdrawal, duplicate requests and staff transitions. No booking, payment or confirmed seat. |
| Tutor recruitment | Earlier steps are reachable on a phone. The floating contact button no longer covers January forms. | Test the deployed intake receipt, HR search, candidate notes, matching and restricted case linking. |
| Communications | My tasks opens assigned work. Staff confirm the named task before completing it. Case details require a complete response. | Retain current Admin and Jobs readers. Test MFA, attachments, replies, ambiguous matches and delivery receipts with approved mailboxes. No email sent in this review. |
| Technology and language labs | Direct practice entry, verified instructor session ownership, separate loading and failure states, retry controls, Pakistan time and confirmed help requests. | Verify two concurrent devices, teacher roster, end-of-class behaviour, audio permission, network loss and student re-entry. |
| Marketing | Campaign planning and webinar invitations have distinct routes. The webinar starter fills an editable invitation only. Centre-mismatched or duplicate lead rows suppress totals. | Verify the institution's authentication controls before enabling persistent drafts. Validate opt-in, exclusions, independent director review and the actual provider separately. No webinar is scheduled or message dispatched. |
| Native and PWA | Allowlisted January planner and tutor deep links plus a January PWA shortcut. The existing offline reader remains separate from online tasks. | Install signed iOS and Android builds. Exercise link handling on cold and warm starts, keyboard insets, back navigation and secure storage. |
| Academic content | Course Studio still requires independent approval. [PR 578](https://github.com/asaffilate01-ship-it/ascent-education-cloud/pull/578) is a separate open review for approval history, fresh downloads and the January draft handover. | Review the separate change before integration. Keep staff assignments, lesson publication and recording release separate. |

## Verification and coverage

- The [dashboard inventory](UNIPATHWAY_DASHBOARD_INVENTORY.md) covers 258 page files and 401 literal routes. All six button candidates are nested in dialog triggers. The [function inventory](UNIPATHWAY_FUNCTION_WIRING.md) covers 58 local directories. The dynamic intelligence mapping and contact routing resolve to six existing directories. Deployment and credentials require separate verification.
- Static navigation covers 354 desktop entries and 92 mobile entries, with 370 distinct role and destination pairs. The 21 role shells passed at 360, 390, 768 and 1440 pixels using isolated browser fixtures. Shell coverage does not test every linked action.
- The 48 distinct Chromium scenarios comprise 22 role inventory and shell checks, four lab access journeys, six public and dashboard checks, four tutor application sizes, three production workspace scenarios, five finance and permission tests and four teaching flows. Two cases initially used the wrong feature switches. All nine finance and teaching tests passed with the staff access switch enabled and class release disabled.
- 3,030 unit tests passed across 512 files. All 95 local PGlite scripts exited successfully. These scripts use separate database fixtures, some with mocked identity and lesson helpers. They do not replay the entire hosted database. TypeScript, production build and offline reader smoke checks passed. Lint reported hook and Fast Refresh warnings. The production build still warns about large chunks.
- Relevant tests include scripts/test-lab-subject-presence.mjs, scripts/test-unipathway-campaign-db.mjs, scripts/test-january-planning.mjs and scripts/test-domain-mail.mjs. Run the two new browser specs with the same synthetic environment as demo-actual-role-homes. Never point synthetic browser tests at a live backend.

## Additional table-name reconciliation

A separate source scan matched literal table references against the hosted public catalogue. Of 211 distinct names in the initial scan, 48 had no public relation. This includes unmounted prototypes, inactive services and references behind feature flags. It excludes computed names and reads made only in server code. It does not imply 48 live failures.

The routed Action Centre queried the absent action_items table and converted a failed read into an all-clear. The replacement reuses the existing role queues, staff board, case tasks and notifications. Standalone legacy actions were not migrated because the hosted table was absent. The report below groups the other 47 references by source component. Verify route reachability, feature flags and the canonical service before considering any further schema creation.

| Component | Missing public relation names |
|---|---|
| AccountOperations.tsx | unipathway_account_invitations |
| UniversityCommissionLedger.tsx | university_commission_claims |
| Cohort360.tsx | omniqora_cohort_intelligence |
| Course360.tsx | omniqora_course_criteria_intelligence |
| Institution360.tsx | omniqora_executive_snapshots |
| Organisation360.tsx | omniqora_organisation_intelligence |
| Student360.tsx | omniqora_interventions, omniqora_student_intelligence |
| AssessorDashboard.tsx | ai_assessment_drafts, assessor_decisions, submission_attempts |
| RegulatoryReadiness.tsx | approval_readiness, psdf_opportunity_matrix, qab_course_matrix |
| CourseMarketplace.tsx | course_catalogue |
| BeautyAccreditationDashboard.tsx | unipathway_accreditation_cases, unipathway_curriculum_reviews, unipathway_curriculum_units |
| CourseFactory.tsx | course_catalogue, course_factory_reviews |
| OpportunityFundDashboard.tsx | unipathway_foundation_case_reviews, unipathway_foundation_programmes, unipathway_foundation_scholarship_cases, unipathway_foundation_sponsorships |
| EmployerLearning.tsx | corporate_course_offers, corporate_learners |
| EducationOrders.tsx | education_orders |
| FundingDashboard.tsx | funded_cohorts, funding_claims, funding_opportunities |
| CentreITLab.tsx | centre_it_assets |
| FranchiseEvidenceVault.tsx | uni_franchise_document_reviews, uni_franchise_document_scans, uni_franchise_document_submissions, uni_franchise_document_withdrawals, uni_franchise_documents |
| EmailCampaigns.tsx | uni_campaign_drafts, uni_campaign_reviews |
| IntegrityDashboard.tsx | integrity_cases, integrity_evidence |
| MyResidentialWeek.tsx | residential_excursions, residential_week_activities |
| MicrosoftEducationAdmin.tsx | microsoft_brand_profiles, teams_class_templates |
| PracticalLogbook.tsx | practical_logbook_entries |
| StudentLife.tsx | activity_hubs, competitions, student_life_activities |

Prioritise the Microsoft administration screens, scholarship and accreditation desks where enabled. Review data ownership separately for partner commissions and invitations. The older AssessorDashboard and StudentLife filenames alone do not establish an active route. Preserve the current human assessment path.

## Deployment sequence for separate approval

1. Verify a recent recoverable backup, the current hosted ledger, branch head and migration numbering. Stop if another branch has claimed a number. Keep project-managed migrations in order. Never replay historical Supabase SQL or the original activation copies.
2. Apply 0066 for an explicit failure when a live participation update matched no row. Verify hand raise and lower, revoked membership, wrong subject, another centre and ended sessions.
3. Apply 0067 for immutable marketing revisions and independent campaign reviews. Preserve the campaign and institutional switches until hosted MFA, author exclusion and tenant denial are proven. Acceptance remains planning-only.
4. Apply 0068 for January family requests, advanced tutor search and candidate notes. The hosted catalogue already contains the tutor intake function, school trial times and institutional access function. Check family ownership, HR and director scope, student separation, owner totals and no reservation side effects.
5. Repeat the read-only service audit and managed preflight. Test hosted accounts, PWA installation, signed mobile apps and live class equipment separately. Preserve records if rollback is needed. Restore the prior frontend, disable affected entry points and use a reviewed forward correction for database changes.

The remaining absent client functions are get_uni_payment_recovery, get_uni_franchise_receipt_review and get_uni_franchise_document_gate. Keep those services gated. Payment attempts and Stripe receipts are absent. Franchise evidence requires approved private storage, scanner and retention procedures. Follow the existing managed-release dependency order. No live payments, provider activation or franchise evidence upload belongs in this branch.

## AI and automation

The repository has a scoped study tool, a private read-only MCP implementation, a tutor endpoint, assessment and authoring helpers, and lab coaching and transcription. Literal invocation scanning found no direct caller for ai-grading-assistant, ai-plagiarism-check or ai-study-assistant. Verify indirect callers and deployment before enabling or retiring any of them. No external MCP, model credentials or paid inference was enabled.

Use [Moodle's timeline](https://docs.moodle.org/503/en/Timeline_block) as a reference for task priority and [Canvas](https://github.com/instructure/canvas-lms) for course navigation. Keep model permissions scoped to the activity as in the [Moodle AI subsystem](https://docs.moodle.org/405/en/AI_subsystem) and [Open edX AI extensions](https://docs.openedx.org/en/release-verawood/community/release_notes/verawood/ai_extension_framework.html). For future agent workflows, compare [scoped MCP tools](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/examples/scoped-tools/README.md) and [LangGraph](https://github.com/langchain-ai/langgraph). Require human approval for releases, grades, admissions, hiring and outgoing mail. Keep generated text advisory and show source links, AI unavailability and a manual route.

## Hosted preflight exceptions

The repository's managed-release preflight reported 73 metadata matches, 37 missing items and two requiring review across 112 checks. These include gated services. Missing metadata does not by itself establish a public exposure. The separate client RPC comparison caught the three January functions that this preflight does not cover.

| Area | Object or check | Hosted finding |
|---|---|---|
| campaign-drafts | `public.uni_campaign_drafts` | Missing |
| campaign-drafts | `public.uni_campaign_reviews` | Missing |
| campaign-drafts | `uni_campaign_private.has_centre_role(uuid,text)` | Missing |
| franchise-evidence-vault | `franchise_vault_reservation_trigger` | Missing |
| franchise-evidence-vault | `franchise_vault_storage_boundary` | Missing |
| franchise-evidence-vault | `public.get_uni_franchise_document_gate(uuid)` | Missing |
| franchise-evidence-vault | `public.uni_franchise_document_reviews` | Missing |
| franchise-evidence-vault | `public.uni_franchise_document_scans` | Missing |
| franchise-evidence-vault | `public.uni_franchise_document_submissions` | Missing |
| franchise-evidence-vault | `public.uni_franchise_document_withdrawals` | Missing |
| franchise-evidence-vault | `public.uni_franchise_documents` | Missing |
| franchise-evidence-vault | `unipathway_franchise_private.document_clean(uuid,uuid,uuid)` | Missing |
| franchise-evidence-vault | `unipathway_franchise_private.document_current_plan(uuid,uuid)` | Missing |
| franchise-evidence-vault | `unipathway_franchise_private.document_downloadable(text)` | Missing |
| franchise-evidence-vault | `unipathway_franchise_private.document_gate(uuid)` | Missing |
| franchise-evidence-vault | `unipathway_franchise_private.document_gates` | Missing |
| franchise-evidence-vault | `unipathway_franchise_private.document_scope(uuid,uuid,uuid)` | Missing |
| franchise-evidence-vault | `unipathway_franchise_private.document_stored(uuid,uuid,uuid)` | Missing |
| franchise-evidence-vault | `unipathway_franchise_private.document_uploadable(text)` | Missing |
| franchise-receipts | `public.get_uni_franchise_receipt_review(uuid,date)` | Missing |
| franchise-receipts | `unipathway_franchise_private.receipt_review(uuid,date)` | Missing |
| franchise-scanner | `franchise_scan_attestation_boundary` | Missing |
| franchise-scanner | `public.get_uni_franchise_scan_queue(uuid,integer)` | Missing |
| franchise-scanner | `public.record_uni_franchise_scan(uuid,uuid,uuid,uuid,text,text,text,text)` | Missing |
| franchise-scanner | `unipathway_franchise_private.record_scan(uuid,uuid,uuid,uuid,text,text,text,text)` | Missing |
| franchise-scanner | `unipathway_franchise_private.scan_queue(uuid,integer)` | Missing |
| identity | `unipathway_identity.institutional_token_hook(jsonb)` | Missing |
| january-pack-review | `january_pack_approved_session_boundary` | Review required |
| multi-rail | `public.education_orders` | Missing |
| multi-rail | `public.education_payment_allocations` | Missing |
| multi-rail | `public.education_payment_transactions` | Missing |
| multi-rail | `public.payment_reconciliation_events` | Missing |
| payment-attempts | `public.reconcile_unipathway_reserved_stripe_payment(uuid,text,text,uuid,uuid,uuid,bigint,text,boolean)` | Missing |
| payment-attempts | `public.reserve_unipathway_invoice_payment(uuid,uuid,uuid,text,text,bigint)` | Missing |
| payment-attempts | `public.unipathway_payment_attempts` | Missing |
| payment-recovery | `public.get_uni_payment_recovery(uuid,text)` | Missing |
| readiness-seed-grant | `public.seed_unipathway_launch_gates(uuid)` | Review required |
| stripe-ledger | `public.record_unipathway_stripe_payment(text,text,uuid,uuid,uuid,bigint,text,boolean)` | Missing |
| stripe-ledger | `public.unipathway_stripe_receipts` | Missing |
