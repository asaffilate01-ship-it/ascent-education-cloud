import {ImportComparison} from '@/components/school/ComparisonTransfer';
import {useShortlist,type Shortlist} from '@/hooks/useShortlist';
import {Comparison,PlanningTools} from '@/components/school/StudyPlanner';
import { feeLabel } from '@/lib/studentFees';
import { FeeWindows } from '@/components/school/FeeWindows';
import { schoolRoutes, selectedSchool } from '@/lib/schoolRoutes';
import { academyCatalogue, isTravelCourse } from '@/academyCatalogue';
import { Clock, BookOpen, ListChecks } from 'lucide-react';
import {
  courseSchedule,
  technologyTopics,
} from '@/lib/courseCampaigns';
import { PAKISTAN_ACADEMY_PROGRAMMES } from '@/lib/pakistanTradingAcademy';
import { TuitionPricing } from '@/components/school/TuitionPricing';
import { tuitionSchedule } from '@/lib/tuitionPricing';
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
  'Trading',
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
  tradingId?: string;
  schedule?: string;
  schools?: string[];
  preparation?: string;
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
const programmeSchools: Record<FeeProgramme,string> = {
  tuition: 'tuition', technology: 'technology', acca: 'finance', ielts: 'languages',
};
const mappedSchools: Record<string, string[]> = {
  german: ['languages'], beauty: ['beauty'], qs: ['construction'],
  othm: ['business','finance','technology'], qualifi: ['health','technology','business'],
};
const guidance: Record<string,string> = {
  tuition: 'Bring your class, board and subject list. For one, three or four subjects, request a separate monthly quote.',
  ielts: 'Check whether you need Academic or General Training. Share your target band and test date.',
  technology: 'Ask about starting skills, laptop requirements and access to practice labs.',
  acca: 'Confirm your paper, previous passes and exemptions before choosing a class.',
  markets: 'Ask about the simulator and practice sessions. Training uses simulated portfolios.',
  beauty: 'Check the kit list, hygiene requirements and practical attendance dates.',
  construction: 'Check drawing skills, measurement exercises and access to estimating software.',
  creative: 'Ask which fabrics, tools and materials you need for your project.',
  languages: 'Share your current language level and the exam or university you are working towards.',
  health: 'Check the qualification level and any workplace or placement requirements.',
  business: 'Share your prior qualifications and check the awarding body and progression route.',
};
const courses: Course[] = [
  ...primary.flatMap((c) =>
    feeOptions[c.programme!]
      .filter((o) => o.id !== 'cloud')
      .map((o) => ({
        ...c,
        option: o.id,
        schools: [programmeSchools[c.programme!]],
        schedule: courseSchedule(c.programme!),
        description:
          c.group === 3
            ? (technologyTopics[o.id] ?? c.description)
            : c.description,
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
  ...PAKISTAN_ACADEMY_PROGRAMMES.map((p) => ({
    group: 6,
    title: p.title,
    tradingId: p.id, schools: ['markets'],
    to: '/trading-academy#programme-' + p.id,
    keywords: ['Quantminster', 'CISI ACI FMA', p.group, ...p.themes].join(' '),
    description:
      p.themes.slice(0, 3).join(' · ') +
      '. Simulation only. CISI and ACI FMA exam preparation is optional.',
    availability: 'Proposed March 2027 intake · register interest only',
    schedule:
      p.weeks +
      ' weeks · 3 × 90 min weekly · ' +
      p.weeks * 3 +
      ' classes · ' +
      p.weeks * 4.5 +
      ' hours',
  })),
  ...programmePriorities
    .filter((p) =>
      ['german', 'beauty', 'qs', 'othm', 'qualifi', 'funded'].includes(p.id),
    )
    .map((p) => ({ ...p, schools: mappedSchools[p.id], group: p.id === 'german' ? 2 : 5, keywords: p.id })),
  {
    title: 'Art, crafts & sewing', schools: ['creative'],
    group: 5,
    to: '/creative-crafts',
    description:
      'Ask about drawing, embroidery, tailoring, ceramics and creative projects.',
  },
  ...academyCatalogue.map(c => ({
    title: c.title, group: 5, schools: isTravelCourse(c.id) ? ['aviation','travel'] : ['aviation'],
    keywords: [c.track,c.level,c.code,...c.topics].join(' '),
    description: c.level + ' · ' + c.description + ' Topics include ' + c.topics.join(', ') + '.',
    preparation: 'Check entry level, practical attendance and assessment costs. ' + c.detail,
    to: '/schools/aviation/courses?course=' + c.code,
  })),
  { title: 'Hospitality and guest services', group: 5, schools: ['hospitality'],
    description: 'Explore hotel operations, guest service and food service. Ask about practical training.',
    preparation: 'Check the timetable for supervised practice and any uniform or equipment costs.',
    to: '/schools/hospitality' },
];
const choice = { online: 'Online', centre: 'Jhelum' };
function Result({
  course,
  list,
  mode: defaultMode,
  facebook,
}: {
  course: Course;
  list: Shortlist;
  mode: FeeMode;
  facebook: boolean;
}) {
  const [mode, choose] = useState(defaultMode);
  const band =
    course.programme &&
    feeOptions[course.programme].find((o) => o.id === course.option);
  const [focus, setFocus] = useState('');
  const variants =
    course.programme === 'acca'
      ? accaPapers
          .filter((x) => x.band === course.option)
          .map((x) => x.code + ' · ' + x.label)
      : course.programme === 'ielts'
        ? ['Academic', 'General Training']
        : [];
  const phase = routePhase(course.to);
  const rates = { band, tradingId: course.tradingId, tuition: course.group === 1 };
  const price = feeLabel(rates, mode);
  const status = course.availability || band?.availability || (phase && launchPhaseLabel[phase]);
  const prepare = course.preparation || guidance[course.programme ?? course.schools?.[0] ?? ''] ||
    'Confirm eligibility, entry qualifications and any conditions for fee support.';
  return (
    <article className="flex min-w-0 flex-col rounded-2xl border bg-card p-5 shadow-sm transition-shadow focus-within:ring-2 focus-within:ring-primary/30 hover:shadow-md sm:p-6">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-success"><BookOpen aria-hidden className="size-4"/>
        {groups[course.group]} · {choice[mode]}
      </p>
      <h2 className="mt-2 text-xl font-bold">{course.title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {course.description}
      </p>
      {course.group === 1 && (
        <p className="mt-3 rounded-xl bg-secondary/60 px-3 py-2 text-sm font-medium">{tuitionSchedule}</p>
      )}
      {!!course.schedule && (
        <p className="mt-3 flex gap-2 text-sm font-semibold"><Clock aria-hidden className="size-4 shrink-0"/>{course.schedule}</p>
      )}
      {!!variants.length && (
        <label className="mt-3 block text-sm font-semibold">
          {course.programme === 'acca' ? 'Choose a paper' : 'IELTS route'}
          <select
            className="mt-1 block min-h-12 w-full min-w-0 rounded-xl border bg-background px-2 text-base font-normal"
            value={focus}
            onChange={(e) => setFocus(e.target.value)}
          >
            <option value="">Help me choose</option>
            {variants.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      )}
      <p className="mb-4 mt-2 text-sm font-medium">{status}</p>
      <div className="mt-auto border-t pt-4">
        <FeeWindows rates={rates} mode={mode} onChoose={choose}/>
        <PlanningTools list={list} item={course} mode={mode}/>
        <details className="mt-2 border-b text-sm">
          <summary className="min-h-11 cursor-pointer py-3 font-bold">Before you enrol</summary>
          <p className="mb-3 flex items-start gap-2"><ListChecks className="size-5 shrink-0" aria-hidden/>{prepare}</p>
          <p className="mb-4 text-muted-foreground">Ask for a written breakdown of tuition, materials, registration and external exam costs before paying.</p>
        </details>
        <div className="mt-3 grid items-center gap-1 sm:flex sm:flex-wrap sm:gap-x-4">
          <RegisterInterest
            label={price === 'Ask for fees' || course.tradingId === 'foundation' ? 'Request a fee quote' : 'Register interest'}
            selection={{
              title: course.title,
              details: [
                focus,
                choice[mode],
                price === 'Ask for fees' ? 'Please confirm availability and send an itemised fee quote' : price,
                course.schedule,
                facebook ? 'Facebook' : '',
                course.tradingId ? 'Proposed March 2027 intake' : '',
              ]
                .filter(Boolean)
                .join(' · '),
              tuitionRate: course.group === 1 && band ? band[mode] : undefined,
              parent: course.group === 1,
            }}
          />
          <Link
            to={course.to}
            className="inline-flex min-h-11 items-center justify-center gap-1 text-sm font-semibold underline underline-offset-4"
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
  const list=useShortlist(courses);
  const [params, changeParams] = useSearchParams();
  const school = selectedSchool(params);
  const areas = [
    'all',
    'tuition',
    'ielts',
    'technology',
    'acca',
    'more',
    'trading',
  ];
  const group = school ? 0 : Math.max(0, areas.indexOf(params.get('area') ?? ''));
  function setGroup(i: number) {
    const next = new URLSearchParams(params);
    next.delete('school');
    next.set('area', areas[i]);
    changeParams(next, { replace: true, preventScrollReset: true });
  }
  const mode = params.get('mode') === 'centre' ? 'centre' : 'online';
  function setMode(m: FeeMode) {
    const next = new URLSearchParams(params);
    next.set('mode', m);
    changeParams(next, { replace: true, preventScrollReset: true });
  }
  const [query, setQuery] = useState('');
  const [limit,showMore]=useState(12);
  const found = courses.filter(
    (c) =>
      (!school || c.schools?.includes(school.slug)) &&
      (!group || c.group === group) &&
      matchesLocalSearch(
        [c.title, c.description, c.keywords, groups[c.group], ...(c.schools ?? [])].join(' '),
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
  const displayed=group||school||query.trim()?results:results.slice(0,limit);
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
              Compare online and classroom fees. Choose a default location below or change it on a course card before you enquire.
            </p>
            <label className="mb-3 block text-sm font-semibold">School or academy
              <select className="mt-1 block min-h-12 w-full rounded-xl border bg-background px-3 text-base"
                value={school?.slug ?? ''} onChange={e => {
                  const next = new URLSearchParams(params);
                  next.delete('area');
                  if (e.target.value) next.set('school',e.target.value);
                  else next.delete('school');
                  changeParams(next,{replace:true, preventScrollReset:true});
                }}>
                <option value="">All schools and academies</option>
                {schoolRoutes.map(s => <option key={s.slug} value={s.slug}>{s.title}</option>)}
              </select>
            </label>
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
              Default location · {choice[mode]}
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
            January 2027 guide prices in PKR. Trading programmes have a separate proposed March intake. Confirm intake dates with admissions.
            External exam and certification fees are separate. Funding and
            instalments depend on approval.
          </p>
          {(school || group !== 0 || query) && (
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
          <Link className="mb-3 inline-flex min-h-11 items-center font-semibold underline" to="/schools">Browse all schools and qualifications</Link>
          {!results.length && query.trim() && <Link className="mb-3 block min-h-11 font-semibold underline" to={"/schools?school="+encodeURIComponent(query.trim().slice(0,120))}>Search schools for this subject</Link>}
          {!results.length && (
            <h2 className="mb-4 text-xl font-bold">
              No matches. Try a subject or ask admissions below.
            </h2>
          )}
          {group === 1 && (
            <details className="mb-4 rounded-xl border bg-card px-4">
              <summary className="cursor-pointer py-4 font-semibold">
                Compare monthly fees and weekly sessions
              </summary>
              <TuitionPricing mode={mode} />
            </details>
          )}
          <ImportComparison list={list} courses={courses}/>
          <Comparison list={list}/>
          <div className="grid gap-4 md:grid-cols-2">
            {displayed.map((c) => (
              <Result
                list={list}
                key={mode + c.to + c.title}
                course={school?.slug === 'travel' ? {...c, to: c.to.replace('/aviation/', '/travel/')} : c}
                mode={mode}
                facebook={
                  params.get('channel') === 'facebook' ||
                  params.get('utm_source') === 'facebook'
                }
              />
            ))}
          </div>
          {displayed.length<results.length&&<button type="button" className="mt-4 min-h-12 w-full rounded-xl border bg-secondary p-3 font-bold" onClick={()=>showMore(n=>n+12)}>Show more courses · {displayed.length} of {results.length} shown</button>}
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
