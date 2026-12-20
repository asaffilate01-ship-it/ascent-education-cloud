import type { UserRole } from "@/types/platform";
export const campusPaths: Record<UserRole, [string, string][]> = {
  admissions_admin: [
    ["Applications", "/admissions/applications"],
    ["Trial requests", "/admissions/trial-requests"],
    ["Documents", "/admissions/documents"],
    ["Offers", "/admissions/offers"],
  ],
  office_admin: [
    ["Compliance preparation", "/office/compliance-preparation"],
    ["Case files", "/case-files"],
    ["Calendar", "/calendar"],
  ],
  secretary: [
    ["Calendar", "/calendar"],
    ["Cases and tasks", "/case-files"],
    ["Compliance preparation", "/office/compliance-preparation"],
  ],
  hr_officer: [
    ["Tutor applications", "/office/recruitment"],
    ["Recruitment evidence", "/office/recruitment-evidence"],
    ["Case files", "/case-files"],
  ],
  programme_leader: [
    ["Modules", "/programme/modules"],
    ["Timetable", "/programme/schedule"],
    ["Course content", "/programme/course-content"],
    ["Assessments", "/programme/assessments"],
    ["Moderation", "/programme/moderation"],
  ],
  awarding_body_eqa: [
    ["Review workspace", "/workspace"],
    ["Calendar", "/calendar"],
    ["Account settings", "/settings"],
  ],
  welfare_officer: [
    ["Support requests", "/welfare/support"],
    ["Case files", "/case-files"],
    ["Calendar", "/calendar"],
  ],
  security_officer: [
    ["Visitors", "/security/visitors"],
    ["Centre security", "/security/centre"],
    ["Equipment", "/security/facilities"],
    ["Muster", "/security/muster"],
  ],
  exams_officer: [
    ["Exam sessions", "/exams/session-plans"],
    ["Candidate seating", "/exams/candidate-seating"],
    ["Results", "/exams/results"],
  ],
  finance_officer: [
    ["Payments", "/finance/payments"],
    ["Invoices", "/finance/invoices"],
    ["Funding", "/finance/funding"],
    ["Reports", "/finance/reports"],
  ],
  marketing_officer: [
    ["Leads", "/marketing/leads"],
    ["Campaigns", "/marketing/campaigns"],
    ["Email campaigns", "/marketing/email-campaigns"],
    ["Analytics", "/marketing/analytics"],
  ],
  agent: [
    ["Applications", "/agent/applications"],
    ["Referrals", "/agent/referrals"],
    ["Resources", "/agent/resources"],
    ["Statement", "/agent/statement"],
  ],
  university_partner: [
    ["Referrals", "/partner/referrals"],
    ["Applications", "/partner/applications"],
    ["Offers", "/partner/offers"],
  ],
  employer_partner: [
    ["Jobs", "/employer/jobs"],
    ["Candidates", "/employer/candidates"],
    ["Internships", "/employer/internships"],
  ],
  student: [
    ["Learning plan & tasks", "/student/learning-plan"],
    ["Join class", "/student/classroom"],
    ["Recordings", "/student/lesson-archive"],
    ["Materials", "/student/materials"],
    ["Technology", "/labs/tech"],
    ["Languages", "/labs/language"],
    ["Trading practice", "/student/trading-lab"],
    ["Coursework", "/student/assignments"],
    ["Results", "/student/grades"],
    ["Appeals", "/student/appeals"],
  ],
  lecturer: [
    ["Review notebooks", "/lecturer/learning-plans"],
    ["Prepare screen", "/classroom-screen"],
    ["Schedule", "/lecturer/class-scheduler"],
    ["Teach", "/lecturer/classroom"],
    ["Whiteboards", "/lecturer/whiteboards"],
    ["Run a lab", "/labs/teach"],
    ["Release lessons", "/lecturer/class-release"],
    ["Marking", "/lecturer/marking"],
  ],
  parent_guardian: [
    ["Shared progress", "/parent/learning"],
    ["Attendance", "/parent/attendance"],
    ["Schedule", "/parent/schedule"],
  ],
  centre_director: [
    ["Staff access", "/director/staff-access"],
    ["Register devices", "/director/classroom-devices"],
    ["Facilities", "/security/facilities"],
    ["Microsoft setup", "/director/microsoft-education"],
    ["Cloud labs", "/director/cloud-lab-operations"],
    ["Tuition", "/director/tuition-progress"],
    ["Readiness", "/director/readiness"],
  ],
  superadmin: [
    ["Staff access", "/landlord/staff-access"],
    ["Audit log", "/landlord/audit"],
    ["Centres", "/landlord/centres"],
    ["Centre security", "/security/centre"],
    ["Facilities", "/security/facilities"],
    ["Teaching display", "/classroom-screen"],
    ["Tuition catalogue", "/director/tuition-academy"],
  ],
  iqa_officer: [
    ["Review assessments", "/qa/assessment-approval"],
    ["Compliance", "/compliance"],
  ],
  assessor: [["Assessment queue", "/assessor/queue"]],
};

export function campusLinks(role: string) {
  return Object.prototype.hasOwnProperty.call(campusPaths, role)
    ? campusPaths[role as UserRole]
    : [];
}
