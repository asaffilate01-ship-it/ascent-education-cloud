# UniPathway employer consent and recruitment rollout — 8 December 2026

Reconciles the independently reviewed security and applicant workflow from draft #149 onto current main without undoing the newer careers workspace, scoped employer register or write receipt checks.

## Actual hosted findings (read-only, Lovable project 2c97a03a-f146-4ff5-a22b-3765cf2f538f)
- Confirmed matching UniPathway project and current main commit; one tenant with slug unipathway.
- 189 public base tables, all with RLS enabled. This is metadata, not proof of every row policy.
- Four employer tables exist; zero organisations, memberships, vacancies or applications at inspection. The supervised placements table now exists (older #149 inventory is outdated).
- Employer SELECT policy does not exclude withdrawn applications. The existing trigger does not enforce application expiry, immutable consent/statement or recruitment status transitions.
- The exact forward-only candidate from #149 passed its earlier synthetic Production CI and a hosted rollback-only schema rehearsal. A follow-up metadata query confirmed the original policy and function remained unchanged: no persistent change was made.
- Lovable returned a managed Drizzle migration warning on the rollback rehearsal. Do not run DDL through the raw query tool or add an unmanaged migration file; use the project-managed migration workflow. If a future managed migration fails with an object already exists error, contact Lovable support. No credentials, student records, production registrations or actual applicant information were collected or created.

## Candidate
- Preserve current jobs UI. Add student withdrawal with explicit confirmation, exact prior status and account/tenant scoped receipt.
- Read employer candidate summaries from verified opportunities only; retrieve a single consented statement explicitly on demand; discard late or out-of-scope results. Do not grant general student-file access.
- Centre leadership records permitted recruitment status changes; admissions remains read-only.
- Existing rollback-default script `scripts/activation/prepare-unipathway-employer-privacy.mjs` is a reviewed SQL specification, not a managed migration. No automatic execution. Install the equivalent through Lovable's managed migration workflow only after approval.
- PGlite rehearsal covers grants, cross-centre denial, withdrawal invisibility, immutable statement and consent, exact transitions and expiry. Browser acceptance uses synthetic records only.

## Mandatory activation sequence (source merge is not activation)
1. Review latest CI, back up and reconcile the managed migration against the verified hosted predecessor. Preserve the four original tables. Do not replay history.
2. Use the managed migration workflow to apply the equivalent restricted policy and trigger changes; retain exact change receipt. Verify metadata, actual direct signed-in role access and negative cross-organisation checks using authorised test accounts.
3. Source-only merge of the fail-closed UI may precede installation: the versioned privacy receipt must be present, true and scoped to the current user, centre and role before applicant submission/withdrawal, employer applicant queries or centre decisions are permitted. Existing browsing and manual admissions contact remain available. Keep production activation and publication approval separate. Install and verify managed SQL and direct signed-in RLS/trigger tests before enabling applicant operations. The frontend is not a direct-API security boundary.
4. Further work: audited interview scheduling, explicit public posting projection, independent candidate-only accounts and secure CV storage. No public access to private education or recruitment tables.

## Other verified hosted release gaps
Existing agent preflight: six foundation and nine marking-column checks present; eleven recruitment, six fee ledger, eight governance and six statement checks missing. Prepare managed equivalents of the four existing forward scripts in dependency order, run preflight again and keep the individual service gates disabled until authorised acceptance and genuine finance reconciliation. No payouts or assumed commission totals.

The readiness register has twenty integrations marked not_configured (seven required for launch), with no health receipts; forty-two readiness checks are pending. The register is recorded evidence, not a live test of every provider. Obtain independent provider receipts for email, local payments, Microsoft Education/Entra Graph, STEMCoach identity and progress sync, plus the other services. No provider secrets were accessed.

## Source merge reconciliation — 9 December 2026
The original draft prohibited merge because the applicant UI lacked a fail-closed hosted dependency check. The current version includes a transaction-bound release receipt, checks it again before sensitive actions and tests denied/missing receipts. The actual hosted receipt and identity RPC remain absent. Source can therefore merge with applicant actions paused; production privacy remains unverified until the managed migration and authorised acceptance are completed. Do not represent this merge as correcting the existing hosted RLS policy or enable unverified applicant operations. No direct DDL or provider activation.
