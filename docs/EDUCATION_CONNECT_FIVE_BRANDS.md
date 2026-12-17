# Five-brand formative learning receipt interoperability

Source-only, based on the public UniPathway v1 contract (PR #483). The five identifiers are traindirekt, stemcoach, skillfinch, unipathway and zakstrader-academy. All routes and integrations stay disabled; no deployed issuer, receiver, identity federation, keys, live data exchange, official grades, award decisions or trading execution. Pairwise institution, tenant, assignment, learner and consent mapping must be separately approved. Atomic durable replay and revocation checks are mandatory in a receiving service. The verifier requires an explicit server-resolved enabled policy and durable acceptOnce callback. In-memory examples are tests only. Each brand retains its own database, access policies and independently managed commercial platform.

Run: node --test scripts/tests/learning-formative-receipt.node.test.mjs

TrainDirekt consolidation: https://github.com/asaffilate01-ship-it/horizon-educate/pull/8

Brand update (17 December 2026): the signed v1 peer ID `zakstrader-academy` represents **Quantminster Academy**, https://quantminster.com. The literal identifier is deliberately retained for validation of existing signed receipts. No integration is enabled by this name change.
