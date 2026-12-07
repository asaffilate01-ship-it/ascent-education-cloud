# Recruitment release preflight — UniPathway
Run the read-only catalogue inventory in scripts/activation/unipathway-agent-release-preflight.sql against the confirmed Lovable project. It checks expected object existence, required columns, private schema and RLS/grants, including client versus service-only RPCs. No business rows or gate values are read.
 
Release order:
1. Verify identity of the hosted UniPathway database; reconcile production schema and take a backup.
2. Record a reviewed additive Lovable migration of the agent network candidate (use the final reviewed version), with centre gate off; rerun inventory and real authenticated role checks.
3. Separately reconcile the centre fee ledger migration and the governance extension; keep finance gate off. Do not replay historical migrations or apply untracked DDL.
4. Review adult/guardian consent, retention, referral attribution, actual enrolment linkage, 500 bps eligible receipt rules and linked refunds with the owner/finance team. Exercise real authorised test accounts without real learner records or payouts.
5. Enable a reviewed pilot centre only after role isolation and rollback/disable procedures are accepted. A present object does not establish provider readiness or a safe activated workflow. AI marking needs separate provider/consent approval and calibration.
