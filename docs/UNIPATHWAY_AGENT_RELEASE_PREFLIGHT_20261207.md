# Recruitment release preflight — UniPathway
Run the read-only catalogue inventory in scripts/activation/unipathway-agent-release-preflight.sql against the confirmed Lovable project. It checks expected object existence, required columns, private schema and RLS/grants, including client versus service-only RPCs. No business rows or gate values are read.
 
Release order:
1. Verify identity of the hosted UniPathway database; reconcile production schema and take a backup.
2. Install and independently verify the institutional access foundation first. The agent network requires the current institutional-access routine and an active UniPathway tenant. Record a reviewed additive Lovable migration of the agent network candidate with its centre gate off; rerun inventory and real authenticated role checks.
3. Separately reconcile the centre fee ledger migration, governance extension and statement migration in the existing tested dependency order; keep all finance and statement gates off. Reconciliation service calls must also refuse inactive or foreign centres. Do not replay historical migrations or apply untracked DDL.
4. Review adult/guardian consent, retention, referral attribution, actual enrolment linkage, 500 bps eligible receipt rules and linked refunds with the owner/finance team. Exercise real authorised test accounts without real learner records or payouts.
5. Enable a reviewed pilot centre only after role isolation and rollback/disable procedures are accepted. A present object does not establish provider readiness or a safe activated workflow. AI marking needs separate provider/consent approval and calibration.

9 December: direct private RPC entry checks now require current institutional approval, an active UniPathway centre, exact role membership and a unique centre profile. The trusted reconciliation service checks active centre status independently of a human session. Synthetic denial and recovery tests cover these controls. This is source-only; the hosted prerequisites are still absent.
