# UniPathway franchise management — foundation and release gates

## Agreed commercial policy

UniPathway retains the brand, central LMS, technology support, academic standards, course development and marketing. Franchisees fund their own setup, rent, deposit, local staffing and utilities. Physical and hybrid courses and eligible consultancy income use a 20% HQ / 80% branch share on eligible gross revenue (genuine refunds, indirect taxes and agreed pass-through charges excluded). Online referrals are a separate agent stream with a proposed 5% commission; never charge a 20% franchise fee again on the same referral. A centrally delivered lecturer and additional HR support are separate agreed charges; do not include them in the 20% or net them off the eligible gross basis. Consultancy revenue is actual income attributable to the centre, not full university tuition.

## This branch

- Existing tenants and global-superadmin/centre-director membership model are reused. No parallel identities or automatic tenant creation.
- HQ route /landlord/franchises and centre route /director/franchise. Directors can read only their verified centre's plans; only HQ can append revisions.
- Forecasts are not accounts receivable, realised revenue, ledger entries or authorised payments. No automatic bills, deductions, bank transfers, legal signatures or activation.
- Head lease, sublease, jurisdiction, operator, landlord/legal/compliance evidence references, deposits and investment, cost assumptions and revision history.
- AJK legal capacity, permissions, registration, landlord consent and academic approvals must be verified by appropriate counsel/authorities before any lease or franchise execution. A ready-for-review label is not approval.
- Reference identifiers must not contain CNICs, private legal documents, payment details or access tokens.
- Shared lecturer proration preserves the full minor-unit cost using deterministic largest remainder; forecast widget is illustrative, not a student roster or invoice.
- No new dependencies or Lovable usage.

## Database release gate

The SQL under supabase/franchise/foundation.sql is a candidate, intentionally outside the automatically applied migrations directory. The local CLI and full database replay were not available during authoring. The workspace is disabled unless VITE_UNIPATHWAY_FRANCHISE_MANAGEMENT_ENABLED is explicitly true. A source-only merge may occur only after required CI succeeds; do not enable or deploy the franchise workspace for use while the required migration or hosted acceptance is absent. The browser flag is not authorization. Generate the timestamped migration using the repo's Supabase CLI in an isolated environment, replay the complete existing migrations, regenerate database types, compare the candidate to the final migration, verify existing profile/user_roles grants and RLS, and run the existing suite plus npm run test:franchise-db. Do not apply directly to the hosted project. Test two genuine centre accounts, a globally verified owner, unauthenticated access, revoked memberships, concurrent draft revision attempts, and schema cache availability. The isolated fixture exercises the candidate with minimal existing-role tables; the complete historical schema's demo rehearsal also exercises the candidate with actual replayed role policies and a revoked membership. Neither fixture establishes production acceptance. The UI must fail closed on unavailable records. Verify read/write path, accessibility and mobile/desktop navigation with browser tests before release.

## Follow-on delivery sequence

P1: application/KYC/interview and finance-readiness intake, with private evidence storage and retention policy, legal review and manual approval; lease records, expiry reminders, formal landlord consent; no automatic occupation or eviction.
P2: agreement versioning and signature evidence; signed-term gate, awarding-body / centre compliance, territory and approved course catalogue, site launch checklist with human decisions.
P3: finance integration with verified received-payment events and refunds, idempotent attribution and append-only ledger, 20% core fee, separate agent commission, tax and third-party exclusion, reconciliation and human-approved settlement; no payout until live acceptance.
P4: lecturer assignment to course/cohort/enrolment, authorised headcount snapshots, cancellation policy and pro-rata cost invoices; HR support rate cards and approved timesheets.
P5: agent portal linkage, leads, referrals, online attribution, consultancy, conversion and commission clawback; avoid duplicate payment records.
P6: programme approval, equipment/fit-out, recruitment, training, inspections, compliance and support SLAs. Existing LMS and scheduling remain authoritative.
P7: portfolio performance, lease exposure, profitability and renewals, scoped franchise analytics and export, read-only evidence-backed AI assistance and approved actions.
P8: audited launch, suspension, exit and student continuity; tested migration rollback, role-revocation and tenancy isolation, financial reconciliation and deployment revision acceptance.

No commercial term beyond the 20% proposed share is represented as a signed agreement. The 5% agent commission is a proposed default; signed terms and any exception require separate review.

## Additional planning implementation

The P1–P8 readiness desk records immutable, plan-revision-specific evidence references and expiry dates. A verified director submits only within their own centre. Only an independent global HQ member reviews; self-review, duplicate reviews, obsolete plan revisions and cross-centre access are rejected. Acceptance means accepted for planning only, never a signed agreement or launch approval.

The session-only finance preview distinguishes physical/hybrid/consultancy royalties from online referral commissions. It rejects duplicate references, unmatched or excessive refunds, invalid exclusions and cross-stream refunds. It is not connected to provider events or the production ledger. Actual receipt posting, rate-card approval, lecturer enrolment links, HR timesheets, signed contracts, KYC document storage, CRM sync, renewals notifications, automated settlement and lifecycle activation remain follow-on work.

The HQ portfolio uses the latest draft revision for each tenant, flags missing or approaching lease ends and estimates potential HQ head-lease rent exposure without asserting that leases are in force.

Before enabling the release flag, run full CI, candidate migration replay, live role and audit acceptance, responsive franchise-specific browser tests, and approve the legal/commercial terms. Do not enable provider payments or disbursements as part of the planning release.

## Commercial records and monthly reporting increment

The franchise workspace includes append-only commercial reference records (application, KYC, interview, property, agreements, territory, service rate basis, agents, consultancy, inspections and continuity). Only opaque identifiers and date/rate metadata are stored; it does not store KYC files or create enforceable agreements. Records are manually submitted and must be verified using the independent evidence desk.

The monthly return desk accepts closed-month declarations and separates physical receipts, consultancy, online referrals, refunds, exclusions, rent, staffing, lecturer, HR, utilities and other costs. Database generated columns calculate 20% royalty and 5% proposed agent commission. HQ may independently review the latest manual revision; self-review, duplicate review and out-of-scope records are rejected. Draft CSV exports clearly disclaim settlement. Aggregate reporting may differ from per-payment rounding; reconciliation to provider events is required before any invoice or financial settlement. It is not a general ledger or bank integration.

The candidate SQL is still outside migrations and all workspace routes remain default-off. The full historical and isolated database fixtures include commercial scope checks; CI and hosted acceptance are not established by committing these tests.

## Full-schema RLS correction (10 December 2026)
Production CI for the previous foundation revision failed with SQLSTATE 42501, permission denied for get_user_tenant_id. All franchise RLS policies now use private current-caller boolean predicates, with fixed empty search paths and explicit authenticated-only execute grants. They consult authoritative membership and profile rows without recursively invoking legacy membership RLS; no legacy RPC grant or broad identity-table grant is added. Confirm that the private schema is not exposed by the hosted Data API, verify revoked membership and anonymous denial, and run database advisors before migration. The candidate and default-off route gates remain unchanged.

## Managed release and Stripe receipt evidence follow-up
The new ordered source candidates are included in the central managed-release v3 manifest (franchise-foundation → franchise-access → franchise-receipts). Do not enable the franchise flag without institutional account activation, the managed foundation, session-overlay patch on all six tables, and separate hosted acceptance. The receipt evidence projection is a read-only aggregation of matched live Stripe tuition gross, with excluded test, inconsistent, duplicate and other invoice-type counts. It never sets royalties, submits a return, identifies a learner, claims net revenue or posts a payment. Refund and revenue-channel attribution remain separate. See docs/UNIPATHWAY_PLATFORM_WIRING_REVIEW_20261210.md for the wider source audit.
