# UniPathway — evidence-backed deadline review (5 December 2026)

## Observed product and design constraints
StudentDashboard already links to the role-guarded source-backed tools, coursework, classes, released grades and a separate evidence-based agenda. The student read endpoint returns bounded authorised metadata and exact source references; it does not read attempts or decide submission eligibility. The existing global AI tutor remains withheld. The new deadline review deliberately works from the returned server snapshot, not the device clock.

## Competitor and GitHub research
- [Canvas student app](https://community.instructure.com/en/instructure/kb/articles/662784-what-is-the-canvas-app): course access, calendar, to-do, notifications and inbox support a task-oriented learning experience.
- [Moodle mobile capabilities](https://docs.moodle.org/501/en/Moodle_app_features) and [Moodle app source](https://github.com/moodlehq/moodleapp): native navigation, activity completion, accessible coursework and offline content. Apply task-led layout and responsive controls; do not replace existing Capacitor or cache protected evidence.
- [Khanmigo teacher tools](https://support.khanacademy.org/hc/en-us/articles/14799047733645-What-teacher-tools-are-available-on-Khanmigo): lesson/rubric/quiz drafting and class snapshots; adapt with teacher review and independent marking boundaries.
- [Official MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk): versioned server/client transports and authentication helpers. Evaluate compatibility against existing opt-in first-party read-only tools before expanding external interoperability.
- [LangGraph](https://github.com/langchain-ai/langgraph): resumable workflow execution and human oversight. Evaluate approval, retry, idempotency, tenant scope and audit receipt contracts before introducing agent orchestration or dependencies.

## Delivered
- Sort the validated coursework snapshot by attention priority and recorded due/cutoff dates.
- Explicitly flag ambiguous timezone or reversed date pairs for verification; do not infer eligibility.
- Filter all, dates needing attention, or upcoming coursework; combine with the existing local text search and reset filters without refetching.
- Maintain exact source associations and linked authoritative coursework workspace. No new personal storage, provider calls, writes, credentials or migrations.
- Use existing UniPathway DESIGN.md typography, tokens, keyboard-accessible controls and touch targets. Extend existing synthetic 360/390/768/1440px acceptance coverage.

## Next gates
Verify deployed student read tools, role and tenant isolation, session revocation and real devices before production acceptance. Reconcile outstanding dependency findings and conflicting PRs. Validate teacher-reviewed draft generation against source faithfulness, prompt injection, model/provider policy, purpose-specific access and usage caps. No public MCP activation, regulated grading automation or live data claims from a source build.
