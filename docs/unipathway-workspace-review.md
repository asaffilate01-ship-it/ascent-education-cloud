# UniPathway workspace review · 26 December 2026

Based on main at 64363ff. This review covers source and isolated checks. Hosted records, deployment status and provider credentials were outside the test environment.

| Area | Connected in the application | Acceptance still needed |
| --- | --- | --- |
| Role dashboards | 21 role guides and guarded home shortcuts. Search uses the current role’s service catalogue. Up to four pinned services and the list or tile preference last for this tab and is scoped by user, centre and role. | Test each role with a real centre assignment and MFA. Verify revoked users, shared devices and centre changes. |
| Admissions | Blue Study with us action beside green Teach with us. Nested course pages preserve the selected school. | Check enquiry routing and staff follow-up at each of the 12 schools. |
| Course creator and LMS | DashboardLayout opens CampusDesk and ContentStudio. Directors and programme leaders can review private CreatorInbox packages against a module. The lecturer course builder is separate. Approved content still needs a controlled release. | Check each centre binding, course identity, source rights, revision and reviewer. Rehearse a reviewed draft through the learner view. Keep unverified imports private. |
| Academic delivery | The education-link worker stages content, receipts and outcomes. The academic desk requires a separate grant and MFA. | Verify the dedicated service origin, tenant, expiries, backups and withdrawal for each institution. No automatic enrolment or publication. |
| Timetable | [Omniqora review](omniqora-timetable.md) supports staged creation, moves, cancellation and stale request checks. Director schedule advisory checks proposed PKT slots against recorded eligibility, availability and conflicts. The optional change notice described below uses the existing outbox. | Verify availability, workload, room capacity, tutor qualifications and term dates. A human must approve assignments. The [two-way weekly timetable service](omniqora-timetable.md) has passed an isolated rehearsal. Review private commissioning before use. |
| Classroom | Classroom screen tests the display, connection, chosen camera and microphone. Live tech and language labs have separate subject checks. Teams and OBS use the classroom PC. | Pair the actual displays and touch inputs. Verify remote audio, sharing, consent, private capture, upload, restricted playback and deletion. Check the Teams organiser and recording policy. |
| AWS | Managed lab controls, lifecycle and centre-scoped operations projection exist. | Verify provider permissions, budget, provisioning, expiry, failed cleanup and billing against an approved sandbox. |
| Careers | Verified organisation drafts, consent-limited applicant reads and student placements have separate routes. | Verify employers, supervisors, safety evidence and placement terms before offering work. Test consent withdrawal with authorised synthetic accounts. |
| Quantminster | Local paper exercises with feedback and version-checked catalogue handoff. Separate sign-in. | Verify approved cohorts and return receipts. No broker or automatic account linkage. |
| Aviation | Filterable course information and a separate server adapter. The public labs shortcut opens fictional passenger service practice. | Commission the partner runtime and assignment mappings. Verify consent, withdrawal, signed events and two-centre isolation before enabling exchange. |
| Device coverage | Chromium synthetic student and Aviation journeys at 360, 390, 768, 1024 and 1440 CSS pixels. | Physical iOS and Android, installed PWA, native builds, pen calibration, screen readers, 200% zoom, dark mode and classroom panels remain open. |

## Optional timetable notices

Review scripts/activation/schedule-notifications.sql separately. It is outside automatic migrations and has no enablement rows. It depends on the scheduled lectures table, the outbox and local processor from 0049, and the gated delivery contracts from 0079. Check the hosted schema and recovery plan before any installation.

Both centre gates must allow notices. A committed lecture insert, edit or deletion creates a private change record and an outbox event in the same transaction. Repeated edits have separate change IDs. The remote envelope contains centre scope, timetable.changed and an opaque change ID. No student, teacher, room, meeting address or timetable content is sent. There is no remote read or write authority. The receiving side must support the event and deduplicate using the existing idempotency key. An accepted receipt only acknowledges delivery.

To pause future notices disable the schedule gate. Already queued notices remain eligible. To stop exports pause the delivery worker and disable the centre delivery gate, then reconcile outstanding leases and receipts. Preserve both journals. Check other centre event types before pausing shared delivery.

## Isolated checks

Run with Node 24 after npm ci. These use synthetic fixtures.

- node scripts/test-schedule-notifications.mjs
- node scripts/test-education-worker-contracts-db.mjs
- node scripts/test-omniqora-connector.mjs
- node scripts/test-creator-intake.mjs
- node --test services/education-link/*.test.mjs scripts/tests/obs-recording-intake.test.mjs
- node scripts/test-january-pack-review-db.mjs
- node scripts/test-classroom-devices-db.mjs
- node scripts/test-classroom-host-db.mjs
- node scripts/test-cloud-lab-operations-db.mjs
- node scripts/test-unipathway-employers-db.mjs

For e2e/workspace-layouts.spec.ts use the synthetic browser environment from production-ci.yml and a local Chromium installation. External requests are blocked by the test.
