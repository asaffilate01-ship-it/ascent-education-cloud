import FamilyEvidence from '@/components/school/FamilyEvidence';
import { Link } from 'react-router-dom';
import PublicNav from '@/components/PublicNav';
import PublicFooter from '@/components/PublicFooter';
import Seo from '@/components/Seo';
import { publicSeo } from '@/lib/publicSeo';
import { feeOptions, type FeeProgramme } from '@/lib/januaryFees';
import { amount } from '@/lib/schoolPlanner';
import { useState } from 'react';
import { ArrowRight, Printer } from 'lucide-react';
import './school.css';

const guides: [string, string, string, string, string, FeeProgramme?][] = [
  [
    'school',
    'Classes 9–12',
    '/tuition/plan',
    'Choose one to four subjects for your class and board. Bring your textbook, recent work and target exam series to the first discussion.',
    'Ask which practical components need attendance and when mock papers will be reviewed.',
    'tuition',
  ],
  [
    'international',
    'O Level, IGCSE and A Level',
    '/tuition/o-levels',
    'Choose your awarding body and syllabus before selecting a tutor. Cambridge and Pearson specifications can differ by unit and exam format.',
    'Confirm your candidate entry separately with the authorised exam centre.',
    'tuition',
  ],
  [
    'languages',
    'IELTS and languages',
    '/ielts-preparation',
    'Choose Academic or General Training and bring a target date and score. Practise speaking, listening, reading and writing.',
    'Use headphones and a microphone for online practice. Ask which languages and levels have an available tutor.',
    'ielts',
  ],
  [
    'technology',
    'Technology and AI',
    '/tech-academy',
    'Choose a project goal and check course prerequisites. Practical work can include programming, cloud labs and AI verification.',
    'Confirm device requirements, included lab time and any external certification charges.',
    'technology',
  ],
  [
    'finance',
    'Accounting and ACCA',
    '/finance-academy',
    'Confirm your paper and prior study. Agree a schedule for worked examples, independent practice and mock review.',
    'Check registration and exam costs separately. Tuition does not establish exemptions.',
    'acca',
  ],
  [
    'trading',
    'Trading and finance labs',
    '/trading-academy',
    'Practise reading charts, recording decisions and managing simulated positions. Use the browser simulation with a practice account.',
    'Educational simulation only. No brokerage service or investment advice.',
  ],
  [
    'qualifications',
    'Professional qualifications',
    '/qualifications',
    'Compare levels, progression goals and evidence requirements. Ask for the exact qualification title and delivery centre.',
    'Check published approval, entry conditions, registration and assessment fees before applying.',
  ],
  [
    'parents',
    'Family guide',
    '/tuition/plan',
    'A guardian should make enquiries for younger learners. Ask for a trial, agree a weekly study routine and review feedback with your learner.',
    'Verified family accounts can review shared attendance, schedules and released feedback where permission allows.',
  ],
  [
    'teachers',
    'Teaching with us',
    '/teach-with-us',
    'Prepare subject expertise, qualifications, board experience and weekly availability. State whether you can teach in Jhelum, remotely or both.',
    'Prepare a short demonstration, one sample task and a feedback example. Wait for a secure document request.',
  ],
];
export default function Prospectus() {
  const [index, choose] = useState(0);
  const [slug, title, path, body, tip, fee] = guides[index];
  const bands = fee
    ? feeOptions[fee].filter(
        (f) =>
          fee !== 'tuition' || f.id.startsWith(index === 0 ? 'pk' : 'intl'),
      )
    : [];
  const sheet = [
    'UniPathway Education · Jhelum and online',
    title,
    body,
    tip,
    ...(fee
      ? [
          'January 2027 estimates',
          ...bands.map(
            (b) =>
              b.label +
              ' · ' +
              b.unit +
              '\nOnline ' +
              amount(b.online) +
              ' / Jhelum ' +
              amount(b.centre) +
              (b.availability ? '\n' + b.availability : ''),
          ),
          'Confirm intake and fees before applying. External exam and certification costs are separate.',
        ]
      : []),
    '10 Civil Lines, Jhelum',
    'https://unipathway.pk' + path,
  ].join('\n\n');
  const meta = publicSeo['/prospectus'];
  return (
    <div className="public-site school-page min-h-dvh">
      <Seo
        title={meta.title}
        description={meta.description}
        canonical="/prospectus"
      />
      <PublicNav />
      <main className="mx-auto max-w-6xl px-5 py-10 [overflow-wrap:anywhere]">
        <p className="text-label">UniPathway · Jhelum & online</p>
        <h1 className="mt-3 text-3xl font-bold sm:text-5xl">
          Programme guides
        </h1>
        <div className="mt-8 grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,2.3fr)]">
          <nav aria-label="Choose a guide" className="grid gap-1 print:hidden">
            {guides.map(([id, name], i) => (
              <button
                key={id}
                onClick={() => choose(i)}
                aria-pressed={index === i}
                className="min-h-11 rounded-xl px-4 py-3 text-left font-medium aria-pressed:bg-primary aria-pressed:text-primary-foreground hover:underline"
              >
                {name}
              </button>
            ))}
          </nav>
          <article
            key={slug}
            className="school-receipt space-y-5 rounded-2xl border p-5 sm:p-8"
          >
            <h2 aria-live="polite" className="text-2xl font-bold">
              {title}
            </h2>
            <p>{body}</p>
            <p>{tip}</p>
            {fee && (
              <section>
                <h3 className="mb-3 font-semibold">
                  January 2027 fee examples
                </h3>
                {bands.map((b) => (
                  <div className="border-t py-3 text-sm" key={b.id}>
                    <strong>
                      {b.label} · {b.unit}
                    </strong>
                    <p>
                      Online {amount(b.online)} · Jhelum {amount(b.centre)}
                    </p>
                    {b.availability && <p>{b.availability}</p>}
                  </div>
                ))}
                <p className="text-sm">
                  Confirm intake, timetable and fees with admissions. External
                  exam and certification charges are separate.
                </p>
              </section>
            )}
            <p className="text-sm">
              10 Civil Lines, Jhelum · unipathway.pk{path}
            </p>
            <div className="flex flex-wrap items-center gap-4 print:hidden">
              <Link
                className="inline-flex min-h-12 items-center gap-2 rounded-lg bg-primary px-4 font-semibold text-primary-foreground"
                to={path}
              >
                Explore <ArrowRight className="size-4" />
              </Link>
              <a
                className="inline-flex min-h-12 items-center underline"
                download={'UniPathway-' + slug + '.txt'}
                href={
                  'data:text/plain;charset=utf-8,' + encodeURIComponent(sheet)
                }
              >
                Download text guide
              </a>
              <button
                className="inline-flex min-h-12 items-center gap-2 underline"
                onClick={() => window.print()}
              >
                <Printer className="size-4" />
                Print or save PDF
              </button>
            </div>
          </article>
        </div>
        <FamilyEvidence />
      </main>
      <PublicFooter />
    </div>
  );
}
