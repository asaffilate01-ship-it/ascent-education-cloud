# Real-schema demonstration foundation

This release prepares deterministic fictional data for the real application schema, not a parallel mock dashboard. The fixture plan defines all 21 roles as distinct actors, additional learners/applicant and an unrelated centre for isolation tests (26 actors). It defines three course/module pairs, three class invitations, three unpaid invoices, three fictional employer organisations, three international education partners, and a pending admission.

The fresh-schema PGlite rehearsal runs after baseline schema and access acceptance. It rehearses the existing, separately gated office role/capability scripts in disposable memory and seeds the fixtures inside a transaction. It exercises actual admission handover, learner module permissions, cross-centre rejection, employer and education partner creation as a director, and the scoped office workspace RPC. The transaction is rolled back. No credentials, hosted Auth calls, payment, message, meeting, external provider, model or MCP execution occur.

## Why separate identities matter

Selecting an active UI role does not remove the account's other database memberships. A single account holding lecturer, assessor, IQA and owner memberships cannot demonstrate independent approvals or negative permission checks faithfully. The public one-code practice academy remains independent; the authenticated demo needs a protected server-side session broker with per-session isolation and role-specific synthetic identities. Do not hardcode shared real passwords, mint an institutional superadmin from a browser code, or weaken MFA and RLS. The previous single shared-account acceptance is not sufficient for full feature parity.

## Remaining hosted gate

1. Independently identify and provision the dedicated disposable UniPathway demo project and approved origin. Do not clone production data, use Dishbee, or use a remote destructive reset.
2. Review schema/forward activation and map fictional actors to verified demo Auth identities. Seed all actual feature tables with validated relationships. Keep provider workers disabled unless connected to dedicated sandbox adapters and test credentials.
3. Implement protected, rate-limited one-code session exchange and scoped role switching; revoke sessions and reset only the corresponding isolated demo namespace. Never allow one visitor to reset another's session or use a real institution.
4. Test all actual dashboard destinations, create/update operations, approvals, readbacks, negative permissions, and PWA/Android/iOS on real devices. Rehearsed schema checks do not certify live operation.

References: [Supabase seed data](https://supabase.com/docs/guides/local-development/seeding-your-database), [Moodle populated demo and sandbox](https://moodle.org/demo/), [Open edX sandbox](https://openedx.org/sandbox/), [OpenAI Agents SDK approval flow](https://github.com/openai/openai-agents-js/blob/main/docs/src/content/docs/guides/human-in-the-loop.mdx). Adapt repeatable data and explicit approval boundaries without granting real provider access.
