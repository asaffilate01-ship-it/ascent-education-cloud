# UniPathway learning continuity — 30 November 2026

## Delivered scope

This P5/P6/P7/P9 increment improves the existing learner and lecturer learning-plan routes. It reuses their authorised plan, activity, attempt and human-review contracts. No new database schema, provider account, paid generation or hosted feature activation is introduced.

### Practice evidence and next action

The selected plan offers **Open suggested activity** for the exact available activity. Current pending work remains distinct from feedback on the newest submitted reviewed response. Learners can read that feedback without revealing completed answers; **Previous work and tutor reviews** is collapsed initially and supports keyboard disclosure. Tutors see the current response alongside the previous reviewed response and make an explicit outcome selection before confirming their review.

All practice submission and review dates display in Pakistan time. The evidence projection verifies task identity, unique attempt IDs, response shape, known outcomes, pending consistency and timezone-qualified chronology. A future, malformed or inconsistent record cannot supply a new attempt or review form, reassuring counts or repeated-practice claims. The selected plan suppresses its progress totals if its activity evidence needs checking.

Reviewed-attempt and independent-review counts describe only this activity. A repeated-practice comparison is shown only when the later of the two newest reviewed responses was submitted strictly after the earlier tutor feedback. Tied submission instants, overlapping reviews, an older unresolved response and help-only records cannot establish that comparison. A late review of older work does not replace feedback on newer submitted work. These facts do not measure retention, curriculum mastery, examination readiness or a formal grade.

### Individual save recovery

Plan creation/opening, activity assignment, learner attempts and tutor reviews now share a receipt-driven save flow:

1. Copy and freeze the exact request values independently of editable form state.
2. Check the exact stored reference before sending. A matching existing receipt completes recovery without another RPC.
3. Recheck an optional curriculum source only when an activity write is still needed.
4. Mark the request as possibly sent before calling the existing RPC, then verify the stored record even if its transport response is lost or rejected.
5. Confirm only a matching stored identity and payload. A success response by itself is insufficient.

An uncertain save retains the original UUID and values, disables other practice mutations, plan selection and workspace refresh, and offers **Check recorded status** and **Retry same request**. A status check is read-only. A missing record is unresolved; a conflicting row never causes another write. A later curriculum-preflight failure cannot erase an earlier possible write. The browser receives a close/reload warning during a pending or uncertain save. A visible **Learning save confirmed** receipt names the verified record after the workspace refreshes.

Before a tutor review can be sent, the exact pending attempt must still exist under the original activity and match the response, help flag and submission time the tutor read. The all-null unreviewed state is distinct from a missing row. Reviewed records must match the original outcome, feedback and reviewing tutor with coherent review dates. Changed or missing records are not reviewed by a retry.

Basic guardian-sharing controls participate in the practice lease and ignore stale completions. Gated session-report controls are disabled while a practice request is held, with their drafts preserved. Session reports retain their separate state machine and activation gate; this increment does not create a global transaction across report and practice operations.

### Cohort reconciliation

The original active lecturer, centre, currently assigned module and every exact plan-to-module-to-learner identity are checked before historical receipt reads. Display names, module labels and current enrolment are not identities of an already saved task. Original matching assignments can therefore be confirmed after a rename or withdrawal.

Every new task still requires the full current roster, reviewed labels, selected plan identities and reviewed objective immediately before its RPC. A withdrawn learner or changed source blocks further assignment. Confirmed records remain confirmed, and an unresolved request that may have been sent cannot be edited or discarded through partial finish. Missing/rebound plans, revoked module assignment, account changes and payload/creator mismatches continue to fail closed.

## Verification

Focused regressions cover evidence chronology and disclosure, exact save receipts, read-only checks, same-request retries, stale completion, double clicks, changed review evidence and cohort recovery after roster changes. Browser acceptance uses synthetic records only and exercises the actual protected learner and lecturer routes at 360, 390, 768 and 1440 pixels, light/dark themes, 200% text, reduced motion and keyboard disclosure. The production workflow retains these screenshots and failure traces with its existing UX evidence artifact.

The release must pass the existing typecheck, lint, unit, database, Edge, build, browser, Android, iOS and design gates on its published commit before merge. Validation counts and the merged PR are recorded in the release review rather than inferred from source changes.

## Remaining backend and operational phases

Recovery still depends on the open workspace. Closing it, changing accounts or navigating to a different keyed workspace discards the in-memory request. No private diagnostic notes are silently persisted in browser storage. Durable cross-session or cross-device recovery requires an authorised server ledger with immutable batch identities, atomic per-learner dispatch and durable objective bindings.

Teacher-configured reassessment dates, explicit reassessment/retention outcomes, permanent objective relationships and curriculum mastery mapping require separate persisted contracts and verified forward patches against the hosted predecessor schema. The existing seven-day retention suggestion remains a disclosed local planning default.

This code release does not prove hosted deployment, live schema compatibility, real enrolled-role acceptance, physical-device testing or institutional approval. It performs no live academic writes, grade release or external provider activation. No Lovable agent build or credit-consuming generation is used.
