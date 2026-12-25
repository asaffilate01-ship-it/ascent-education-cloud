export type StudyProfile = Record<string, string>;
export const areas: Record<string, [string, string, string]> = {
  tuition: [
    'School tuition',
    'Subjects, e.g. Maths and Biology',
    'Exam boards, e.g. BISE, Cambridge or Pearson',
  ],
  finance: [
    'Accounting & finance',
    'Qualification, e.g. ACCA, AAT or IAB',
    'Stage, papers passed, exemptions and next papers',
  ],
  technology: [
    'Technology',
    'Topic or certification, e.g. Python or AWS',
    'Current skills, projects or certifications',
  ],
  business: [
    'Business & management',
    'Course or specialism',
    'Qualification level and awarding body',
  ],
  health: [
    'Health & social care',
    'Care subject or role',
    'Current level and practical experience',
  ],
  travel: [
    'Travel & tourism',
    'Travel course or career',
    'Current stage or industry experience',
  ],
  hospitality: [
    'Hospitality',
    'Course or department',
    'Training level and work experience',
  ],
  aviation: [
    'Aviation',
    'Area, e.g. ground operations or IATA preparation',
    'Current stage and qualifications',
  ],
  creative: [
    'Creative arts',
    'Discipline or course',
    'Portfolio experience and tools used',
  ],
  languages: [
    'Languages & test preparation',
    'Language or exam, e.g. IELTS Academic',
    'Current level, target score and exam plans',
  ],
  beauty: [
    'Beauty & wellness',
    'Treatment or course',
    'Training level and practical experience',
  ],
  construction: [
    'Construction & quantity surveying',
    'Trade, course or qualification',
    'Current level and site experience',
  ],
  markets: [
    'Quantminster Academy',
    'Market or analysis topic',
    'Experience with simulation or analysis',
  ],
  abroad: [
    'Study abroad',
    'Destination and intended degree',
    'Current stage, target intake and language tests',
  ],
  advice: [
    'Help me choose',
    'Subjects or careers of interest',
    'Options already considered',
  ],
};
export const steps = [
  'Learner',
  'Study plans',
  'Attendance',
  'Goals',
  'Contact',
];
type Field = {
  key: string;
  label: string;
  choices?: string[];
  max: number;
  optional: boolean;
  example?: string;
};
const field = (
  key: string,
  label: string,
  options?: string,
  max = 120,
  optional = false,
  example?: string,
): Field => ({
  key,
  label,
  choices: options?.split('|'),
  max,
  optional,
  example,
});
export const needsAdult = (p: StudyProfile) => !!p.age && Number(p.age) < 18;
export const pakistanToday = () =>
  new Date(Date.now() + 18000000).toISOString().slice(0, 10);
export function sections(p: StudyProfile): Field[][] {
  const area = Object.hasOwn(areas, p.area) ? areas[p.area] : undefined;
  const minor = needsAdult(p);
  return [
    [
      field(
        'role',
        'Who is completing this form?',
        'Learner|Parent|Guardian|Authorised representative',
      ),
      field('learner', 'Learner’s full name'),
      field('age', 'Age in years', undefined, 3),
      field('city', 'City in Pakistan'),
      field(
        'status',
        'Current situation',
        'At school|At college or university|In training|Working|Looking for work|Taking a break|Other',
      ),
      field(
        'current',
        'What are you studying now?',
        undefined,
        160,
        true,
        'Course, class or subjects',
      ),
      field(
        'highest',
        'Highest qualification completed',
        undefined,
        120,
        false,
        'e.g. Matric, A levels or none yet',
      ),
      field(
        'english',
        'English level',
        'Beginner|Elementary|Intermediate|Upper intermediate|Advanced|Fluent|Unsure',
      ),
    ],
    [
      field(
        'area',
        'What would you like to study?',
        Object.keys(areas).join('|'),
      ),
      ...(area
        ? [
            field(
              'course',
              area[1],
              undefined,
              180,
              false,
              'You can also say “unsure”',
            ),
            ...(p.area === 'tuition'
              ? [
                  field(
                    'level',
                    'Class or level',
                    'Class 9|Class 10|Class 11|Class 12|GCSE|IGCSE|O level|AS level|A level|Other / unsure',
                  ),
                ]
              : []),
            ...(p.area === 'finance' && /\bACCA\b/i.test(p.course || '')
              ? [
                  field(
                    'acca',
                    'ACCA stage',
                    'Considering ACCA|Foundations|Applied Knowledge|Applied Skills|Strategic Professional|Unsure',
                  ),
                ]
              : []),
            field(
              'stage',
              area[2],
              undefined,
              250,
              false,
              'Enter “new” or “unsure” if applicable',
            ),
          ]
        : []),
    ],
    [
      field(
        'mode',
        'How would you like to attend?',
        'Online|In class in Jhelum|Hybrid|Flexible',
      ),
      field(
        'devices',
        'Devices available',
        'Laptop|Desktop computer|Tablet|Phone only|Multiple devices|None',
      ),
      ...(p.mode && p.mode !== 'In class in Jhelum'
        ? [
            field(
              'internet',
              'Internet where you will attend online classes',
              'Reliable|Sometimes unreliable|No access|Unsure',
            ),
          ]
        : []),
      field('load', 'Study commitment', 'Full time|Part time|Flexible'),
      field(
        'availability',
        'Available days and times in Pakistan',
        undefined,
        150,
        p.load !== 'Part time',
        'e.g. Mon and Wed after 5 pm',
      ),
      field(
        'start',
        'Preferred start',
        'As soon as possible|Fixed date|Still deciding',
      ),
      ...(p.start === 'Fixed date'
        ? [field('date', 'Intended start date', undefined, 10)]
        : []),
      field(
        'payer',
        'Who will pay for the course?',
        'Learner|Parent or guardian|Employer|Sponsor|Need funding advice|Undecided|Other',
      ),
    ],
    [
      field(
        'strengths',
        'Strengths',
        undefined,
        400,
        true,
        'e.g. I enjoy Biology and practical work.',
      ),
      field(
        'support',
        'Where would you like more support?',
        undefined,
        400,
        true,
        'e.g. I find algebra difficult.',
      ),
      field(
        'goal',
        'Main goal',
        'Pass an exam|Progress to the next level|Study abroad|Find a job|Change career|Improve skills|Explore options|Other',
      ),
      field(
        'questions',
        'Other goals or questions',
        undefined,
        500,
        true,
        'Tell us what you want to do next or ask about fees and times.',
      ),
    ],
    [
      ...(minor || p.role !== 'Learner'
        ? [
            field(
              'contact',
              minor ? 'Parent or guardian’s full name' : 'Your full name',
            ),
          ]
        : []),
      field('email', 'Email address', undefined, 254),
      field('phone', 'Contact number', undefined, 35),
      field(
        'whatsapp',
        'WhatsApp number',
        undefined,
        35,
        true,
        'Leave blank if unavailable',
      ),
      field(
        'preference',
        'Preferred contact method',
        p.whatsapp?.trim() ? 'Email|Phone|WhatsApp' : 'Email|Phone',
      ),
    ],
  ];
}
export function studyErrors(p: StudyProfile, step: number, historical = false) {
  const errors: StudyProfile = {};
  for (const f of sections(p)[step]) {
    const v = p[f.key]?.trim() || '';
    if (!v && f.optional) continue;
    if (!v) errors[f.key] = 'Please complete this field.';
    else if (
      v.length > f.max ||
      /[\p{Cc}\u2028\u2029]/u.test(
        v.replace(f.max >= 400 ? /[\r\n]/g : /^$/g, ''),
      ) ||
      (f.choices && !f.choices.includes(v))
    )
      errors[f.key] = 'Check this answer.';
    else if (['learner', 'contact'].includes(f.key) && v.length < 2)
      errors[f.key] = 'Enter the full name.';
    else if (f.key === 'age' && !/^(?:[1-9]\d?|1[01]\d|120)$/.test(v))
      errors.age = 'Enter an age between 1 and 120.';
    else if (
      f.key === 'email' &&
      (!/^[a-z0-9][a-z0-9._%+-]{0,63}@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i.test(
        v,
      ) ||
        v.includes('..') ||
        v.includes('.@'))
    )
      errors.email = 'Enter a valid email address.';
    else if (
      ['phone', 'whatsapp'].includes(f.key) &&
      !/^\+?\d{7,15}$/.test(v.replace(/[ ()-]/g, ''))
    )
      errors[f.key] = 'Enter a number with 7 to 15 digits.';
    else if (
      f.key === 'date' &&
      (!/^\d{4}-\d\d-\d\d$/.test(v) ||
        !Number.isFinite(Date.parse(v)) ||
        new Date(v).toISOString().slice(0, 10) !== v ||
        (!historical && v < pakistanToday()))
    )
      errors.date = 'Choose today or a future date.';
  }
  return errors;
}
export function cleanStudy(p: StudyProfile): StudyProfile {
  return Object.fromEntries(
    sections(p)
      .flat()
      .filter((f) => p[f.key]?.trim())
      .map((f) => [f.key, p[f.key].trim()]),
  );
}
export function parseStudy(value: unknown, historical = false) {
  if (
    !value ||
    Array.isArray(value) ||
    typeof value !== 'object' ||
    Object.values(value).some((x) => typeof x !== 'string')
  )
    return null;
  const p = value as StudyProfile;
  if (steps.some((_, i) => Object.keys(studyErrors(p, i, historical)).length))
    return null;
  const clean = cleanStudy(p);
  return Object.keys(p).every((k) => Object.hasOwn(clean, k)) ? clean : null;
}
