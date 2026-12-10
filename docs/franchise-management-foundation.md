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

The SQL under supabase/franchise/foundation.sql is a candidate, intentionally outside the automatically applied migrations directory. The local CLI and full database replay were not available during authoring. Do not merge for public deployment while the required migration is absent. Generate the timestamped migration using the repo's Supabase CLI in an isolated environment, replay the complete existing migrations, regenerate database types, compare the candidate to the final migration, verify existing profile/user_roles grants and RLS, and run the existing suite plus npm run test:franchise-db. Do not apply directly to the hosted project. Test two genuine centre accounts, a globally verified owner, unauthenticated access, revoked memberships, concurrent draft revision attempts, and schema cache availability. The fixture exercises only the candidate with minimal existing-role tables, not production RLS. The UI must fail closed on unavailable records. Verify read/write path, accessibility and mobile/desktop navigation with browser tests before release.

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
