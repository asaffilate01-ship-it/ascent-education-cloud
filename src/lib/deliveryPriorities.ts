import { launchRows } from "@/lib/centreLaunchPlan";
import { teachingSchools } from "@/lib/schoolRoutes";
import { readinessCheckCurrent, type ReadinessCheck } from "@/lib/readiness";
import type { StaffTask } from "@/lib/staffTasks";

type Line = [string, string, string, number, string];
export const priorities: Line[] = [
  [
    "School catalogue",
    "Director",
    "programmes",
    2,
    "Match the programme inventory with each school and flag incorrect links.",
  ],
  [
    "Course versions",
    "Programme leader",
    "syllabuses",
    4,
    "Check module order, scope, prior editions and ownership before mapping content.",
  ],
  [
    "Course creator",
    "Content lead",
    "course-content",
    5,
    "Preview incoming classes and slides. Check reuse rights and record the private draft references.",
  ],
  [
    "Learner journey",
    "Admissions",
    "students",
    14,
    "Follow a test learner from induction through module completion and withdrawal.",
  ],
  [
    "Tutor workspace",
    "Academic lead",
    "allocations",
    12,
    "Review qualifications and workload before confirming any teaching assignment.",
  ],
  [
    "Attendance",
    "Student services",
    "attendance-corrections",
    16,
    "Compare register marks with class participation and investigate discrepancies.",
  ],
  [
    "Assessments",
    "Exams officer",
    "assessment-management",
    15,
    "Review criteria, extension requests, resubmissions and appeals.",
  ],
  [
    "Evidence history",
    "Quality lead",
    "reports",
    15,
    "Trace an outcome to its brief, evidence, mark revision and reviewer.",
  ],
  [
    "Recruitment",
    "Recruitment lead",
    "/office/recruitment",
    8,
    "Review references, credentials, safeguarding checks and outstanding documents.",
  ],
  [
    "Jhelum readiness",
    "Centre director",
    "staff-access",
    7,
    "Verify centre membership, proposed rooms and schedules in the correct centre.",
  ],
  [
    "Permissions",
    "Access administrator",
    "settings",
    1,
    "Check staff sign-in, centre isolation and denied access after revocation.",
  ],
  [
    "Production acceptance",
    "Release lead",
    "reports",
    28,
    "Review failed tests, restore evidence and outstanding sign-offs.",
  ],
  [
    "Online classrooms",
    "Teaching lead",
    "microsoft-education",
    19,
    "Rehearse joining, consent, absence reconciliation and recording expiry.",
  ],
  [
    "Room equipment",
    "Classroom lead",
    "classroom-devices",
    13,
    "Verify camera, microphone, board, stylus and room capacity.",
  ],
  [
    "Interactive lessons",
    "Course author",
    "class-release",
    14,
    "Test playback, question cues, retained answers and lesson revision changes.",
  ],
  [
    "Personal notebooks",
    "Teaching lead",
    "tuition-progress",
    27,
    "Rehearse private writing, stylus recovery, page editing and account changes.",
  ],
  [
    "Voice and language",
    "Accessibility lead",
    "course-content",
    20,
    "Test local transcription and translation with consent. Check the typed fallback.",
  ],
  [
    "Learning support",
    "Student services",
    "students",
    14,
    "Review absence patterns, incomplete work and agreed support actions.",
  ],
  [
    "Employer checks",
    "Partnerships lead",
    "employers",
    21,
    "Verify business, authorised contacts and restricted evidence references.",
  ],
  [
    "Supervised placements",
    "Placement lead",
    "placements",
    21,
    "Check consent, supervision, attendance, logbooks and signed completion.",
  ],
  [
    "Examination centres",
    "Exams officer",
    "exam-plans",
    15,
    "Match awarding-body permission to venue, invigilation and exam arrangements.",
  ],
  [
    "Independent assurance",
    "Quality lead",
    "quality",
    15,
    "Check assessor independence, sampling, moderation and external review evidence.",
  ],
  [
    "Teaching assistant",
    "Curriculum lead",
    "knowledge",
    25,
    "Check authorised source material, citations and tutor sign-off for generated drafts.",
  ],
  [
    "Study assistant",
    "Learning lead",
    "education-intelligence",
    25,
    "Review course scope, escalation, privacy and unsupported answers.",
  ],
  [
    "Specialist labs",
    "Lab lead",
    "cloud-lab-operations",
    20,
    "Validate entitlement, session limits and shutdown with simulated providers.",
  ],
  [
    "Corporate training",
    "Employer lead",
    "employers",
    22,
    "Reconcile seat capacity, agreement reviews and release receipts.",
  ],
  [
    "Partner connections",
    "Integration lead",
    "global-partners",
    23,
    "Check signed agreements, institution scope, delivery receipts and revocations.",
  ],
  [
    "Devices and recovery",
    "Quality lead",
    "/workspace",
    27,
    "Rehearse keyboard, phone, tablet, desktop and recovery from offline changes.",
  ],
];
export type Activity = Pick<
  StaffTask,
  "id" | "tenant_id" | "title" | "status" | "due_on"
>;
export function deliveryRows(
  slug: string | null,
  checks: ReadinessCheck[],
  now: number,
  tasks?: Activity[],
) {
  const school = teachingSchools.find((s) => s.slug === slug);
  if (slug && !school) throw Error("Unknown school");
  const plan = launchRows(slug);
  return priorities.map(([title, owner, path, source, detail], i) => {
    const link = plan[source - 1],
      code = String(i + 1).padStart(2, "0"),
      priority = i < 12 ? "P0" : i < 22 ? "P1" : "P2";
    const route = path.startsWith("/")
      ? path
      : "/director/" +
        path +
        (school && path === "programmes" ? "?school=" + school.slug : "");
    const draft = {
      title:
        "Delivery " +
        code +
        " · " +
        (school?.title || "Centre-wide") +
        " · " +
        title,
      detail:
        owner +
        " · " +
        detail +
        " Record only restricted evidence references. No personal data.",
    };
    const evidence = link.keys.split(" ").map((key) => {
      const hits = checks.filter((c) => c.check_key === key);
      return {
        key,
        current: hits.length === 1 && readinessCheckCurrent(hits[0], now),
      };
    });
    const open = tasks?.filter(
      (x) =>
        x.title === draft.title && !["cancelled", "done"].includes(x.status),
    );
    return {
      title,
      owner,
      detail,
      code,
      priority,
      route,
      draft,
      evidence,
      missing: evidence.filter((x) => !x.current).length,
      open,
    };
  });
}
