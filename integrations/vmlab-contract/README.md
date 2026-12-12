# Shared VMLab session receipt v1

The three LMS applications retain learner identity, course assignments, official grades and entitlements. VMLab is the proposed owner of infrastructure lifecycle. This identical server-only verifier is a compatibility foundation, not a deployed broker or a receiver.

- Scope: pinned VMLab Ed25519 public key and the receiving platform, mapped tenant, learner, assignment and attempt.
- Canonical signed payload; maximum five-minute receipt life; contiguous state sequence and finite-state transitions. No provider URLs, credentials, grades, invoice totals or infrastructure identifiers.
- Accept only after a transactional database callback rechecks current integration approval, key revocation, attempt binding, previous state, sequence and unique event ID. The test-only in-memory callback is NOT production replay protection.
- No authority to launch, grade or bill; failed is not proof of cleanup. A receipt from a trusted signer is only as reliable as the broker's provider reconciliation.
- No browser import, cross-tenant permission grant, secret, public route, network, migration or enabled flag.
- Retries and gaps must use authorised durable outbox/inbox reconciliation; never skip a missing state. Use fresh signed receipts when retrying an expired event with the same event ID. No blind replay.

Run: node --test integrations/vmlab-contract/session-receipt.test.mjs (Node 22+).

Next: identify canonical VMLab repository; approved tenant mapping and key rotation; private DB inbox/outbox and RLS tests; transactional budget reservation; provider adapter/worker, independent cleanup; application-specific integration and native/PWA launch/reconnect; external LTI 1.3 and evidence review. Do not activate real provider requests before operator approval, billing cap, tenant isolation and hosted acceptance.
