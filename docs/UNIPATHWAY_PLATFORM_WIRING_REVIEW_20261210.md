# UniPathway platform wiring review — 10 December 2026

**Reviewed main:** ebacdd139fdd7e06271a81498eadc5d907deb014 (merged franchise PR #479, including #480). Production CI for its exact PR head passed nine jobs: manifest, build, typecheck, lint, unit tests, database rehearsal, edge tests, synthetic role shells and browser acceptance. Native builds, dependency and advisory design checks also passed. Main push acceptance remains separate. This document is a source review, not a live deployment, accreditation or vendor verification.

## Inventory and known limitations

- 376 literal route declarations in src/App.tsx; 21 role homes resolve to declared routes. These are route declarations, not 376 independently functioning features. Several paths share workspaces.
- Main route families: HQ 25, director 54, lecturer 31, student 38, programme 19, admissions 15, office 4, finance 10, agent 12, IQA 9, exams 10, parent 6, university partner 5, employer 4, marketing 6, tenant public 9. Additional public, classroom, security, welfare, assessment and shared routes exist.
- The checked-in docs/UNIPATHWAY_DASHBOARD_INVENTORY.md reports an older 284 routes / 189 pages; docs/UNIPATHWAY_FUNCTION_WIRING.md reports an older 43 function directories / 17 literal caller groups. Neither is current coverage evidence.
- Source-inventory workflow runs the existing TypeScript AST scans and retains both reports with the checked-out revision. Review unmatched calls, dynamic references, reused pages and candidate buttons. A webhook, worker or scheduled endpoint may legitimately have no frontend caller. Do not delete or wire everything solely because a literal caller is absent.
- Only the separately owned Dishbee Supabase project was available via the connected project inventory; UniPathway is Lovable-managed. Do not use the other project's database. No hosted credentials, data, schema or provider were accessed or changed. Public homepage, fees, login and quantity-surveying URL checks via the browsing interface could not be verified; that does not prove the site is down.

## Platform workstreams

| Area | Source wiring inspected | Outstanding acceptance and work |
|---|---|---|
| Public site and catalogue | PromoHome, Jhelum/online pages, fees, course and destination pages, applications, careers and teach-with-us routes | Verify published revision, actual lead capture, fees/intakes, approved claims, official channels, mobile navigation and accessibility. |
| HQ, multi-tenancy and franchise | LandlordDashboard, CentreDirectory, role guards, franchise plan/evidence/monthly returns and commercial desk | Managed database installation, actual role grants and hosted acceptance. Franchise-specific intake, KYC uploads, signatures, student attribution, invoice and settlement workflows not complete. |
| Institutional identity and roles | AuthContext, roleMembership, RoleGuard, institutional auth/overlay candidates | Auth hook, approved accounts, MFA session revocation, restricted privileged RPC review, hosted JWT negative tests; do not bypass with client flags. |
| Admissions and student lifecycle | AdmissionsCRM, AdmissionsReviewDesk, student applications, enrolment, learning and guardians; real schema rehearsal of admission handover | Test real permitted application-to-enrolment, document access, funding, class allocation, child isolation and retention. |
| Academic LMS and quality | Lecturer teaching, module/lesson content, course specifications, assessment management, independent marking, IQA and appeals | Complete document annotation, approved shared feedback, SCORM/LTI and actual awarding-body evidence. Verify marking, moderation and publication end to end. |
| Tuition and academies | Tuition academy, IELTS academy and mock operations, tech, finance/trading, QS and beauty pages | Approve programmes and intakes, actual lecturer schedules, assessment materials, student/parent reporting and private enrolment permissions. QS practice PR #478 reviewed separately. |
| Microsoft education, classroom and media | Teams calendar/accounts/recordings/attendance workers, classroom, whiteboard and lesson archive | Authorised Microsoft tenant, licences, credentials, scheduled workers, genuine invitation/recording/attendance acceptance. |
| Finance, payments and HR | FinanceDashboard, funding, recovery, Stripe receipt ledger, payment attempts, education rails, teaching rates and timesheets, remuneration preparation | Install managed equivalent after drift review; verify payment/refund reconciliation, Pakistani merchant rails, sponsor obligations, payroll deductions and settlement. No live provider is certified by code. |
| Agent/consultancy/progression | AgentNetworkWorkspace, AgentGovernanceWorkspace, statements, university/employer partners and commission ledger | Reviewed agent gates and consent, referral handover, actual eligible receipt attribution, independent review, commission clawback and payment acceptance. |
| Labs, AI and integrations | Browser language/tech labs, managed lab gateway, Omniqora purpose-specific integration, STEMCoach and Quantminster educational connection | Provider configuration, model budgets, approved data scope, provisioning/expiry, capacity, physical class trial, human approval for marks. Hidden Study Tutor stays withheld. |
| Communications and public contact | Messaging/notifications, mail workers, secure contact, WhatsApp private inbox | Hosted mailboxes, provider credentials, worker health, Meta signed ingress, opt-out, Turnstile and durable quota acceptance. |
| Security and facilities | Security command, visitors, CCTV gateway, facilities and muster workspaces | Legal identity provider, hardware/NVR and network compatibility, physical inspections and independent emergency procedures. |
| PWA/native and UX | Native bridge, offline learning, responsive routes and synthetic browser/native CI | Actual publication, real users on supported devices, signing/store distribution, permission and offline/reconnect journeys. |

## This follow-up increment

- Adds franchise module to existing release switch register; requires both institutional identity and franchise flags explicitly true. Example remains false.
- Adds source-only managed foundation, institutional access and receipt-review steps. Manifest v3 now has 19 ordered steps and 58 metadata probes; imported v2 snapshots must be re-run. These are metadata, not approval.
- Adds restrictive approved-session policy on each of six franchise tables even when created after the existing institutional overlay. Private current-caller helpers check actual membership and session; no identity privilege expansion.
- Read-only Stripe gross tuition receipt review: Pakistan-time closed month, verified payment and invoice correlation, test receipts excluded, mismatch and other-type counts. No student/payment IDs, no new receipt or royalty posting, no external API calls. Revenue-channel, refunds, exclusions, sponsor funding and non-Stripe rail reconciliation still necessary.
- Offline regression fixtures check rejected missing session, revoked role, foreign tenant, malformed month, duplicated payment, mismatch, test mode, refunded invoice, period boundary, metadata permission regressions and source handoff dependency ordering.
- All SQL is a review candidate. Install only with approved managed migration, reviewed transaction, rollback/backup, schema advisors, actual session/tenant tests and independently verified build. No provider activation or legally binding action.

## Prioritized backlog

P0: exact main publication and live identity/MFA/recovery; inspect managed metadata using the confirmed UniPathway project, verify restrictive policies, no direct replay of historical migrations.
P1: admissions and KYC/private evidence retention; agreements/leases, academic and institutional approvals, payment/revenue channel mapping, receipt refunds and independent reconciliation, teacher/HR actual service attribution.
P2: authorised finance and agent operational settlement, approved programmes, Teams/media/lab and email/WhatsApp connections, real device flows; do not treat draft/manual calculations as invoices.
P3–P8 (franchise): receipt-to-channel ledger, cost allocation tied to real enrolled cohorts, service orders/timesheets, agent contracts/attribution, inspection and support workflows, renewal notices and full continuity/exit acceptance.
P9 (whole platform): publication, accessibility, native distribution and operational monitoring after required evidence.

No migration, billing, payroll, signing, provider dispatch or gate activation has been performed in this review. No Lovable credits used.

## 10 December evening update

Main now includes #478 (QS comparison), #479/#480 (franchise foundation), #481 (institutional access and receipt review), #482 (cloud lab operations) and #483 (portable signed formative receipt contract). Main merge revision at review: b69a7a2ba03b399460284275d341fd91e325929b. The exact PR #481 source-inventory run 48542258871 reported 246 page files, 376 literal route declarations, 29 button candidates for manual review, 55 Edge Function directories, 27 with literal frontend references, 28 without, zero unmatched literal references and two unresolved dynamic/malformed targets. Do not treat a worker/webhook without a frontend caller as broken.

The next franchise service increment adds an academic programme catalogue with current active-enrolment bounds, persistent lecturer/HR service requests, exact retry keys and independent HQ rate quotes. All are planning records; no actual lecturer is booked, no attendance is recorded, no staff is paid and no finance record is posted. Classroom/hybrid participation is an explicitly declared subset of recorded active enrolments, not inferred from enrolment alone. Stale enrolment counts block quote creation. Existing teaching rate and timesheet workspaces remain authoritative for actual delivery and approved claims. The v4 managed release handoff has 20 steps and 66 metadata probes, including two read-only-to-browser tables, restrictive institutional MFA and six scoped private/public routine probes. Run the new candidate through managed installation and hosted approval; imported v3 reports are obsolete.

Remaining workstreams: KYC/contract execution, verified non-Stripe and refund attribution, lecturer multi-centre delivery and actual approved timesheet/service billing, legal readiness, real environment identity/MFA, published build/device acceptance, payment providers, Teams/mail/WhatsApp and signed receipt receiver with consent and replay persistence. No provider, production or Lovable changes performed.

## Hosted preflight and delivery follow-up (22:00 UTC, 10 December)

The authenticated Lovable connector identified the exact existing UNIPATHWAY project (2c97a03a-f146-4ff5-a22b-3765cf2f538f), enabled Supabase backend, published project state and reported source revision 20dd013323e7959857c1f4e01fc3260d69a3957a (merged PR #484). A published-project flag and latest source SHA do not prove the actual published frontend revision.

Executed the exact main v4 **read-only** managed metadata preflight. Timestamp 2026-12-10T22:00:36.530548+00:00; one matching tenant slug; 66 probes: 64 missing, one metadata-only present (employer application table), one review-required (internal readiness seed routine execute boundary). All 24 franchise probes were missing. This count describes probes, not unique tables or percentage of the application. Institutional identity/MFA overlay, verified Stripe ledger, payment attempts/recovery, multi-rail managed equivalents, agent settlement/governance/statements, STEMCoach, WhatsApp, public jobs and workforce prerequisites remain missing in the inspected scope.

The managed seed grant forward specification already exists. Preserve its owner/service and tenant-init trigger checks; reconcile and install via the authorised managed migration mechanism. Do not replay the historical migrations or execute raw hosted DDL. Before installing any candidate, confirm target and current schema, backup and restore acceptance, exact dependency ordering and audited migration records. The Lovable connector was used only for read-only metadata; no agent build or production write was requested.

The new franchise-delivery candidate adds three immutable RLS/MFA-protected tables: receiving-centre quote acceptance, completed-period service declarations, independent HQ billing-review decisions. Charges are generated in paisa against the immutable quote and bounded by accepted student/minute quantities. Declined quotes cannot proceed, new acceptance requires the latest plan, historically accepted plans remain reviewable, direct actor/rate/charge overrides are rejected, and duplicate stages are blocked. Actual delivery remains a centre declaration supported by independently checked evidence: no inference of attendance, signed contract, invoice, payroll, tax or settlement. Managed manifest v5 has 21 steps and 69 probes; regenerate the hosted metadata snapshot against v5 after exact revision CI. No live installation performed.
