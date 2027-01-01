import { feeOptions } from '@/lib/januaryFees';
import {
  TuitionPricing,
  SubjectPicker,
} from '@/components/school/TuitionPricing';
import {
  tuitionBase,
  tuitionQuote,
  tuitionSchedule, sessionsPerWeek, sessionMinutes,
  tuitionSummary,
} from '@/lib/tuitionPricing';
import { RegisterInterest } from '@/components/enquiry/FamilyInterest';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Printer,
  Monitor,
  School,
} from 'lucide-react';
import PublicNav from '@/components/PublicNav';
import PublicFooter from '@/components/PublicFooter';
import Seo from '@/components/Seo';
import { Button } from '@/components/ui/button';
import { publicSeo } from '@/lib/publicSeo';
import {
  introductoryLandingUrl,
  introductoryWindows,
} from '@/lib/introductoryLearning';
import { acquisitionChannels } from '@/lib/januaryCampaign';
import {
  routes,
  yearsFor,
  boardsFor,
  subjectsFor,
  paceOptions,
  amount,
  estimate,
  projectIdeas,
  type SchoolRoute,
} from '@/lib/schoolPlanner';
import SchoolDirectory from '@/components/school/SchoolDirectory';
import RevisionCheck from '@/components/school/RevisionCheck';
import TrialTimes from '@/components/school/TrialTimes';
import './school.css';

const groups = ['Route', 'Subjects', 'Schedule', 'Review'];
export default function FamilyPathway({ slug }: { slug?: string }) {
  const route = routes.find((r) => r.slug === slug);
  const path = '/tuition/' + (route?.slug || 'plan');
  const meta = publicSeo[path];
  return (
    <div className="public-site school-page min-h-dvh bg-background">
      <Seo title={meta.title} description={meta.description} canonical={path} />
      <PublicNav />
      <main className="[overflow-wrap:anywhere]">
        <header className="school-cover">
          <div className="mx-auto grid max-w-7xl gap-6 px-5 py-9 sm:px-8 md:grid-cols-[1.45fr_1fr] md:items-center md:py-14">
            <div>
              <nav
                aria-label="School navigation"
                className="flex flex-wrap items-center gap-2 text-sm"
              >
                <Link to="/tuition" className="underline underline-offset-4">
                  School tuition
                </Link>
                <ChevronRight className="size-4" />
                Family guide
              </nav>
              <h1 className="my-5 text-3xl font-bold tracking-tight sm:text-5xl">
                {route ? route.name + ' tuition' : 'Plan your school tuition'}
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-white/90">
                {route?.summary ||
                  'Choose one to four subjects, compare monthly fees and prepare a trial request with your family.'}
              </p>
              <p className="mt-5 font-semibold text-[#f1d591]">
                Online across Pakistan · In class in Jhelum
              </p>
              <p className="mt-3 text-lg font-bold">
                {route?.fees.includes('all')
                  ? 'Request a tailored fee estimate'
                  : 'Online from ' +
                    tuitionBase(
                      (route ? yearsFor(route) : feeOptions.tuition)[0].online,
                    )}
              </p>
              <p className="mt-1 text-sm">{tuitionSchedule}</p>
            </div>
            <div className="relative hidden overflow-hidden rounded-2xl md:block">
              <img
                src="/images/heroes/tuition.jpg"
                alt="Study notes and learning materials"
                className="h-56 w-full object-cover"
              />
            </div>
          </div>
        </header>
        {route ? <Planner key={route.slug} route={route} /> : null}
        {!route && (
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <TuitionPricing full />
          </div>
        )}
        {!route&&<section aria-label="Choose a tuition route" className="mx-auto grid max-w-7xl gap-4 px-5 py-7 sm:grid-cols-3 sm:px-8">
          {[
            ['/tuition/matric','Matric','Plan Classes 9 and 10 around your board and subjects.'],
            ['/tuition/o-levels','O Level','Match a Cambridge subject to your exam series.'],
            ['/tuition/exam-revision','Exam revision','Build a short plan around mock results and exam dates.']
          ].map(([path,title,detail])=><Link key={path} to={path} className="group flex flex-col justify-between rounded-2xl border bg-card p-5 text-foreground transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-ring"><div><h2 className="text-xl font-bold">{title}</h2><p className="mt-2 text-sm leading-6">{detail}</p></div><span className="mt-5 inline-flex items-center gap-2 font-semibold text-primary">Choose subjects <ArrowRight className="size-4" aria-hidden="true"/></span></Link>)}
        </section>}
        <SchoolDirectory />
        <section className="mx-auto max-w-7xl px-5 pb-12 sm:px-8 print:hidden">
          <p className="text-label text-muted-foreground">
            Before your first class
          </p>
          <h2 className="my-4 text-2xl font-bold">Questions from families</h2>
          {[
            [
              'What do I need to learn online?',
              'Use a laptop or tablet, stable internet, a headset and microphone. Check the lesson link and test sound before class. Confirm any specialist software with your tutor.',
            ],
            [
              'How do I follow my child’s progress?',
              'After verification and learner permission, open the parent portal for shared schedules, attendance and released feedback. Ask the centre about any gaps.',
            ],
            [
              'Can I study at a faster pace?',
              'Choose Exam sprint as your preferred pace. A tutor needs to review prior work and the exam date before confirming a plan.',
            ],
            [
              'Can I enter an exam through UniPathway?',
              'This is tuition and exam preparation. Confirm exam registration, practical requirements and fees separately with an authorised exam centre.',
            ],
            [
              'Will I get a recording?',
              'Only approved recordings for eligible sessions can appear in your lesson archive. Ask before enrolment if access is essential.',
            ],
          ].map(([question, answer]) => (
            <details key={question} className="border-b">
              <summary className="cursor-pointer py-4 font-semibold">
                {question}
              </summary>
              <p className="max-w-3xl pb-5 text-muted-foreground">{answer}</p>
            </details>
          ))}
          <div className="mt-4 flex flex-wrap gap-4">
            <Link to="/contact" className="py-3 font-semibold underline">
              Ask admissions
            </Link>
            <Link
              to="/jhelum/open-day"
              className="py-3 font-semibold underline"
            >
              Request a centre visit
            </Link>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
function Planner({ route }: { route: SchoolRoute }) {
  const [params] = useSearchParams();
  const channel = acquisitionChannels.find((c) => c === params.get('channel'));
  const years = yearsFor(route);
  const [year, chooseYear] = useState(years[0]);
  const boards = boardsFor(route, year.id);
  const [board, setBoard] = useState(boards[0].id as string);
  const [subjects, choose] = useState<string[]>([]);
  const [mode, format] = useState<'online' | 'centre'>(
    params.get('mode') === 'centre' ? 'centre' : 'online',
  );
  const [months, period] = useState(3);
  const [pace, setPace] = useState(0);
  const [contact, who] = useState('Parent or guardian');
  const [project, join] = useState('');
  const [time, prefer] = useState<(typeof introductoryWindows)[number]>(
    introductoryWindows[0],
  );
  const [step, change] = useState(0);
  const total = estimate(route, year.id, mode, months, subjects.length);
  const rate = route.fees.includes('all') ? null : year[mode];
  const quote = rate ? tuitionQuote(subjects.length, rate) : null;
  const summary = rate
    ? tuitionSummary(subjects.length, rate)
    : 'Ask for a tailored quote';
  const family = {
    slug: route.slug,
    year: year.id,
    board,
    subjects,
    pace: paceOptions[pace],
    project,
    contact,
  };
  const next = (n: number) => {
    change(n);
    requestAnimationFrame(() => document.getElementById('plan-step')?.focus());
  };
  const trial = introductoryLandingUrl(
    'trial',
    'tuition',
    mode === 'centre' ? 'jhelum' : 'pakistan',
    mode,
    channel,
    year.id,
  );
  return (
    <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <section className="min-w-0 rounded-2xl border bg-card p-4 shadow-sm sm:p-7 print:hidden">
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {groups.map((g, i) => (
              <li key={g}>
                <button
                  className="school-step"
                  aria-current={step === i ? 'step' : undefined}
                  disabled={i > step}
                  onClick={() => next(i)}
                >
                  {step > i ? (
                    <Check className="size-4" />
                  ) : (
                    <span>{'0' + (i + 1)}</span>
                  )}{' '}
                  <span>{g}</span>
                </button>
              </li>
            ))}
          </ol>
          <h2
            id="plan-step"
            tabIndex={-1}
            className="my-6 scroll-mt-28 text-2xl font-bold focus:outline-none"
          >
            {
              [
                'Which course are you preparing for?',
                'Select subjects',
                'How would you like to study?',
                'Check your plan',
              ][step]
            }
          </h2>
          {step === 0 && (
            <div className="space-y-5">
              <label>
                Class and syllabus
                <select
                  value={year.id}
                  onChange={(e) => {
                    const chosen = years.find((y) => y.id === e.target.value)!;
                    chooseYear(chosen);
                    setBoard(boardsFor(route, chosen.id)[0].id);
                    choose([]);
                  }}
                >
                  {years.map((y) => (
                    <option key={y.id} value={y.id}>
                      {y.label.split(' · ').at(-1)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Exam board
                <select
                  value={board}
                  onChange={(e) => {
                    setBoard(e.target.value);
                    choose([]);
                  }}
                >
                  {boards.map((b) => (
                    <option key={b.id} value={b.id}>
                      {['Cambridge', 'Edexcel'].includes(b.id) ? b.id : b.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Who is making the enquiry?
                <select value={contact} onChange={(e) => who(e.target.value)}>
                  <option>Parent or guardian</option>
                  <option>Adult learner</option>
                </select>
              </label>
              <p className="text-sm text-muted-foreground">
                An assessment helps confirm the level. For anyone under 18 a
                parent or guardian should complete the enquiry. Never send
                identity documents through this form.
              </p>
            </div>
          )}
          {step === 1 && (
            <>
              <p className="mb-3 text-sm text-muted-foreground">
                Choose at least one. Check that your subjects match your board
                and syllabus before enrolling.
              </p>
              <SubjectPicker
                rate={rate}
                choices={subjectsFor(route)}
                subjects={subjects}
                change={choose}
              />
            </>
          )}
          {step === 2 && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                {(['online', 'centre'] as const).map((m) => (
                  <button
                    key={m}
                    aria-pressed={mode === m}
                    className="school-choice flex-col items-start"
                    onClick={() => format(m)}
                  >
                    {m === 'online' ? <Monitor /> : <School />}
                    {m === 'online' ? 'Online' : 'Jhelum centre'}
                    <span className="text-sm font-normal">
                      {rate && tuitionQuote(subjects.length,year[m])
                        ? amount(year[m]) + ' / month'
                        : 'Request a quote'}
                    </span>
                  </button>
                ))}
              </div>
              <label>
                Preferred class time
                <select
                  value={time.id}
                  onChange={(e) =>
                    prefer(
                      introductoryWindows.find((w) => w.id === e.target.value)!,
                    )
                  }
                >
                  {introductoryWindows.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Study pace
                <select value={pace} onChange={(e) => setPace(+e.target.value)}>
                  {paceOptions.map((p, i) => (
                    <option key={p} value={i}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
              <p>
                {
                  [
                    'Split each topic into a lesson, practice and a weekly review.',
                    'Revisit weak topics first and keep a corrections journal.',
                    'Try timed practice followed by daily corrections. Confirm tutor availability.',
                  ][pace]
                }
              </p>
              <label>
                Optional enrichment interest
                <select value={project} onChange={(e) => join(e.target.value)}>
                  <option value="">No preference</option>
                  {projectIdeas.map(([p]) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </label>
              {project && (
                <p className="text-sm">
                  {projectIdeas.find((p) => p[0] === project)?.[1]} Independent
                  project idea only. Club availability is unconfirmed.
                </p>
              )}
            </div>
          )}
          {step === 3 && (
            <div className="space-y-4">
              <p>
                {contact} · {time.label} · {paceOptions[pace]}
              </p>
              <p>
                {subjects.join(' and ')} · {board.replaceAll('_', ' ')} ·{' '}
                {mode === 'online' ? 'Online' : 'Jhelum'}
              </p>
              <div className="rounded-xl border bg-secondary p-4 text-sm">
                <h3 className="font-bold">Choose a trial time</h3>
                <p className="mt-2">Signed-in students and verified guardians can reserve a published place. If no slot suits, request a lesson below.</p>
                <a className="inline-flex min-h-11 items-center font-semibold underline" href="#trial-times">See the trial timetable</a>
              </div>
              <RegisterInterest
                selection={{
                  title: 'School tuition · ' + year.label,
                  parent: contact === 'Parent or guardian',
                  details: [
                    board,
                    subjects.join(' + '),
                    summary,
                    mode === 'centre' ? 'Jhelum' : 'Online',
                    time.label,
                    paceOptions[pace],
                  ].join(' · '),
                }}
              />
              <p className="text-sm">
                Continue to select a preferred date and review your message.
                Admissions will confirm the tutor, syllabus code, fees and
                availability before enrolment.
              </p>
              <Button asChild className="h-auto min-h-12 whitespace-normal">
                <Link
                  to={trial}
                  state={{ family, introductoryWindow: time.id }}
                >
                  Request a trial lesson <ArrowRight />
                </Link>
              </Button>
              <p>
                <Link to="/scholarships" className="underline">
                  Explore funding eligibility
                </Link>
              </p>
              <p>
                <Link to="/school-partners" className="underline">Discuss a programme for your school</Link>
              </p>
            </div>
          )}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-5">
            {step > 0 ? (
              <Button
                variant="outline"
                className="min-h-12"
                onClick={() => next(step - 1)}
              >
                Back
              </Button>
            ) : (
              <a className="py-3 text-sm underline" href="#school-options">
                Change course
              </a>
            )}
            {step < 3 && (
              <Button
                disabled={step === 1 && subjects.length < 1}
                className="min-h-12"
                onClick={() => next(step + 1)}
              >
                Continue <ArrowRight />
              </Button>
            )}
          </div>
        </section>
        <aside className="school-receipt min-w-0 rounded-2xl border p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-label">Your study plan</span>
            <span className="text-xs">January 2027</span>
          </div>
          <h2 className="my-4 text-2xl font-bold">{route.name}</h2>
          <p>
            {board.replaceAll('_', ' ')} ·{' '}
            {mode === 'online' ? 'Online' : 'In Jhelum'}
          </p>
          <p className="mt-1 text-sm">{year.label}</p>
          <p className="mt-2">
            {subjects.join(' + ') || 'Choose one to four subjects'}
          </p>
          {subjects.length > 0 && <p className="mt-2 text-sm">{summary}</p>}
          {rate && subjects.length>0 && <section className="mt-4 border-t pt-4" aria-live="polite">
            <h3 className="font-bold">Time to set aside each week</h3>
            <p className="mt-1 text-sm">{subjects.length*sessionsPerWeek*sessionMinutes/60} hours of lessons, plus independent practice.</p>
            <ul className="mt-3 divide-y text-sm">{subjects.map(subject=><li key={subject} className="flex flex-wrap justify-between gap-2 py-2"><strong>{subject}</strong><span>{sessionsPerWeek} × {sessionMinutes} min</span></li>)}</ul>
            <p className="mt-2 text-sm">Ask admissions to confirm the days and Pakistan start times for each subject before paying.</p>
          </section>}
          <div className="my-5 space-y-2 border-y py-4" aria-live="polite">
            {total && quote ? (
              <>
                <strong className="block text-2xl tabular-nums">
                  {amount(quote.monthly)}{' '}
                  <small className="text-sm">/ month</small>
                </strong>
                <label>
                  Budget period
                  <select
                    value={months}
                    onChange={(e) => period(+e.target.value)}
                  >
                    {[1, 3, 6, 12].map((m) => (
                      <option key={m} value={m}>
                        {m} {m === 1 ? 'month' : 'months'}
                      </option>
                    ))}
                  </select>
                </label>
                <p className="font-bold">Estimated total · {amount(total)}</p>
                <p className="text-sm">External exam fees are separate.</p>
              </>
            ) : (
              <strong>
                {!subjects.length && rate
                  ? tuitionBase(rate)
                  : 'Ask admissions for a tailored quote.'}
              </strong>
            )}
          </div>
          <p className="text-sm">
            {time.label} · {paceOptions[pace]}
            {project ? ' · ' + project : ''}
          </p>
          <p className="mt-3 text-xs">
            Planning estimate only. No payment or class reservation.
          </p>
          <button
            className="mt-4 inline-flex min-h-11 items-center gap-2 font-semibold underline print:hidden"
            onClick={() => window.print()}
          >
            <Printer className="size-4" />
            Print or save PDF
          </button>
        </aside>
      </div>
      {rate && <TuitionPricing full optionId={year.id} mode={mode} />}
      <div className="mt-7 grid min-w-0 gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <article className="rounded-2xl border p-6">
            <h2 className="text-xl font-bold">Your first study task</h2>
            <p className="my-3">{route.task}</p>
            <p className="font-medium">Next step · {route.next}</p>
          </article>
          <TrialTimes track={route.slug} mode={mode} />
        </div>
        <div className="min-w-0 print:hidden">
          <RevisionCheck
            key={subjects.join()}
            subjects={subjects.length ? subjects : subjectsFor(route)}
          />
        </div>
      </div>
    </div>
  );
}
