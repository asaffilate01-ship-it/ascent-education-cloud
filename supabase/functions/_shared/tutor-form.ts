export const days = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];
export const times = ['8 am–12 pm', '12–3 pm', '3–6 pm', '6–9 pm'];
export const slots = days.flatMap((day) => times.map((t) => day + ' · ' + t));
export const subjects = {
  'School tuition': [
    'Maths',
    'Physics',
    'Chemistry',
    'Biology',
    'English',
    'Arabic',
    'Computing',
    'Accounting',
    'Commerce',
  ],
  'Professional and language': [
    'IELTS',
    'English language',
    'ACCA',
    'Accounting and finance',
    'Business management',
    'OTHM',
    'Qualifi',
    'Trading',
    'Other languages',
  ],
  Technology: [
    'AWS',
    'Azure',
    'Google Cloud',
    'Cisco',
    'Networking',
    'CompTIA',
    'Cybersecurity',
    'Python',
    'SQL',
    'Web development',
    'Software development',
    'AI',
    'Machine learning',
    'Generative AI',
    'DevOps',
    'Other',
  ],
};
export const modes = ['Online', 'Jhelum centre', 'Hybrid'];
export const rates = {
  tuition: 'Tuition · 45 min',
  professional: 'Professional · 90 min',
  remote: 'Remote · 60 min',
};
export const steps = [
  'Contact',
  'Teaching',
  'Experience',
  'Availability',
  'CV and checks',
  'Review',
];
export const phone = /^\+?[0-9 ()-]{7,25}$/;
type Field = {
  step: number;
  key: string;
  label: string;
  type: string;
  options?: string[];
  limit: number;
  optional: boolean;
};
const f = (
  step: number,
  key: string,
  label: string,
  type = 'text',
  options?: string[],
  limit = 120,
  optional = false,
): Field => ({ step, key, label, type, options, limit, optional });
export const fields = [
  f(0, 'name', 'Full legal name'),
  f(0, 'city', 'City and country'),
  f(0, 'email', 'Email address', 'email', undefined, 254),
  f(0, 'phone', 'Mobile number', 'tel'),
  f(0, 'whatsapp', 'WhatsApp number', 'tel'),
  f(0, 'previous', 'Have you applied to us before?', 'select', [
    'Yes',
    'No',
    'Unsure',
  ]),
  f(1, 'roles', 'Roles you are interested in', 'multi', [
    'Tutor',
    'Lecturer',
    'Trainer',
    'Assessor / verifier',
  ]),
  f(1, 'modes', 'Teaching formats you can offer', 'multi', modes),
  f(1, 'groups', 'Learners you teach', 'multi', [
    'Years 9–12',
    'Adults',
    'Professional courses',
    'Levels 2–5',
  ]),
  f(
    1,
    'subjects',
    'Subjects you can teach',
    'multi',
    Object.values(subjects).flat(),
  ),
  f(
    1,
    'detail',
    'Exact subjects, levels, boards, papers and certifications',
    'area',
    undefined,
    900,
  ),
  f(1, 'skills', 'Teaching skills', 'multi', [
    'Lesson planning',
    'Assessment / marking',
    'Online teaching',
    'Practical labs',
    'LMS / virtual classroom',
    'Curriculum development',
    'Safeguarding',
    'Other',
  ]),
  f(2, 'years', 'Years teaching', 'years'),
  f(2, 'industry', 'Years in industry', 'years'),
  f(2, 'english', 'Spoken English', 'select', [
    'Basic',
    'Intermediate',
    'Advanced',
    'Fluent',
  ]),
  f(
    2,
    'languages',
    'Other languages, proficiency or test scores',
    'text',
    undefined,
    250,
    true,
  ),
  f(
    2,
    'education',
    'Qualifications, institutions, subjects, results and years',
    'area',
    undefined,
    1200,
  ),
  f(
    2,
    'certificates',
    'Teaching credentials, memberships and vendor certificates',
    'area',
    undefined,
    700,
    true,
  ),
  f(2, 'employment', 'Current role and notice period', 'text', undefined, 250),
  f(
    2,
    'history',
    'Work history with dates, subjects, age groups and achievements',
    'area',
    undefined,
    1800,
  ),
  f(
    2,
    'tools',
    'Platforms, tools, projects and specialist skills',
    'area',
    undefined,
    650,
    true,
  ),
  f(
    2,
    'equipment',
    'Available for remote teaching',
    'multi',
    [
      'Computer',
      'Webcam',
      'Headset',
      'Reliable internet',
      'Backup power / internet',
      'Quiet space',
      'Online demo',
    ],
    120,
    true,
  ),
  f(
    2,
    'connection',
    'Connection speed, computer and operating system',
    'text',
    undefined,
    250,
    true,
  ),
  f(3, 'start', 'Available from', 'date'),
  f(3, 'hours', 'Maximum hours per week', 'hours'),
  f(3, 'slots', 'Weekly availability in Pakistan time (UTC+5)', 'multi', slots),
  ...Object.entries(rates).map(([k, label]) =>
    f(3, k, label + ' · PKR', 'rate', undefined, 7, true),
  ),
  f(
    3,
    'restrictions',
    'Other commitments, exact times or conflicts of interest',
    'area',
    undefined,
    500,
    true,
  ),
  f(4, 'cv', 'Paste your CV as plain text', 'area', undefined, 24000),
  f(
    4,
    'documents',
    'Available for later verification',
    'multi',
    [
      'ID',
      'Degree certificates',
      'Transcripts',
      'Professional certificates',
      'Experience letters',
      'References',
      'Safeguarding clearance',
    ],
    120,
    true,
  ),
  f(
    4,
    'checks',
    'Willing to complete identity, qualification, reference and safeguarding checks?',
    'select',
    ['Yes', 'No', 'Discuss with HR'],
  ),
  f(
    4,
    'demo',
    'Willing to complete a teaching demonstration and induction?',
    'select',
    ['Yes', 'No', 'Discuss with HR'],
  ),
  f(4, 'signature', 'Type your full name to sign'),
  f(
    4,
    'consent',
    'I confirm my information is accurate. I have read the privacy notice and agree to recruitment review, matching and verification. I understand that an appointment requires checks and an agreed written contract.',
    'consent',
  ),
];
export type TutorForm = Record<string, string | string[]>;
export const emptyForm = (): TutorForm =>
  Object.fromEntries(fields.map((f) => [f.key, f.type === 'multi' ? [] : '']));
export function tutorMailboxValid(email: string) {
  return (
    email.length <= 254 &&
    !email.includes('..') &&
    /^[a-z0-9_%+'-](?:[a-z0-9._%+'-]{0,62}[a-z0-9_%+'-])?@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i.test(
      email,
    )
  );
}

export function issue(a: TutorForm, field: Field) {
  const { key, type, options, optional, limit } = field;
  const v = a[key];
  if (type === 'multi')
    return !Array.isArray(v) ||
      (!optional && !v.length) ||
      v.length > options!.length ||
      new Set(v).size !== v.length ||
      v.some((x) => !options!.includes(x))
      ? 'Choose at least one available option.'
      : '';
  if (
    typeof v !== 'string' ||
    v.length > limit ||
    Array.from(v).some((c) => {
      const n = c.charCodeAt(0);
      return n === 127 || (n < 32 && ![9, 10, 13].includes(n));
    }) ||
    (type !== 'area' && /[\r\n]/.test(v))
  )
    return 'Check the format and length.';
  const x = v.trim();
  if (!x && optional) return '';
  if (type === 'consent')
    return v === 'yes' ? '' : 'Confirm the declaration to continue.';
  if (!x) return 'Complete this field.';
  if (options && !options.includes(v)) return 'Select an option.';
  if (
    type === 'tel' &&
    (!phone.test(x) || !/^\d{7,15}$/.test(x.replace(/\D/g, '')))
  )
    return 'Use 7–15 digits with an optional country code.';
  if (type === 'email' && !tutorMailboxValid(x))
    return 'Enter a valid email address.';
  if (
    type === 'date' &&
    (!/^20\d\d-\d\d-\d\d$/.test(v) ||
      !Number.isFinite(Date.parse(v)) ||
      new Date(v).toISOString().slice(0, 10) !== v)
  )
    return 'Choose a valid start date.';
  if (type === 'years' && (!/^\d{1,2}(\.\d)?$/.test(v) || +v > 80))
    return 'Enter 0–80 years.';
  if (type === 'hours' && (!/^\d{1,2}$/.test(v) || +v < 1 || +v > 91))
    return 'Enter 1–91 hours.';
  if (type === 'rate' && !/^[1-9]\d{0,6}$/.test(v))
    return 'Enter a positive whole PKR amount or leave blank.';
  if (key === 'name' && x.length < 2) return 'Enter your full name.';
  if (
    key === 'signature' &&
    x.toLowerCase() !== String(a.name).trim().toLowerCase()
  )
    return 'Match the full name in Contact.';
  if (
    key === 'cv' &&
    (x.length < 100 ||
      /^(?:data:|%PDF-|\{\\rtf)/i.test(x) ||
      /[\w+/=]{400,}/.test(x))
  )
    return 'Paste readable CV text of at least 100 characters.';
  return '';
}
export function readTutor(v: unknown): TutorForm | null {
  if (
    !v ||
    typeof v !== 'object' ||
    Array.isArray(v) ||
    Object.keys(v).length !== fields.length
  )
    return null;
  const a = v as TutorForm;
  if (fields.some((f) => !Object.hasOwn(a, f.key) || issue(a, f))) return null;
  return Object.fromEntries(
    fields.map(({ key }) => [
      key,
      typeof a[key] === 'string' ? String(a[key]).trim() : a[key],
    ]),
  );
}
