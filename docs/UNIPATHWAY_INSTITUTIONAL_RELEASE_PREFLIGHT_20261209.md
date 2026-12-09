# Institutional release preflight — 9 December 2026

Read-only catalogue query ran against the verified Lovable UNIPATHWAY project 2c97a03a-f146-4ff5-a22b-3765cf2f538f. Source parity was confirmed at merged main c4342723b1ea063e868792b9d5dd744b8b9e33b7. Publication of that exact build is not established.

- All 21 named Auth/profile/role/tenant column prerequisites were found with expected types. No personal data was selected.
- The identity approval schema, access RPC, token hook and MFA overlay are absent. The agent network, fee ledger and statement prerequisites are still missing.
- 0 authenticated-accessible public/storage tables without RLS; 0 authenticated-selectable public views without security_invoker in the checked scope.
- 191 authenticated-callable and 66 anon-callable public SECURITY DEFINER routines. These counts may overlap and include intentionally public endpoints. They are an inventory, not vulnerabilities or evidence of safety. The new routine review query returns signatures and markers only; inspect definitions and downstream calls separately.
- The existing employer applicant withdrawal exclusion is still missing. STEMCoach link table and routine, and the proposed private WhatsApp inbox and RPCs, are absent.

## Improvement to the still-uninstalled institutional forward candidate
The operator-approved identity predicate now checks current auth.users anonymity, soft-deletion and ban state, plus unique profile ownership, rather than trusting an old signed token alone. The existing test fixture covers temporary ban, expiry, email confirmation and deleted/anonymous accounts. A current session row and AAL2 remain required; session presence is not a guarantee of every Auth timeout/refresh policy. Validate native Auth settings independently.

## Required managed release order
1. Verify exact Auth project, operator approvals, break-glass and backup/restore. Use the Lovable-managed schema mechanism to install the reviewed foundation. Never run raw DDL on this managed backend. No hook, flag or account is enabled by this commit.
2. Reconcile and classify every privileged routine, storage signer, view and edge path, and verify AAL1 onboarding and AAL2 access including revocation; only then apply the restrictive overlay and enable the coordinated auth settings. Existing public entrypoints need explicit contracts. The new preflight cannot replace negative role tests.
3. Reconcile employer privacy #451, fee ledger and agent network/governance/statements, and the private WhatsApp candidate #456 using their dependency order and real acceptance. Keep gates off.
4. Independently configure mail, payments, Graph, STEMCoach and other providers; verify receipts. No provider keys, live account settings, student records or SQL schema were modified here.
