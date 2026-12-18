import { TuitionPricing } from '@/components/school/TuitionPricing';
import { tuitionBase, tuitionSchedule } from '@/lib/tuitionPricing';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  ArrowUpRight,
  GraduationCap,
  MapPin,
  Monitor,
} from 'lucide-react';
import PublicNav from '@/components/PublicNav';
import PublicFooter from '@/components/PublicFooter';
import Seo from '@/components/Seo';
import { RegisterInterest } from '@/components/enquiry/FamilyInterest';
import {
  feeOptions,
  formatPkr,
  accaPapers,
  type FeeProgramme,
  type FeeMode,
} from '@/lib/januaryFees';
import { programmePriorities } from '@/lib/programmePriorities';
import { launchPhaseLabel, routePhase } from '@/lib/launchPhases';
import { matchesLocalSearch } from '@/lib/localSearch';

const groups = [
  'All',
  'School tuition',
  'IELTS & languages',
  'Technology',
  'Accounting',
  'More courses',
];
type Course = {
  title: string;
  group: number;
  to: string;
  description: string;
  programme?: FeeProgramme;
  option?: string;
  keywords?: string;
  availability?: string;
};
const primary: Course[] = [
  {
    title: 'School tuition',
    group: 1,
    to: '/tuition',
    description:
      'Choose one to four subjects for Classes 9–12. Maths, physics, chemistry, biology, English, computer science, ICT and commerce subjects.',
    programme: 'tuition',
    keywords:
      'matric mathematics FSc ICS ICom FBISE Punjab BISE Sindh Cambridge Edexcel accounting',
  },
  {
    title: 'IELTS preparation',
    group: 2,
    to: '/ielts-preparation',
    description:
      'Prepare for Academic or General Training with tutor feedback on listening, reading, writing and speaking. Exam booking is separate.',
    programme: 'ielts',
  },
  {
    title: 'Technology',
    group: 3,
    to: '/tech-academy',
    description:
      'Build practical digital skills. Ask about experience needed, projects and the equipment to use at home.',
    programme: 'technology',
  },
  {
    title: 'ACCA preparation',
    group: 4,
    to: '/finance-academy',
    description:
      'Choose a paper for tutor-led accounting and finance exam preparation. Official exams are separate.',
    programme: 'acca',
  },
];
const courses: Course[] = [
  ...primary.flatMap((c) =>
    feeOptions[c.programme!].map((o) => ({
      ...c,
      option: o.id,
      availability: o.availability,
      title:
        c.group === 1
          ? o.label
          : c.group === 3
            ? o.label
            : c.group === 4
              ? 'ACCA · ' + o.label
              : c.title,
      keywords: [
        c.keywords,
        c.title,
        o.label,
        c.group === 4
          ? accaPapers
              .filter((p) => p.band === o.id)
              .map((p) => p.label)
              .join(' ')
          : '',
        o.id === 'ai'
          ? 'AI'
          : o.id === 'database'
            ? 'SQL'
            : o.id === 'python'
              ? 'coding programming'
              : '',
      ].join(' '),
    })),
  ),
  ...programmePriorities
    .filter((p) =>
      [
        'german',
        'beauty',
        'qs',
        'trading',
        'othm',
        'qualifi',
        'funded',
      ].includes(p.id),
    )
    .map((p) => ({ ...p, group: p.id === 'german' ? 2 : 5, keywords: p.id })),
  {
    title: 'Art, crafts & sewing',
    group: 5,
    to: '/creative-crafts',
    description:
      'Ask about drawing, embroidery, tailoring, ceramics and creative projects.',
  },
];
const choice = { online: 'Online', centre: 'Jhelum' };
function Result({ course, mode }: { course: Course; mode: FeeMode }) {
  const band =
    course.programme &&
    feeOptions[course.programme].find((o) => o.id === course.option);
  const phase = routePhase(course.to);
  const price =
    course.group === 1 && band
      ? tuitionBase(band[mode])
      : band
        ? formatPkr(band[mode]) + ' / ' + band.unit
        : 'Ask for fees';
  const status = band?.availability || (phase && launchPhaseLabel[phase]);
  return (
    <article className="flex min-w-0 flex-col rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
      <p className="text-xs font-bold uppercase tracking-wider text-success">
        {groups[course.group]} · {choice[mode]}
      </p>
      <h2 className="mt-2 text-xl font-bold">{course.title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {course.description}
      </p>
      {course.group === 1 && (
        <p className="mt-2 text-sm font-semibold">{tuitionSchedule}</p>
      )}
      <p className="mb-4 mt-2 text-sm font-medium">{status}</p>
      <div className="mt-auto border-t pt-4">
        <p className="font-bold">{price}</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
          <RegisterInterest
            selection={{
              title: course.title,
              details: choice[mode] + ' · ' + price,
              tuitionRate: course.group === 1 && band ? band[mode] : undefined,
              parent: course.group === 1,
            }}
          />
          <Link
            to={course.to}
            className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold underline underline-offset-4"
          >
            Course details{' '}
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
export default function CourseFinder() {
  const [params] = useSearchParams();
  const [group, setGroup] = useState(params.get('area') === 'tuition' ? 1 : 0);
  const [mode, setMode] = useState<FeeMode>(
    params.get('mode') === 'centre' ? 'centre' : 'online',
  );
  const [query, setQuery] = useState('');
  const found = courses.filter(
    (c) =>
      (!group || c.group === group) &&
      matchesLocalSearch(
        [c.title, c.description, c.keywords, groups[c.group]].join(' '),
        query,
      ),
  );
  const results =
    group || query.trim()
      ? found
      : [
          ...found.filter(
            (c, i) => found.findIndex((other) => other.group === c.group) === i,
          ),
          ...found.filter(
            (c, i) => found.findIndex((other) => other.group === c.group) !== i,
          ),
        ];
  return (
    <div className="public-site min-h-dvh bg-background text-foreground">
      <Seo
        title="Find courses, tuition and fees | UniPathway Pakistan"
        description="Find Classes 9–12 tuition, IELTS, ACCA and skills courses. Explore indicative fees online or in Jhelum and register interest with admissions."
        canonical="/find-a-course"
      />
      <PublicNav />
      <main id="main-content" tabIndex={-1}>
        <section className="border-b bg-secondary/60">
          <div className="mx-auto max-w-6xl px-4 py-5 sm:px-8 sm:py-10">
            <p className="text-xs font-bold uppercase tracking-widest text-success">
              For students and parents
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-5xl">
              Find courses and tuition
            </h1>
            <p className="my-3 max-w-2xl text-sm sm:text-base">
              Compare fees and register interest. No account needed.
            </p>
            <div className="grid gap-3 md:grid-cols-[1fr_auto]">
              <label className="relative">
                <Search
                  aria-hidden="true"
                  className="absolute left-4 top-4 size-5 text-muted-foreground"
                />
                <input
                  className="h-[3.25rem] w-full rounded-xl border bg-background pl-12 pr-3 text-base focus-visible:ring-2 focus-visible:ring-primary"
                  aria-label="Search courses and tuition"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Try Class 10, IELTS or Python"
                />
              </label>
              <div
                className="grid grid-cols-2 rounded-xl border bg-background p-1"
                role="group"
                aria-label="Preferred study location"
              >
                {(['online', 'centre'] as const).map((m) => {
                  const Icon = m === 'online' ? Monitor : MapPin;
                  return (
                    <button
                      key={m}
                      aria-pressed={m === mode}
                      onClick={() => setMode(m)}
                      className="flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-bold aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                    >
                      <Icon className="size-4" aria-hidden="true" />
                      {choice[m]}
                    </button>
                  );
                })}
              </div>
            </div>
            <select
              aria-label="Course category"
              className="mt-3 h-12 w-full rounded-xl border bg-background px-3 text-base font-semibold sm:hidden"
              value={group}
              onChange={(e) => setGroup(Number(e.target.value))}
            >
              {groups.map((g, i) => (
                <option key={g} value={i}>
                  {i === 0 ? 'All courses and tuition' : g}
                </option>
              ))}
            </select>
            <div className="mt-3 hidden flex-wrap gap-1.5 sm:flex">
              {groups.map((g, i) => (
                <button
                  key={g}
                  aria-pressed={i === group}
                  onClick={() => setGroup(i)}
                  className="min-h-11 rounded-full border bg-background px-3 text-sm font-semibold aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        </section>
        <div className="mx-auto max-w-6xl px-4 py-3 sm:px-8 sm:py-6">
          <div className="flex flex-wrap items-center justify-between gap-x-4">
            <p role="status" className="font-bold">
              {results.length} {results.length === 1 ? 'option' : 'options'} ·{' '}
              {choice[mode]}
            </p>
            <Link
              to="/scholarships"
              className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline"
            >
              <GraduationCap aria-hidden="true" className="size-5" />
              Scholarships and fee support
            </Link>
          </div>
          <p className="mb-4 text-sm text-muted-foreground">
            January 2027 guide prices in PKR. Study location is a preference.
            Funding and instalments depend on approval.
          </p>
          {(group !== 0 || query) && (
            <button
              className="mb-3 min-h-11 text-sm font-semibold underline"
              onClick={() => {
                setGroup(0);
                setQuery('');
              }}
            >
              Clear filters
            </button>
          )}
          {!results.length && (
            <h2 className="mb-4 text-xl font-bold">
              No matches. Try a subject or ask admissions below.
            </h2>
          )}
          {group === 1 && (
            <details className="mb-4 rounded-xl border bg-card px-4">
              <summary className="cursor-pointer py-4 font-semibold">
                Compare monthly fees · Save 10%, 20% or 30%
              </summary>
              <TuitionPricing mode={mode} />
            </details>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            {results.map((c) => (
              <Result key={c.to + c.title} course={c} mode={mode} />
            ))}
          </div>
          <aside className="my-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-secondary p-6">
            <div>
              <h2 className="font-bold">Not sure which course fits?</h2>
              <p className="mt-1 text-sm">
                Tell us what you’d like to study or ask about another subject.
              </p>
            </div>
            <RegisterInterest
              label="Ask admissions"
              selection={{ title: 'Course guidance', details: choice[mode] }}
            />
          </aside>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
