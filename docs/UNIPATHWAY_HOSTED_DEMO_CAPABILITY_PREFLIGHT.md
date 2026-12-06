# Hosted UniPathway capability preflight

Run the read-only SQL in [unipathway-demo-hosted-preflight.sql](activation/unipathway-demo-hosted-preflight.sql) against the independently identified UniPathway database. The query returns only object names and basic metadata status. It does not read student records, grant access, invoke RPCs, change schema or certify end-to-end functionality.

## Observed metadata — 5 December 2026

The Lovable project named UNIPATHWAY was matched to the GitHub main merge commit 06ed40d473c974959afd2b1f80820ac073e47ff4 before the read-only checks. At inspection, the database exposed 17 of the 21 application role enum values. There were 2 centres, 5 programmes, 29 modules, 1 enrolment, 46 education-partner records, no employer organisations or live classes, and no demo centre or matching demo profile. Existing records are not assumed to be fictional.

The current preflight returned 67 prerequisite rows: 17 roles present, 20 RLS-enabled tables, 15 authenticated RPC grant checks, 3 private buckets, and 12 missing prerequisites. Counts and metadata are a dated snapshot, not live status or a feature-completion score.

Missing prerequisites:
- Office Administrator, HR Officer, Secretary and Security Officer role enum values.
- Office capability profile table and workspace, read and update RPCs.
- Institutional access RPC, native-device table, and service-role Stripe settlement RPC.
- Private centre-document bucket. Existing coursework, module-materials and class-media buckets were separately confirmed private.

## Reconciliation order

1. Review the existing forward migration scripts and their dependency/ledger state; take and verify a backup, and rehearse all changes against a disposable database.
2. Reconcile role enum migrations before role-dependent functions; preserve all existing users and roles. Verify the office capability policies and negative permission cases before switching on office access. No new accounts are needed for metadata checks.
3. Review institutional authentication, payment settlement and device registration prerequisites. Installing an object does not enable a provider. Use independently authorised test credentials and real role-specific acceptance.
4. Keep the full hosted demo on an isolated project. The connected Lovable database contains institutional records and is not a safe place for a shared global-owner demo account or destructive reset. Seed the isolated project and verify actual feature actions there.
5. Rerun the preflight after reviewed changes. Do not treat matching metadata as proof of RLS correctness, successful storage access, provider delivery or production readiness.

This document records read-only findings. It does not authorise live schema changes, provider activation or a new paid project.
