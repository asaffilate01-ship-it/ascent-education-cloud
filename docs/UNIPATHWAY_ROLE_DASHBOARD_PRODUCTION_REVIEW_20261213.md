# Production dashboard and functional review — 13 December 2026

## Evidence and limits
- Baseline merged main: 5badfe88abe05de10eb6409f82b333c3404bbd16 (PR #500).
- Exact tested #500 head c6678f1d84f9889f894568c5264ae81f4dea29a1: Production CI [49091176325](https://github.com/asaffilate01-ship-it/ascent-education-cloud/actions/runs/49091176325) passed all nine jobs including connected academic journeys, independent marking, browser responsiveness, synthetic finance, 21 actual role homes, and disposable database tests. Native builds and other six applicable workflows passed. This is not real-account, device/store, provider or production installation acceptance.
- Source inventory [49091176339](https://github.com/asaffilate01-ship-it/ascent-education-cloud/actions/runs/49091176339), artifact 16667490528: 249 page files, 376 literal routes, 55 Edge function directories, zero unmatched literal references and two unresolved dynamic targets. 10 candidate buttons reviewed below. The checked-in older inventory is not current; use the generated exact-revision artifact.
- Inspected all 19 distinct role-home page sources covering 21 roles (office/HR/secretary share /office). This is a home-source/route review, not every subpage or real-account action. Synthetic 360/390/768/1440 px shell coverage existed; this PR expands labelled touch targets, header controls, initial modal focus, containment and cleanup for every role, plus mobile return-to-home on a non-home page.

## Role-by-role release tasks
| Role | Current source-supported home/workflow | Remaining launch evidence or functional gap |
|---|---|---|
| Platform owner | Centre/invoice/application aggregates; readiness and management links | Reconcile stored centre/student and revenue counters against authorised records; actual monitoring and tenant onboarding |
| Centre director | Programmes, applications, active enrolments, invoices, attendance | Real centre pilot, staffing, course approvals, timetable, financial reconciliation |
| Admissions admin | Assigned application pipeline, review, handover, private WhatsApp controls | Verify public ingress, consent, KYC, payment/funding and account activation |
| Office admin | Shared office dashboard; scoped capability RPC | Office access and invitation service installation, personal permission tests |
| HR officer | Same shared dashboard; recruitment and scoped leave service | Staff permissions, recruitment evidence, contracts and payroll reviews |
| Secretary | Same shared dashboard; separately assigned tasks and schedules | Task/schedule availability and denied capability checks |
| Lecturer | Assigned modules, teaching agenda, Microsoft readiness, timesheets | Assign real modules; lesson/material preparation; actual classes and recordings |
| Assessor | Allocated coursework, independent marks, feedback drafts/history | Real scoped submissions, safe private downloads, independent review |
| Programme leader | Programme/module and active enrolment inventory, teaching allocation | Exact January programme setup, syllabus and lecturer review, module coverage |
| IQA officer | Assessment allocations and approval queues | Independent sampling, moderation, appeals and released results |
| External EQA | Explicit restricted evidence workspace, no private data queries | Build/verify awarding-body institution and qualification-specific evidence grants; keep restricted until acceptance |
| Welfare officer | Scoped health/support records | Minimum-access safeguarding, privacy, escalation, retention and test journeys |
| Security officer | Camera inventory and centre operations | Authorised hardware/provider, visitor and emergency muster verification |
| Exams officer | Recorded exam calendar; planning and candidate links | Actual candidate entry, official results and persistent incident workflows not connected on legacy exam subpages; verify gated newer operations |
| Finance officer | Invoices, expense/reconciliation and teaching remuneration workspaces | Real merchant/sponsor/refund evidence, accounting and payroll settlement |
| Marketing officer | Application-based lead insights and acquisition links | Approved contact permissions, consent, message/campaign delivery |
| Agent | Assigned applications and referral links | Agent and sub-agent acceptance, approved commission basis, reconciliation |
| Student | Active enrolments, modules, lessons, released results, labs | Actual course content, class invitations, private resources and authorised assessment progress |
| Parent/guardian | Linked results RPC and shared learning | Verify child-specific consent and isolation with real authorised accounts |
| University partner | Restricted institutional-access screen, no private queries | Build/verify institution membership, consented referrals, offers and commission evidence; keep restricted |
| Employer partner | Scoped memberships, opportunities, applications | Actual consent/withdrawal, verified partners and vacancy activation |

## Ten static candidate controls
Six valid parent dialog triggers: AcademicCalendar Add Event, LeaveManagement Request leave, LessonPlanBuilder New Plan, StudentCareer CV Builder, TransportTracking Add centre route and Register vehicle. They use DialogTrigger asChild and controlled form handlers; keep their behavior.
Four inert controls in three legacy files not imported as literal App routes: VirtualClassroom raise hand/end (also mock participants and misleading media states), StudentLabWorkspace instructor help (unscoped legacy read), LecturerMarking download (direct-grade prototype). Retire those prototypes into non-data guarded handoff screens to existing student/lecturer classroom, student lab/support and lecturer assessment/independent assessor routes. No provider activation, media requests, grading changes, new permissions or fake records.
Actual routes remain LiveClassroom, LabLearningHub/TechLabAccessGate and LecturerAssessmentBriefs/IndependentMarkerQueue.

## Release conditions
- Exact head production/native CI and combined-main run must pass. Verify actual published revision, real-device iOS/Android/PWA, accessibility (including text scaling and keyboard), permitted workflows and two-centre negative RLS/storage tests.
- Hosted academic and provider gates remain a distinct workstream. Never turn an empty, unavailable, prototype, restricted or synthetic state into fabricated metrics or production approval.
- Complete protected partner/EQA, exam incidents/entry/results, consent, and provider capabilities using reviewed backend authorization rather than enabling legacy placeholders.
- No Lovable build credits, hosted mutations, payment, publication or provider activity.
