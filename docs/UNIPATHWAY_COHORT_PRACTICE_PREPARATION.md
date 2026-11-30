# Reviewed cohort practice and exact learner handoffs

## What this phase delivers

This P4/P5/P6/P9 phase connects the existing lecturer learning workspace, reviewed syllabus objectives and individual formative practice records. It builds on the curriculum evidence desk in PR #340 and the personal revision and intervention desk in PR #339.

An assigned lecturer can open **Prepare cohort practice**, select a reviewed objective and author reinforcement, guided application and extension activities once. The lecturer selects up to 50 existing individual plans, chooses an approach for each learner and records that learner's actual diagnostic observations and starting point. No learners are selected automatically. Learners without a plan remain visible but cannot receive an assignment until a goal and individual plan have been recorded.

The review step shows every learner, observed starting point, diagnostic note, exact activity, curriculum reference and individual assignment reference. It makes no write. The lecturer explicitly confirms the reviewed assignments. Saved activities use the existing `add_unipathway_learning_task` RPC and become ordinary individual learning activities in the learner's authorised plan.

The curriculum evidence desk now links to each learner's priority practice record. It chooses pending help and review before lower-priority evidence, preserves the module and objective, and opens the exact verified plan and activity. A learner without a plan is passed to the existing plan preparation form. Missing, conflicting or foreign references show an unavailable state and an explicit recovery action; they do not silently open another learner's record.

## Assignment and recovery behaviour

- The reviewed batch is copied and frozen with one stable UUID per learner. An activity's approach and diagnostic are individual even when its authored exercise is shared.
- The current active lecturer role, assigned module, enrolled roster, selected plan identities and current reviewed objective are checked before sending new work. Account, centre or role changes end the active workspace.
- Every original UUID is checked before a retry sends another task. A confirmed receipt must match the exact plan, creating tutor, skill, baseline, diagnostic and instruction. A lost RPC response is recoverable when the matching saved record can be read.
- Historical receipt checks require the original active lecturer, centre, currently assigned module and unchanged plan-to-module-to-learner identities. A renamed learner, renamed module or withdrawn enrolment no longer prevents reconciling an already saved original UUID. Those changes still block every new task through the full roster, reviewed-label and objective preflight.
- Saves are sequential and may partially succeed. The first unconfirmed outcome stops subsequent writes. Confirmed, unconfirmed and not-yet-assigned learners remain distinct. Previously confirmed assignments are not resent.
- Other practice mutations and refresh are locked while the reviewed batch is active. A preflight failure before any possible write permits returning to the editor. After a possible write, the original payload and references are retained for recovery.
- If some assignments are confirmed and every remaining assignment was never sent, the lecturer can explicitly finish with the confirmed assignments only. The confirmation names the saved and unsent counts. This option is unavailable while any unresolved request may have reached the server.
- Selecting a module, drafting, searching, reviewing or following a practice link creates no enrolment, plan, grade, message or provider job. Existing goals and unselected learner plans are preserved.

Recovery state is held in the current page session. Keep the workspace open while a save is unresolved. This phase does not add durable draft storage, an atomic bulk transaction or a new database relationship between curriculum objectives and practice. Curriculum references remain canonical text embedded in the existing activity record. They support inspection, not a formal mastery decision. Supervised practical requirements remain visible and are not satisfied by written practice alone.

## Verification and release boundary

Regression coverage exercises frozen review payloads, individual diagnostics and approaches, wrong roles and centres, revoked enrolment, changed source objectives, exact saved records, lost responses, partial recovery, repeated clicks and unavailable learner handoffs. Browser acceptance uses fictional records and verifies the real protected teaching route, review-before-write, interrupted saves, source changes and mobile/desktop layouts, including enlarged text and dark mode.

The 30 November learning-continuity update adds regression coverage for renamed and withdrawn learners, changed module titles, rebound or missing plan identities, and a late receipt after repeated uncertain checks. A missing receipt after a possible write never becomes permission to edit or discard that request. See `UNIPATHWAY_LEARNING_CONTINUITY_20261130.md` for the connected individual-save and practice-evidence behaviour.

The production CI workflow includes the cohort browser scenarios. Source typecheck, lint, unit tests, build, database/Edge checks and native build gates remain in place. The code reuses existing database contracts and does not deploy a migration, change provider configuration or publish the hosted website. Authenticated acceptance against the exact hosted schema and real enrolled roles remains a separate operational check.
