# UniPathway: December launch competitor and wiring review
Date: 2026-12-04. Scope: repository source inspection and competitor public product pages; not a live deployment, penetration test or complete visual audit.

## External benchmarks
- [Maqsad](https://maqsad.io/): live teaching, practice MCQs, mock tests, doubt-solving and demos.
- [Nearpeer](https://next.nearpeer.org/online-course): videos, quizzes, live lessons, assignments and notes.
- [GradeUp](https://www.gradeupinternational.com/): live individual and small-group classes, first-class trial.
- [SKANS](https://skansecampus.com/live-sessions/): paper-specific live timetables, recordings, assessments and tutor support.
- [British Council IELTS preparation](https://learnenglish.britishcouncil.org/ielts-preparation): diagnostic mock, skill-based practice, expert webinars and progress feedback.
- [Moodle app](https://docs.moodle.org/501/en/Moodle_app): offline course content, messaging, notifications, submissions and progress.

## Wiring evidence and gaps
| Area | Source evidence | Limit / next action |
| --- | --- | --- |
| Acquisition | /online, /jhelum, /fees, /free-trial, /jhelum/open-day; campaign helpers, existing admissions contact | This PR adds discoverable menu shortcuts and public mobile-route classification. Paid attribution and live submission verification remain separate. |
| Introductory requests | introductoryLearning.ts, introductoryTriage.ts, AdmissionsCRM.tsx | Request preferences, not appointments. Complete preferred-date handoff (PR #389); then verify named staff availability and booking conflict controls. |
| Internal follow-up | StaffTaskBoard.tsx, AdmissionsReviewDesk.tsx, admissionsFollowUp.ts | Existing versioned task workflow; no automatic messages or booking. Confirm real staff permissions and persistence. |
| STEM practice | STEMCoachLearningAccess.tsx calls get_my_stemcoach_centre_link and checks configured app URL; FormativePracticeStudio and CohortPracticeDesk source exists | Centre link and real learner entitlement require verification. Prioritise approved question banks, tutoring workflow, and progress evidence. |
| Offline learning | OfflineReader.tsx uses restoreOfflineReader; offline lesson/material/sync helpers exist | Verify authorized download, 24-hour expiry, sync conflict/revocation, and account switching on real devices. |
| Notifications | NativeNotifications.tsx uses nativePushConfigured and device registration | Provider delivery not established by source or build. Test consent, delivery, deep links and account isolation. |
| IELTS | Listening, Reading, Speaking practice, mock rehearsal and readiness panel components exist | Verify all four skills, marked writing, tutor feedback, accessible audio, and real course entitlements before promoting live availability. |
| Classroom | LecturerScheduleAvailability reads declared onboarding answers; RoomCapacityPlanning is local planning only | Declared availability is advisory; room calculations are not occupancy enforcement. Need approved room register and learner-level allocation/conflict checks. |
| Security | PR #387 audit: production 10 findings after non-forced candidate (0 critical, 3 high, 7 moderate) | Router, Vite and Zod require compatibility remediation; no security exception or production exposure conclusion. |

## Responsive acceptance
- Maintain five public bottom tabs; highlight Courses on nested acquisition routes and Abroad on consultation.
- Use 44px or larger interactive controls and visible keyboard focus.
- Direct enrolment shortcuts in the desktop course disclosure and mobile/tablet menu.
- Regression tests verify route classification and links; Chromium test exercises 390, 768, 1440px. Build and browser status must be confirmed before merging.
- Next: 320px device check, screen-reader review, genuine iOS/Android provider acceptance, large-text and low-bandwidth tests.

## Next phases
P0 security and outstanding CI; P1 appointment confirmation and private calendar; P2 tutor, room and cohort availability; P3 learner practice and tutor response; P4 IELTS/ACCA paper-level assessment and progress; P5 parent/guardian consent and summaries; P6 provider activation, offline/mobile acceptance; P7 consent-aware attribution and paid enrolment reconciliation.
