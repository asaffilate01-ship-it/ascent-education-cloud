# UniPathway structured cohort diagnostics — 30 November 2026

## Purpose

This P7 increment improves the quality and consistency of lecturer-authored diagnostic evidence in the existing cohort practice workflow. It replaces a single unstructured learner note with a guided evidence capture while retaining the current learning-task write contract.

## Delivered

- Add a reusable structured diagnostic editor for each selected learner.
- Capture the exact task or question presented, the learner's response or demonstrated work, support/prompts/resources used, observed misconceptions or gaps, and the next teaching step.
- Require the task presented and actual learner response before a new structured diagnostic can be reviewed.
- Preserve legacy free-text diagnostics when opened in the new editor; existing historical records are not rewritten.
- Present the structured evidence as readable sections in the lecturer's final review.
- Validate the composed diagnostic against the existing 4,000-character task field limit before any assignment is sent.
- Extend the existing cohort unit and browser tests to cover structured evidence, individual learner separation, review, and the existing interrupted-save recovery.

## Boundaries

- Uses the existing `unipathway_learning_tasks.diagnostic_evidence` text field and existing `add_unipathway_learning_task` RPC.
- No database migration, new dependency, provider activation, automatic diagnosis, automated grading, or production record mutation.
- The evidence is tutor-recorded formative context. It does not establish syllabus mastery, retention, examination readiness, or a formal grade.
- Supervised practical objectives continue to require their existing supervised evidence; written diagnostic notes do not replace practical sign-off.
- Existing lecturer role, centre, module, learner-plan, reviewed-objective and exact-receipt checks remain authoritative.

## Verification plan

The helper tests cover round-trip serialization, required task/response evidence, legacy free-text recovery and the storage limit. The component tests cover accessible learner-specific fields, legacy recovery and readable review output. The existing cohort browser journey now enters structured diagnostics and verifies the persisted task prompt and learner response. The exact published commit must pass the repository's complete production, database, browser, native and design gates before merge.

Signed-in browser tests use synthetic records. This change does not claim live hosted acceptance, physical-device certification or complete accessibility conformance.
