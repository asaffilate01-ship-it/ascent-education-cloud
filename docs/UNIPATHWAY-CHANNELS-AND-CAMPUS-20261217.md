# UniPathway product review · 17 December 2026

## Decisions for Jhelum

Use one workstation for the three tutor TCLs. Replicate the student layout with market replay on the left, position and equity in the middle, journal on the right. These are synthetic exercises. Each person controls their own exercise. Sharing a tutor demonstration is separate from synchronising an entire cohort. Pilot one workstation and all three touch frames together before bulk purchase. Keep the six separate teaching rooms independent. For ten student workstations with three monitors each, plan for 30 student displays plus nine TCLs, 17 teaching and learner computers and a dedicated firewall. Hybrid adds a centre server unless an existing host is available. Keep the recorder on site.

## What the comparison changes

| Reference | Useful pattern | UniPathway decision and release test |
|---|---|---|
| [Maqsad diagnostics](https://maqsad.io/app/ecat/diagnostic-test) | A sample before commitment | Next, connect each confirmed intake page to one representative task and a transparent fee and timetable summary. Measure sample completion to enquiry without collecting marks for advertising. |
| [Preply tutor onboarding](https://preply.com/en/teach) | Help tutors understand the application before they start | This change removes inactive fields on the fallback journey. Next show application reference, missing evidence and human review status. Never promise work or hours. |
| [Moodle mobile](https://support.moodle.com/support/solutions/articles/80000985017-what-can-i-do-with-the-moodle-app-) | Continue studying offline | The PWA already has a saved-learning path. Prioritise a visible last-sync time, storage controls and recheck access after reconnect. Test shared Android phones and sign-out. |
| [BigBlueButton](https://github.com/bigbluebutton/bigbluebutton) | Classroom tools and accessible participation | Keep the projected view separate from teacher controls. Next add keyboard-operable polls with accessible aggregate totals and a reconnect path. |
| [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) and [Agents SDK](https://github.com/openai/openai-agents-python/blob/main/docs/guardrails.md) | Narrow tools and explicit input and output checks | Pilot only existing read tools against synthetic users first. Reject cross-centre data, injected instructions and missing identity. Require traceable human sign-off for any new write. |

## Evidence and scope

The repository contains Android and iOS Capacitor shells, the web/PWA, saved learning, role navigation, public enquiry routing, guarded labs, AI coaching and transcription functions. The student read-tools endpoint has a gated private MCP transport limited to programmes, deadlines and released material metadata. Verify actual client protocol compatibility and tenant settings before any pilot. App.tsx withholds the study tutor. Code presence does not establish provider keys, publishing or store distribution. The existing finance bridge checks a synthetic catalogue. No brokerage access is required. Named practice rooms use a separate campus permission. A recent page heartbeat cannot prove attendance.

The cloud selector prepares files. It does not purchase a VPS or move data. The kit stages selected service code and reports manual dependencies. New Wi-Fi admission depends on the hosted database even when FreeRADIUS is local. Test a database outage, expired grant, third device and timed guest disconnect. Prove that a learner cannot see another learner, staff laptop, projector or DVR on the same or different access points. CCTV live authorisation is separate from provider playback and export, which remain outstanding.

## Priorities across all 21 dashboard roles

These are acceptance tasks based on source review, not claims of authenticated live testing.

| Priority | Roles | Task and acceptance |
|---|---|---|
| P0 | Student, parent or guardian | Resume a released lesson from a phone, then switch learners and verify no history leaks. Limit parent views to independently linked records. |
| P0 | Lecturer, programme leader | Enter a class from the timetable and open the board or three views. Keep the tutor register off public screens. Test sign-out with open windows and denied pop-ups. |
| P0 | Superadmin, centre director, security officer | Distinguish a downloaded plan, configured host, verified health and stale reading. Test guard expiry, device isolation and another tenant. Directors must not inherit owner powers. |
| P0 | Admissions admin, agent, marketing officer | Keep the selected programme and delivery mode through contact and staff follow-up. Deduplicate enquiries and reconcile channel against confirmed enrolment. |
| P1 | HR officer, office admin, secretary | Show one next action for a received application, missing evidence or an expiring visitor pass. Delegate explicitly. |
| P1 | Assessor, IQA officer, awarding body EQA, exams officer | Separate marking, moderation, external evidence and release. Check withheld outcomes stay private. |
| P1 | Finance officer, welfare officer | Separate unpaid balance from failed lookup. Keep welfare notes out of general alerts, shared devices and AI prompts. |
| P1 | University partner, employer partner | Preserve the selected referral or vacancy through review and return. Test organisation boundaries and expired invitations. |

## Platform tests before release

- Website and desktop. Check incoming links, learner and tutor forms, keyboard navigation, back navigation and confirmed receipts. Never treat an email link click as a submitted form.
- Native iOS and Android. Use signed builds. Test deep links from WhatsApp, permissions denied, background and resume, safe areas, back gesture and account switching. Use single-page practice where extra windows are unsupported.
- PWA. Test install, service-worker upgrade, offline launch and a reconnect with a withdrawn enrolment. Never cache sensitive camera media.
- Tablet and classroom. Test portrait, landscape, on-screen keyboard, 200% zoom, dark mode, three USB inputs, private recording and recovery after an unplugged display.
- AI. Begin with a mock deadline summary linked to the original evidence. For language exercises offer draft feedback after explicit microphone consent. For tutors draft lesson variants and questions for review. Evaluate English and Urdu, false references, prompt injection, quota exhaustion and outage fallback. Exclude camera feeds, passwords, private learner records and autonomous admissions, grades, trading or recruitment decisions.

## Student and teacher acquisition

| Audience | Destination | Example copy | Measure |
|---|---|---|---|
| Jhelum learners and parents | https://unipathway.pk/jhelum/tuition?channel=google | Classes 9–12 in Jhelum. Ask about your board, subjects, fees and available times. | Qualified enquiries and attended visits |
| Online learners | https://unipathway.pk/online/ielts?channel=google | Preparing for IELTS from home? Ask about tutor-led speaking practice and writing feedback. | Confirmed enquiries and enrolments |
| Technical learners | https://unipathway.pk/jhelum/technology?channel=facebook | Explore coding and AI in Jhelum. Ask which practical courses are open. | Enquiries by available course |
| Tutors and lecturers | https://unipathway.pk/teach-with-us?channel=google | Teach online across Pakistan or in Jhelum. Tell us your subject, experience and available hours. | Qualified expressions of interest and interviews |

1. Verify the domain property in [Google Search Console](https://search.google.com/search-console). Submit https://unipathway.pk/sitemap.xml once the deployed response is confirmed. Inspect the canonical and rendered HTML for each destination. The homepage text fetch returned only the loading screen. This does not establish the Google index status. The build now includes usable initial HTML for selected routes. Verify production serves each route's own HTML rather than rewriting all requests to the homepage.
2. Keep local search and nationwide campaigns separate. Maintain a verified Google Business Profile with accurate hours, pin and genuine centre images. Offer an open-day visit only for confirmed dates. Exclude employment terms from student ads and student fee terms from tutor ads.
3. Use separate English and Urdu creative on Google, Facebook and WhatsApp. Compare an approved sample lesson against a fee enquiry. Treat the channel tag as self-reported. Do not put personal data in links. The current tutor fallback passes the channel to editable contact text. Email and WhatsApp handoffs are not confirmed delivery. Obtain permission for follow-up.
4. Track landing visits, receipt-confirmed enquiries, qualified leads, attendance and paid enrolments separately. For teachers use qualified applicants, interviews, verified hires. Compare cost per verified outcome by channel each week. No spend, messages or analytics tags were activated.
5. Publish [Google JobPosting data](https://developers.google.com/search/docs/appearance/structured-data/job-posting) only for individual genuine open positions with accurate terms, deadlines and an application path. The general interest page is unsuitable. Never imply unconfirmed accreditation, guaranteed jobs or financial returns.
