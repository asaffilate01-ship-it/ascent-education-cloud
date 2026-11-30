# UniPathway learner-success delivery programme (P0–P9)

## Scope and evidence
The 29 November 2026 connected-project inspection recorded 5 active programmes, 29 active modules, 8 published lessons, 1 active enrolment, no individual learning plans, no assessment briefs or released results, 65 pending readiness checks and 26 not-configured integration records. These are a point-in-time aggregate snapshot, potentially including fixtures, not a certification of live academic delivery. The main codebase, hosted schema, published build, institution approvals and provider accounts require independent verification. The existing operational P0–P9 readiness register retains its original meanings; this document is a separate learner-success delivery plan.

| Phase | Deliverable | Acceptance evidence |
|---|---|---|
| P0 | CI recovery, production schema reconciliation, role/RLS and storage isolation | Exact-head checks, reviewed forward patches, isolated restore rehearsal and two-centre authenticated negative tests |
| P1 | Isolated 21-role demo | Separate project/origin, synthetic data, verified memberships and MFA; no production privileges or external sends |
| P2 | Public discovery and conversion | Accurate intake, fees, mode, approved course claims and contact details; mobile accessibility and crawl verification |
| P3 | Course management | Reviewed programme/module specifications, versioned outcomes and distribution rights, publication decisions and intake readiness |
| P4 | Lesson management | Outcome-mapped, rights-reviewed, versioned lessons, resources, classroom and practical activities; learner publication checks |
| P5 | Individual learning plans | Authorised lecturer roster, separate learner plans, diagnostic evidence, learner-submitted practice, human-reviewed outcome and exact save receipts |
| P6 | Cohort learning desk | Complete scoped learner-module coverage, plan gaps, intervention/help and review queues, search/pagination, open or prepare plan without automatic writes |
| P7 | Progression and revision | Evidence-based next practice, reassessment, tutor interventions, curriculum mastery/retention and authorised guardian reports; no automatic academic grades |
| P8 | Connected learning and approved intelligence | Teams, browser and cloud labs, offline and approved AI/MCP tools; provider permissions, cost and human-review evidence |
| P9 | Experience and release | 360/390/768/1440px, keyboard, zoom, offline/error recovery, real role flows and capacity testing |

## Current implementation
This release implements a cohort learning desk and individual evidence summaries using the existing `unipathway_learning_plans`, `unipathway_learning_tasks`, `unipathway_learning_attempts` and roster RPC. The lecturer view is restricted to the active lecturer role and assigned modules; the learner view is restricted to the active student role and that student's plans. Parent sharing, report activation and formal assessment permissions are not expanded.

Records are read in bounded pages and ID batches. Counts represent assigned activities and learner-module places, not official curriculum coverage or predicted examination results. A plan may be missing even though the learner is enrolled. A pending review is not an independent outcome, and an unattempted activity is not a demonstrated weakness. Existing plans are reopened without replacing their agreed goals. New practice remains a human-reviewed, explicit per-learner action; no bulk enrolment, automatic plan creation, grade changes or AI-generated lesson publication.

Basic plan/task/attempt/review writes check the stored record before refreshing. An ambiguous response retains the original form payload for a same-request retry. Existing server-generated plan IDs and task/attempt idempotency contracts remain in place. The separate tuition-report and guardian-sharing workflows retain their existing contracts and activation gates.

The 30 November learning-continuity phase adds visible receipts, read-only status checks and immutable retry payloads for individual learning saves. Practice controls remain locked while a possible write is unresolved. Tutor reviews require the original activity, response, help flag and submission time to match the stored pending record before sending. The learner/tutor evidence view separates pending work, latest feedback and earlier attempts with Pakistan-time dates; factual repeated practice is described without a retention or mastery claim. Cohort reconciliation can now confirm original saved assignments after display-name or enrolment changes while continuing to block stale new writes. Details and release evidence are in `UNIPATHWAY_LEARNING_CONTINUITY_20261130.md`.

## Remaining academic work
The 30 November structured-diagnostics increment replaces the cohort desk's single free-text diagnostic with guided, per-learner capture of the task presented, learner response, support used, observed misconception and next teaching step. The exact structured evidence is reviewed before the existing task RPC and stored in the existing diagnostic text field; legacy notes remain readable and are not rewritten. This is formative tutor evidence only, not a formal grade, mastery claim or practical sign-off. See `UNIPATHWAY_STRUCTURED_COHORT_DIAGNOSTICS_20261130.md`.

Reviewed group objectives now feed tutor-authored reinforcement, guided and extension activities through an explicit cohort preparation and individual diagnostic review. Each selected learner receives a separate task using the existing plan and receipt contracts; see `UNIPATHWAY_COHORT_PRACTICE_PREPARATION.md`. The objective evidence desk links to the precise learner and priority practice task.

Permanent objective-to-activity relationships, reusable class-level diagnostic instrument templates, teacher-configured reassessment scheduling, reviewed retention evidence and complete learner-facing assessment-readiness journeys remain to be built. Do not infer syllabus mastery from activity completion. Reconcile course registry and tuition-report forward patches against the actual predecessor schema and verify real course offerings before publication.

No live database writes, provider activation, real enrolment, formal grade release or production deployment are part of this code release. Do not mark a phase complete solely because a page exists or a synthetic test passes.
