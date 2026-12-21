# Edge Function frontend wiring inventory

Generated with npm run audit:wiring. Static TypeScript/JavaScript source evidence only. Literal SDK invocations and URL string references are inventoried; dynamic targets are listed for manual review without printing their expressions. Comments and application test/spec files are excluded.
Absence does not prove an endpoint is unused (aliases, dynamically assembled targets, webhooks, schedules, workers and external callers may be outside this scan). Presence does not prove a reachable UI, deployment, permissions, credentials or successful execution. Missing directory references may be legitimate external functions; investigate, do not delete or activate automatically.

Function directories: 58. With literal frontend references: 27. Without: 31.

Literal references without a matching local directory: 0. Unresolved dynamic or malformed targets: 2.

## Local directory inventory

| Function | Frontend source references |
|---|---|
| academic-integrity-agent | None found |
| ai-assessment-agent | src/pages/assessor/AssessorDashboard.tsx:26 (SDK invocation) |
| ai-course-builder | src/pages/ai/AICourseBuilder.tsx:34 (SDK invocation) |
| ai-grading-assistant | None found |
| ai-plagiarism-check | None found |
| ai-study-assistant | None found |
| ai-tutor | src/components/AIChatWidget.tsx:13 (URL string reference) |
| aws-lab-manager | src/pages/labs/ITLabsDashboard.tsx:83 (SDK invocation), src/pages/labs/ITLabsDashboard.tsx:97 (SDK invocation) |
| build-lesson-pack | None found |
| cctv-access | src/pages/security/SecurityWorkspace.tsx:55 (SDK invocation) |
| check-subscription | None found |
| contact-form | src/pages/tenant/apply/DestinationApply.tsx:140 (SDK invocation) |
| corporate-bulk-enrol | None found |
| create-checkout | src/pages/student/StudentFees.tsx:104 (SDK invocation) |
| create-education-payment | None found |
| customer-portal | None found |
| export-report | src/pages/finance/FinanceDashboard.tsx:136 (SDK invocation) |
| generate-certificate | None found |
| interactive-lab-coach | src/lib/labs/labApi.ts:28 (SDK invocation) |
| interactive-lab-transcribe | src/lib/labs/labApi.ts:39 (SDK invocation) |
| invite-staff | src/components/admin/AccountOperations.tsx:43 (SDK invocation), src/components/modals/AddStaffModal.tsx:47 (SDK invocation), src/pages/landlord/TenantOnboarding.tsx:102 (SDK invocation) |
| jaas-token | src/pages/classroom/LiveClassroom.tsx:223 (SDK invocation) |
| lab-provision | None found |
| lecture-reminders | None found |
| marking-consistency-agent | None found |
| microsoft-education-provision | None found |
| nadra-identity-connector | src/components/IdentityConnectionStatus.tsx:8 (SDK invocation) |
| notify-application | None found |
| omniqora-assessment-advisory | src/pages/assessor/IndependentMarkerQueue.tsx:253 (SDK invocation) |
| omniqora-cohort-intelligence | None found |
| omniqora-comms-assistant | src/pages/messaging/CommunicationsWorkspace.tsx:130 (SDK invocation) |
| omniqora-education-event | None found |
| omniqora-education-retrieve | None found |
| omniqora-executive-snapshot | None found |
| omniqora-factory-dispatch | src/components/progression/FactoryOperations.tsx:27 (SDK invocation) |
| omniqora-knowledge-index | None found |
| omniqora-student-intelligence | None found |
| predictive-analytics | src/pages/analytics/PredictiveAnalytics.tsx:27 (SDK invocation), src/pages/analytics/PredictiveAnalytics.tsx:43 (SDK invocation) |
| seed-dev-users | None found |
| send-email | None found |
| send-notification | None found |
| send-sms | None found |
| send-whatsapp | None found |
| teaching-scheduler-agent | src/components/admissions/TeachingSchedulingAdvisory.tsx:29 (SDK invocation) |
| unipathway-anonymous-welfare | src/pages/student/StudentWellbeing.tsx:102 (URL string reference) |
| unipathway-aws-lab-gateway | src/pages/labs/LMSVirtualLabs.tsx:133 (SDK invocation), src/pages/labs/LMSVirtualLabs.tsx:168 (SDK invocation), src/pages/labs/LabProviderAdmin.tsx:25 (SDK invocation) |
| unipathway-case-transport | None found |
| unipathway-ielts-transcript-coach | src/components/ielts/IELTSTranscriptCoach.tsx:44 (SDK invocation) |
| unipathway-mail-archive | None found |
| unipathway-public-enquiry | src/components/enquiry/InternationalEnquiryForm.tsx:74 (SDK invocation) |
| unipathway-public-message | src/components/enquiry/InternationalEnquiryForm.tsx:55 (SDK invocation) |
| unipathway-secure-contact | None found |
| unipathway-student-read-tools | src/pages/student/StudentStudyTools.tsx:34 (URL string reference) |
| unipathway-tutor-apply | src/pages/office/TutorInbox.tsx:209 (SDK invocation), src/pages/promo/TutorApply.tsx:136 (SDK invocation) |
| unipathway-whatsapp-private-ingress | None found |
| unipathway-zakstrader-education | src/pages/student/StudentTradingLab.tsx:24 (SDK invocation) |
| unipathway-zakstrader-scheme-review | src/components/finance/AcademySchemeReview.tsx:26 (SDK invocation) |
| webhook-stripe | None found |

## Literal targets without a matching directory

| Target | Source |
|---|---|
| None found | — |

## Dynamic or malformed targets requiring review

| Source |
|---|
| src/components/progression/IntelligenceCalculations.tsx:59 (Unresolved SDK target) |
| src/pages/tenant/TenantContactPage.tsx:80 (Unresolved SDK target) |
