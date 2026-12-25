import { programmeSchool, teachingSchools } from './schoolRoutes';
import { readinessCheckCurrent, type ReadinessCheck } from './readiness';

const centreKeys = [
  'mailboxes',
  'archived',
  'enquiries',
  'receipts',
  'applicants',
  'credentials',
  'schools',
  'catalogue',
  'accreditation',
  'creators',
  'roles',
  'checks',
  'pending',
  'accounts',
  'templates',
  'imports',
  'marks',
  'moderation',
  'guardian',
  'reports',
  'audio_api',
  'employers',
  'opportunities',
  'offers',
  'seats',
  'fund',
  'franchise',
  'lab_health',
] as const;
const courseKeys = [
  'modules',
  'active',
  'published',
  'staffed',
  'specs',
  'rights',
  'briefs',
  'registers',
  'timetabled',
  'drafts',
  'copies',
  'proposals',
  'exams',
  'curriculum',
  'placements',
] as const;
type Centre = Record<(typeof centreKeys)[number], number>;
type Course = Record<(typeof courseKeys)[number], number>;
export type Evidence = {
  tenant: string;
  site: 'jhelum' | 'unipathway';
  totals: Centre;
  programmes: (Course & { code: string })[];
};
function counts<K extends string>(
  keys: readonly K[],
  input: unknown,
): Record<K, number> {
  const raw = input as Record<K, number>;
  if (!raw || keys.some((k) => !Number.isSafeInteger(raw[k]) || raw[k] < 0))
    throw Error('Incomplete counts');
  return Object.fromEntries(keys.map((k) => [k, raw[k]])) as Record<K, number>;
}
export function readEvidence(data: unknown, tenant: string): Evidence {
  const r = data as Evidence;
  if (
    !tenant ||
    r?.tenant !== tenant ||
    !['jhelum', 'unipathway'].includes(r.site) ||
    !Array.isArray(r.programmes)
  )
    throw Error('Scope mismatch');
  const totals = counts(centreKeys, r.totals);
  if (
    totals.receipts > totals.enquiries ||
    totals.pending > totals.checks ||
    totals.audio_api > 1
  )
    throw Error('Inconsistent totals');
  const programmes = r.programmes.map((p) => {
    const row = counts(courseKeys, p);
    if (
      typeof p.code !== 'string' ||
      row.published > row.active ||
      [
        row.active,
        row.staffed,
        row.rights,
        row.specs,
        row.briefs,
        row.registers,
        row.timetabled,
        row.drafts,
      ].some((n) => n > row.modules)
    )
      throw Error('Inconsistent module counts');
    return { ...row, code: p.code };
  });
  return { tenant, site: r.site, totals, programmes };
}
export function coverage(e: Evidence, slug: string | null) {
  const rows = e.programmes.filter(
    (p) => !slug || programmeSchool(p.code)?.slug === slug,
  );
  const total = Object.fromEntries(
    courseKeys.map((k) => [k, rows.reduce((sum, p) => sum + p[k], 0)]),
  ) as Course;
  return {
    ...total,
    programmes: rows.length,
    unmapped: e.programmes.filter((p) => !programmeSchool(p.code)).length,
  };
}
type Metric = keyof Centre | keyof Course;
type Area = {
  title: string;
  next: string;
  checks: string;
  links: [string, string][];
  signals: [Metric, string][];
  followUp?: (t: Centre, c: ReturnType<typeof coverage>) => string[];
};
export const areas: Area[] = [
  {
    title: 'Admissions mailbox',
    followUp: (t) => [
      !t.mailboxes && 'No enabled admissions mailbox',
      t.enquiries > t.receipts && `${t.enquiries - t.receipts} enquiries missing one or both email references`,
    ].filter((line): line is string => typeof line === 'string'),
    next: 'Check archive routing and access. Compare the two provider receipts with the enquiry reference. Confirm inbox delivery separately.',
    checks: 'institutional_email_e2e',
    links: [
      ['Study enquiries', '/director/admissions?source=study'],
      ['Mail workspace', '/communications'],
    ],
    signals: [
      ['mailboxes', 'Enabled admissions mailboxes'],
      ['archived', 'Archived messages'],
      ['enquiries', 'Study enquiries'],
      ['receipts', 'Both emails accepted'],
    ],
  },
  {
    title: 'Tutor verification',
    followUp: (t) => [
      t.applicants && `${t.applicants} new applications to review`,
      !t.credentials && 'No current reviewed staff credentials',
    ].filter((line): line is string => typeof line === 'string'),
    next: 'Review applications, credentials, safeguarding and expiry. Record the evidence before offering access.',
    checks: 'safeguarding_policies_approved marker_iqa_capacity',
    links: [
      ['Recruitment', '/office/recruitment'],
      ['Credential review', '/office/recruitment-evidence'],
    ],
    signals: [
      ['applicants', 'New tutor applications'],
      ['credentials', 'In-date reviewed credentials'],
    ],
  },
  {
    title: 'Qualifications and rights',
    followUp: (_t, c) => [
      c.modules > c.specs && `${c.modules - c.specs} modules without a reviewed specification`,
      c.modules > c.rights && `${c.modules - c.rights} modules without a current rights review`,
    ].filter((line): line is string => typeof line === 'string'),
    next: 'Compare the official title, version and unit map with the course. Check permission and reuse terms separately.',
    checks: 'awarding_body_claims_verified centre_and_qualification_approvals',
    links: [
      ['Specifications', '/director/specifications'],
      ['Curriculum review', '/director/beauty-accreditation'],
    ],
    signals: [
      ['curriculum', 'Programme reviews'],
      ['specs', 'Modules with a reviewed specification'],
      ['rights', 'Modules with an unexpired rights review'],
      ['accreditation', 'Accreditation cases'],
    ],
  },
  {
    title: 'Omniqora handover',
    followUp: (t, c) => [
      !t.creators && 'No enabled creator grants',
      !c.modules && 'No destination modules',
    ].filter((line): line is string => typeof line === 'string'),
    next: 'Choose the destination module, verify the edition and preview each class. Keep copies private until independent review.',
    checks: 'course_materials_approved',
    links: [['Course creator', '/director/course-content']],
    signals: [
      ['creators', 'Creator grants'],
      ['copies', 'Linked private class copies'],
      ['drafts', 'Modules with studio records'],
    ],
  },
  {
    title: 'Lessons and assessment',
    followUp: (_t, c) => [
      !c.active && 'No active modules',
      c.active > c.published && `${c.active - c.published} active modules without published lessons`,
      c.modules > c.briefs && `${c.modules - c.briefs} modules without an assessment brief`,
    ].filter((line): line is string => typeof line === 'string'),
    next: 'Check slides, video, lesson checkpoints, the marking rubric and learner access in each active module.',
    checks: 'launch_course_packs_approved course_materials_approved',
    links: [
      ['Module library', '/director/course-content'],
      ['Assessments', '/director/assessment-management'],
    ],
    signals: [
      ['active', 'Active modules'],
      ['published', 'Active modules with published lessons'],
      ['briefs', 'Modules with assessment briefs'],
    ],
  },
  {
    title: 'Staff and timetable',
    followUp: (t, c) => [
      !t.roles && 'No teaching or administrative roles recorded',
      c.modules > c.staffed && `${c.modules - c.staffed} modules without a lecturer`,
      c.modules > c.timetabled && `${c.modules - c.timetabled} modules without an active timetable`,
    ].filter((line): line is string => typeof line === 'string'),
    next: 'Open the correct centre. Check staff membership, availability and clashes before approving rooms or teachers.',
    checks: 'critical_e2e_personas live_class_300_workflow',
    links: [
      ['Teaching review', '/director/programmes'],
      ['Staff access', '/director/staff-access'],
      ['Timetable', '/director/schedule'],
    ],
    signals: [
      ['roles', 'Staff role assignments'],
      ['proposals', 'Proposed sessions'],
      ['staffed', 'Modules with a lecturer'],
      ['timetabled', 'Modules with an active timetable'],
    ],
  },
  {
    title: 'Production acceptance',
    followUp: (t, c) => [
      !t.checks && 'No acceptance checks registered',
      t.pending && `${t.pending} acceptance checks pending`,
      !t.catalogue && 'No active linked courses',
      c.unmapped && `${c.unmapped} unmatched programme codes at this centre`,
    ].filter((line): line is string => typeof line === 'string'),
    next: 'Reconcile the public directory with operational schools and courses. Verify every required check, including recovery and role isolation.',
    checks:
      'tenant_role_isolation rls_cross_tenant_negative_tests backup_restore_drill ci_main_green',
    links: [
      ['Programme register', '/director/programmes'],
      ['Reports', '/director/reports'],
    ],
    signals: [
      ['schools', 'Active school records'],
      ['catalogue', 'Active linked courses'],
      ['pending', 'Checks marked pending'],
      ['checks', 'Registered checks'],
    ],
  },
  {
    title: 'Teams classrooms',
    followUp: (t) => [
      !t.accounts && 'No Microsoft account records',
      !t.templates && 'No active Teams templates',
    ].filter((line): line is string => typeof line === 'string'),
    next: 'Rehearse joining, recording consent, playback access, expiry and attendance imports with synthetic accounts.',
    checks: 'teams_classroom_smoke_test live_class_300_workflow',
    links: [
      ['Microsoft education', '/director/microsoft-education'],
      ['Classroom devices', '/director/classroom-devices'],
    ],
    signals: [
      ['accounts', 'Microsoft account records'],
      ['templates', 'Active Teams templates'],
      ['imports', 'Attendance import records'],
    ],
  },
  {
    title: 'Attendance and intervention',
    next: 'Compare the session register against participation. Record reasons, corrections and follow-up ownership.',
    checks: 'student_lifecycle_e2e',
    links: [
      ['Attendance corrections', '/director/attendance-corrections'],
      ['Learner records', '/director/students'],
    ],
    signals: [
      ['registers', 'Modules with register entries'],
      ['timetabled', 'Modules with active schedules'],
    ],
  },
  {
    title: 'Marking and moderation',
    next: 'Trace an attempt through marking, independent moderation, result release and appeal history.',
    checks: 'assessment_annotation_and_history exam_controls_verified',
    links: [
      ['Assessment review', '/director/assessment-management'],
      ['Quality', '/director/quality'],
      ['Appeals', '/director/assessment-appeals'],
    ],
    signals: [
      ['marks', 'Human marks'],
      ['moderation', 'Quality decisions'],
    ],
  },
  {
    title: 'Guardian reporting',
    next: 'Check the learner relationship, scope and revocation before sharing progress or results.',
    checks: 'guardian_child_isolation',
    links: [
      ['Guardian support', '/director/guardian-support'],
      ['Tuition progress', '/director/tuition-progress'],
    ],
    signals: [
      ['guardian', 'Result consent records'],
      ['reports', 'Progress snapshots'],
    ],
  },
  {
    title: 'Voice notes and translation',
    next: 'Test recording, replay, deletion, offline transcription and translation on supported devices. Keep recordings private.',
    checks: 'language_room_audio_e2e desktop_mobile_task_flows',
    links: [['Device checks', '/director/classroom-devices']],
    signals: [['audio_api', 'Voice storage API installed (1 = yes)']],
  },
  {
    title: 'Employers and placements',
    followUp: (t) => [
      !t.employers && 'No verified employer records',
    ].filter((line): line is string => typeof line === 'string'),
    next: 'Verify employer identity, supervisor, safety checks, learner consent and placement evidence.',
    checks: 'placement_partners_verified',
    links: [
      ['Employer verification', '/director/employers'],
      ['Placements', '/director/placements'],
    ],
    signals: [
      ['employers', 'Verified employers'],
      ['opportunities', 'Opportunity records'],
      ['placements', 'Programme placements'],
    ],
  },
  {
    title: 'Exam centres',
    followUp: (_t, c) => [
      !c.exams && 'No verified syllabuses enabled for registration',
    ].filter((line): line is string => typeof line === 'string'),
    next: 'Verify AAT, ACCA and other permissions for the venue and session before registering candidates.',
    checks: 'exam_controls_verified centre_and_qualification_approvals',
    links: [
      ['Exam plans', '/director/exam-plans'],
      ['Exam rosters', '/director/exam-rosters'],
    ],
    signals: [['exams', 'Verified syllabuses with registration enabled']],
  },
  {
    title: 'Corporate training',
    followUp: (t) => [
      !t.offers && 'No corporate offers recorded',
    ].filter((line): line is string => typeof line === 'string'),
    next: 'Check the signed agreement, seat limits and learner eligibility before sending invitations.',
    checks: 'partner_agreement_verification',
    links: [
      ['Employer accounts', '/director/employers'],
      ['Workforce projects', '/director/workforce-projects'],
    ],
    signals: [
      ['offers', 'Corporate offers'],
      ['seats', 'Seat allocations'],
    ],
  },
  {
    title: 'Funding, franchise and labs',
    followUp: (t) => [
      !t.lab_health && 'No healthy lab worker reported in the last five minutes',
    ].filter((line): line is string => typeof line === 'string'),
    next: 'Review sponsorship evidence and franchise documents independently. Verify the lab worker and spending controls before activation.',
    checks: 'sponsor_liability_reconciliation cloud_lab_lifecycle_e2e',
    links: [
      ['Opportunity Fund', '/director/opportunity-fund'],
      ['Franchise', '/director/franchise'],
      ['Lab operations', '/director/cloud-lab-operations'],
    ],
    signals: [
      ['fund', 'Scholarship cases'],
      ['franchise', 'Franchise document reviews'],
      ['lab_health', 'Healthy lab workers in the last 5 min'],
    ],
  },
];
export function actionRows(
  e: Evidence,
  slug: string | null,
  checks: ReadinessCheck[],
  now: number,
) {
  const school = teachingSchools.find((s) => s.slug === slug);
  if (slug && !school) throw Error('Unknown school');
  const c = coverage(e, slug);
  return areas.map((a, i) => {
    const priority = i < 7 ? 'P0' : i < 12 ? 'P1' : 'P2';
    const gaps = a.checks
      .split(' ')
      .filter(
        (k) =>
          !checks.some(
            (ch) =>
              ch.tenant_id === e.tenant &&
              ch.check_key === k &&
              readinessCheckCurrent(ch, now),
          ),
      );
    const links = a.links.map(([label, path]) => ({
      label,
      path:
        path +
        (school && path === '/director/admissions?source=study'
          ? '&area=' + school.slug
          : school &&
              ['/director/programmes', '/director/course-content'].includes(
                path,
              )
            ? '?school=' + school.slug
            : ''),
    }));
    const signals = a.signals.map(([k, label]) => ({
      label,
      value: k in c ? c[k as keyof Course] : e.totals[k as keyof Centre],
      scope: school && k in c ? 'School' : 'Centre',
    }));
    const findings = a.followUp?.(e.totals, c) ?? [];
    const draft = {
      title: priority + ' · ' + (school?.slug || 'centre') + ' · ' + a.title,
      detail: [
        a.next,
        ...findings,
        links.map((l) => l.path).join(' '),
        'Review only. Record evidence in the source register.',
      ].join('\n'),
    };
    return {
      priority,
      title: a.title,
      next: a.next,
      gaps,
      findings,
      links,
      signals,
      draft,
      number: i + 1,
    };
  });
}
