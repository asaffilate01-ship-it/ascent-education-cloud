# UniPathway teaching and operations review

24 December 2026 • Synthetic verification only

## What a reviewer can do

- Open a module from My courses or the teaching dashboard. Choose **View module record**. A director or programme leader can start from the active programme’s module list. Staff select an active learner reference. Inspect the dates and source IDs. A register mark and the times someone joined or left a class are independent observations. Investigate discrepancies using the existing attendance correction workflow.
- Review PDF and DOCX submissions in place. For exception handling retain the original file and reference. Results appear in the activity view only after release. The activity view reflects currently readable records, including the latest progress row. It cannot demonstrate an immutable history of every edit or prove a missing event. Multiple source reads do not form a single database transaction.
- In the smart teaching studio, test the camera and microphone with permission. Stop the preview before opening Teams. On the actual room hardware check the camera framing, document readability, microphone pickup from the last row, echo, stylus alignment, screen sharing, remote questions, accessible captions and recovery from connection loss. Run a consented synthetic class, check attendance and verify playback access and expiry before enabling recording.
- Open a personal notebook. Record a short personal memo and review its transcript before adding text. Local transcription needs an installed on-device recognition model and audio-track input. Local translation needs an installed language pair. Availability varies by browser. A listed language can lack a model. Use manual text if unavailable. Unsaved audio is temporary. Clip persistence requires the reviewed backend. A saved recording is private to the owner and book. Deleting the book also removes linked audio under the proposed migration.
- With the practice backend installed, edit a published lesson as the assigned lecturer to add a reviewed two-choice checkpoint at a position in seconds. Select **Start practice** as an enrolled learner. The first response sticks to that revision. Later lesson revisions need a new review. Do not treat practice as a grade or an exam.
- From employer partnerships, select a registered business, placement type and review step. From exams, select the provider and inspection step. Open a task, assign a reviewer and check the returned task in the same centre. Only reference restricted evidence. Do not place passports, ID numbers or KYC files in task text. A closed task has no effect on account, placement or licence approval.

## Release checklist by workstream

The numbering follows the 12 phases in `src/lib/centreLaunchPlan.ts`. This is a verification guide. The director register remains authoritative.

| Workstreams | Path exercised or available | Evidence still needed |
| --- | --- | --- |
| 01–03 Organisation | Centre settings, programme inventory, school journeys | Authorised centre assignments, tenant isolation and reconciliation of each operational offer |
| 04–06 Academic preparation | Programme modules, draft review and specification links | Reconcile IAB L3 accounting and Qualifi L4/L5 computing against exact identifiers, specifications, rights and delivery scope. Keep original titles until approved. |
| 07–08 Staff | Role dashboards, staff access, recruitment | Document checks, safeguarding, Jhelum memberships and independent sign-off |
| 09–11 Admissions | School enquiry, trials, guardian workflow | Consented intake rehearsal and guardian isolation on the target tenant |
| 12–13 Teaching | Tutor eligibility and capacity planning | Verified tutor availability and signed room and timetable allocation |
| 14–16 Learning | Module record, practice, assessment review and attendance correction | Authorised content, moderation, assessment audit trail and supervised attendance exceptions |
| 17–18 Finance | Existing invoice and fund review routes | Reconciliation, approved funds and independent finance review |
| 19–20 Digital learning | Local equipment test, Teams and lab readiness | Approved tenant, room and recording policies, lab credentials, limits and provider receipts |
| 21–23 Progression | Employer checks, seat review, placement and partner workflows | Secure KYC evidence, agreements, learner consent, supervision, partner verification and incident procedures |
| 24–25 Operations | Franchise evidence and communications routes | Premises inspection, centre documents, consent and provider delivery checks |
| 26–27 Experience | School navigation and role home tests with synthetic sessions | Physical devices, accessibility review and signed-in recovery from expired sessions |
| 28 Acceptance | Build, automated tests and release report | Real-role sign-off, monitoring and a rehearsed rollback before operational launch |

## Verification and recovery

Run `node scripts/test-learning-interactions.mjs` and `node scripts/test-attendance-scope.mjs` on disposable PGlite fixtures. Run the learning-workspaces and pdf-evidence-text Vitest files and the teaching-learning-flow, assessment-evidence, assessment-review-flow and learning-continuity Playwright suites using synthetic configuration. Confirm the attendance policy on the hosted project separately. A local fixture cannot attest to the deployed policies.

SQL under scripts/review is review material only. Use the project's tracked migration channel and confirm relation types, existing policies, grants, identity functions and a recovery point first. Verify a denied anonymous request and centre isolation without reading real learners. If optional practice or audio access fails, stop the rollout and preserve private records. Revoke RPC execution through the managed change process if containment is required. Avoid restoring overly broad attendance access.

## Benchmark decisions and boundaries

- [Moodle completion reporting](https://docs.moodle.org/500/en/Activity_completion_report), [Brightspace class progress](https://community.d2l.com/brightspace/kb/articles/33693-class-progress) and [Canvas requirements](https://community.instructure.com/en/en/kb/articles/660897) informed separate evidence for progress, completion and formal outcomes. Next priority is a moderated history of changes and mandatory requirements with appeals.
- [H5P](https://h5p.org/interactive-video) and [BigBlueButton](https://github.com/bigbluebutton/bigbluebutton) informed optional video checks and classroom handoff. Keep the Teams provider and [room certification checks](https://learn.microsoft.com/en-us/microsoftteams/rooms/certified-hardware) separate from local device detection. Test room control, transcription policy and recording retention on actual hardware.
- [perfect-freehand](https://github.com/steveruizok/perfect-freehand) and [Transformers.js](https://github.com/huggingface/transformers.js) are candidates for richer pen rendering and offline multilingual inference. Benchmark Pakistani English, Urdu and mixed-language accuracy on representative devices before shipping model downloads. Current pen pressure chooses a supported stroke width at contact.
- For future AI assistance, start with a human-reviewed quiz draft tied to an authorised lesson revision. Evaluate citation accuracy, hallucination, malicious uploaded text and cross-centre denial using synthetic material. [MCP reference implementations](https://github.com/modelcontextprotocol/servers) and [agent review guidance](https://developers.openai.com/api/docs/guides/agents/guardrails-approvals) suggest a small read-only tool surface. Recheck identity and module scope on every call. Exclude private notes, recordings, KYC, learner identities and grading. No automatic publication, allocation, funding or approval decisions.
