import {
  maxTuitionSubjects,
  tuitionQuote,
  tuitionSummary,
} from './tuitionPricing';
import routes from '@/data/school-pathways.json';
import { tuitionLaunch, tuitionSubjects } from './launchPhases';
import { feeOptions } from './januaryFees';
export { routes };
export type SchoolRoute = (typeof routes)[number];
export const boardsFor = (route: SchoolRoute, fee: string) =>
  fee.startsWith('pk')
    ? tuitionLaunch.pakistanBoards
    : tuitionLaunch.internationalBoards.filter((b) =>
        route.slug === 'edexcel'
          ? b.id === 'Edexcel'
          : ['igcse', 'o-levels'].includes(route.slug)
            ? b.id === 'Cambridge'
            : true,
      );
export const yearsFor = (r: SchoolRoute) =>
  feeOptions.tuition.filter(
    (f) => r.fees.includes('all') || r.fees.includes(f.id),
  );
export const subjectsFor = (route: SchoolRoute) =>
  tuitionSubjects.filter((s) => {
    const group: Record<string, string[]> = {
      fsc: ['Physics', 'Chemistry', 'Biology', 'Mathematics', 'English'],
      ics: [
        'Computer Science',
        'Mathematics',
        'Physics',
        'English',
        'Economics',
      ],
      icom: [
        'Accounting',
        'Business Studies',
        'Commerce',
        'Economics',
        'English',
      ],
    };
    return group[route.slug]?.includes(s) ?? true;
  });
export const projectIdeas = [
  [
    'Young innovators',
    'Design a paper prototype for a tool that solves a problem at school.',
  ],
  ['Future coders', 'Write a quiz that explains each incorrect answer.'],
  ['Junior AI', 'Check a generated summary against its original text.'],
  [
    'Future entrepreneurs',
    'Interview a potential user and revise a product idea.',
  ],
  ['Financial literacy', 'Build a weekly budget using fictional figures.'],
  [
    'Public speaking',
    'Present a two-minute argument and respond to a question.',
  ],
  ['Robotics', 'Sketch a sensor and motor sequence for an automatic gate.'],
  ['Exam accelerator', 'Correct a timed response using a marking guide.'],
  [
    'University preparation',
    'Compare subject requirements for two degree programmes.',
  ],
  ['Career discovery', 'Map a career to three skills and a starter project.'],
];
export const paceOptions = [
  'Steady practice',
  'Focused revision',
  'Exam sprint',
];
export const amount = (n: number) => 'PKR ' + n.toLocaleString('en-GB');
export function estimate(
  route: SchoolRoute,
  id: string,
  mode: 'online' | 'centre',
  months: number,
  count = 2,
) {
  const year = yearsFor(route).find((y) => y.id === id);
  if (!year || route.fees.includes('all') || ![1, 3, 6, 12].includes(months))
    return null;
  const price = tuitionQuote(count, year[mode]);
  return price ? price.monthly * months : null;
}
export type FamilyChoice = {
  slug: string;
  year: string;
  board: string;
  subjects: string[];
  pace: string;
  project: string;
  contact: string;
};
export function validateChoice(
  value: unknown,
  year: string | undefined,
): FamilyChoice | undefined {
  const v = value as FamilyChoice;
  const r = routes.find((x) => x.slug === v?.slug);
  if (
    !r ||
    !year ||
    year !== v.year ||
    !yearsFor(r).some((x) => x.id === year) ||
    !boardsFor(r, year).some((x) => x.id === v.board) ||
    !Array.isArray(v.subjects) ||
    v.subjects.length < 1 ||
    v.subjects.length > maxTuitionSubjects ||
    new Set(v.subjects).size !== v.subjects.length ||
    v.subjects.some((x) => !subjectsFor(r).some((s) => s === x)) ||
    !paceOptions.includes(v.pace) ||
    !['Parent or guardian', 'Adult learner'].includes(v.contact) ||
    !(v.project === '' || projectIdeas.some((x) => x[0] === v.project))
  )
    return;
  return {
    slug: r.slug,
    year,
    board: v.board,
    subjects: [...v.subjects],
    pace: v.pace,
    contact: v.contact,
    project: v.project,
  };
}
export function familySummary(
  c: FamilyChoice,
  mode: 'online' | 'centre',
) {
  const route = routes.find((r) => r.slug === c.slug);
  const rate =
    route && !route.fees.includes('all')
      ? yearsFor(route).find((y) => y.id === c.year)?.[mode]
      : null;
  return [
    route?.name,
    c.board.replaceAll('_', ' '),
    c.subjects.join(' + '),
    rate ? tuitionSummary(c.subjects.length, rate) : 'Ask for a quote',
    c.pace,
    c.contact,
    c.project ? 'Project interest · ' + c.project : '',
  ]
    .filter(Boolean)
    .join(' / ');
}
