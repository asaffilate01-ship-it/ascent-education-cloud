# Learner revision priorities — P5/P6/P7/P9

This release extends the existing verified learning-plan workspace and its student daily-agenda navigation. It introduces no new hosted database schema or external provider dependency.

- Students see new assigned practice, reinforcement, guided follow-up, pending tutor reviews/help requests and suggested retention checks across their authorised plans.
- Lecturers can open the practice and intervention queue, filter and search across their assigned learner-module records, and open the exact individual activity. The existing cohort desk remains the overview of enrolled learners and plan coverage.
- The suggested retention check is seven elapsed days after the latest independently reviewed attempt. This is an explicitly disclosed local planning default, not an evidence-optimised study prescription, examination deadline, booked class or automatic change to an individual plan.
- A pending attempt takes precedence over a reviewed import even when the latter has a later submission timestamp. Invalid or inconsistent review times do not generate retention suggestions or further student submission controls. Completion and formal assessment results remain separate from these formative outcomes.
- Priorities recalculate on refresh and while the workspace is open. Dates are displayed in Pakistan time. Search and pagination do not change full verified totals. The queue only consumes the existing role-scoped learning snapshot; it does not independently broaden learner access.
- Navigation focuses the exact verified task, asks before replacing a different plan's editor, and does not submit an activity or modify its outcome.
- The selected plan now offers an explicit **Open suggested activity** action. The activity separates current pending work, feedback on the newest submitted reviewed response, and a collapsed previous-work history. Repeated-practice facts require a later response submitted after earlier tutor feedback; they do not establish measured retention or mastery. See `UNIPATHWAY_LEARNING_CONTINUITY_20261130.md`.
- Regression coverage covers timing boundaries, pending-review precedence, learner-specific navigation and filtered/paginated queues. Production CI, native builds and design checks are required before merge.

Remaining work: permanent objective-to-activity links, reviewed curriculum mastery mapping, teacher-configured revision scheduling and actual reassessment evidence; live schema reconciliation, authenticated production verification, demo activation and external provider setup remain separate workstreams. No Lovable agent action, production database writes or paid provider activation is included.
