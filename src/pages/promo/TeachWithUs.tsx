import TutorInterest from '@/components/promo/TutorInterest';
import { CalendarDays, Wallet } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, MonitorPlay, School, PanelsTopLeft } from 'lucide-react';
import TutorPreparation from '@/components/promo/TutorPreparation';
import PublicHero from '@/components/PublicHero';
import PublicNav from '@/components/PublicNav';
import PublicFooter from '@/components/PublicFooter';
import Seo from '@/components/Seo';
import { Button } from '@/components/ui/button';
import {
  teachingApplication,
  tutorIntakeOpen,
} from '@/lib/teachingApplication';

const teachingBenefits = [
  {
    icon: MonitorPlay,
    title: 'A full teaching LMS',
    copy: 'Plan lessons, share materials, run assessments and track learner progress in one workspace.',
  },
  {
    icon: Wallet,
    title: 'Competitive session pay',
    copy: 'Tell us your expected rate. We agree pay and session length with you before classes start.',
  },
  {
    icon: CalendarDays,
    title: 'Regular teaching opportunities',
    copy: 'Share the hours you can teach each week. Recurring classes depend on enrolment, subject demand and your availability.',
  },
];

const formats = [
  {
    icon: MonitorPlay,
    name: 'Online',
    copy: 'Teach learners across Pakistan from a quiet space with a reliable connection.',
  },
  {
    icon: School,
    name: 'Jhelum',
    copy: 'Lead face-to-face lessons and practical sessions at our Jhelum centre.',
  },
  {
    icon: PanelsTopLeft,
    name: 'Hybrid',
    copy: 'Combine online teaching with agreed hours at the centre.',
  },
];

export default function TeachWithUs() {
  const [params] = useSearchParams();
  return (
    <div className="public-site min-h-dvh bg-background [overflow-wrap:anywhere]">
      <Seo
        canonical="/teach-with-us"
        title="Teach Online in Pakistan or in Jhelum | UniPathway"
        description="Explore part-time tutor and lecturer opportunities online across Pakistan or in Jhelum. Share your subjects, qualifications and availability."
      />
      <PublicNav />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-8 sm:py-10"
      >
        <PublicHero topic="careers">
          <p className="text-label text-success">Tutors and lecturers</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">
            Teach with UniPathway
          </h1>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            Teach online, in class at our Jhelum centre or on a hybrid
            timetable. Enjoy competitive session pay, a full teaching LMS and
            opportunities for regular work.
          </p>
          {!tutorIntakeOpen && <TutorInterest />}
          <Button
            variant={tutorIntakeOpen ? 'default' : 'outline'}
            className="mt-5 h-auto min-h-12 max-w-full whitespace-normal"
            asChild
          >
            <Link to={teachingApplication(params)}>
              {tutorIntakeOpen
                ? 'Start tutor application'
                : 'Preview tutor application'}{' '}
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </Button>
        </PublicHero>
        <section
          className="grid gap-3 md:grid-cols-3"
          aria-label="Teaching delivery modes"
        >
          {formats.map(({ icon: Icon, name, copy }) => (
            <article
              key={name}
              className="min-w-0 rounded-2xl border bg-card p-5"
            >
              <h2 className="flex items-center gap-3 text-lg font-bold">
                <Icon
                  aria-hidden="true"
                  className="size-5 shrink-0 text-success"
                />
                {name}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {copy}
              </p>
            </article>
          ))}
        </section>
        <section
          aria-labelledby="teaching-benefits"
          className="rounded-3xl bg-[#0b3232] p-6 text-white sm:p-8"
        >
          <h2 id="teaching-benefits" className="text-2xl font-bold text-white">
            Why teach with us?
          </h2>
          <div className="mt-5 grid gap-6 md:grid-cols-3">
            {teachingBenefits.map(({ icon: Icon, title, copy }) => (
              <div key={title}>
                <Icon
                  className="mb-3 size-6 text-[#e9ca7a]"
                  aria-hidden="true"
                />
                <h3 className="font-bold text-white">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/90">
                  {copy}
                </p>
              </div>
            ))}
          </div>
        </section>
        <TutorPreparation />
        <section className="rounded-2xl bg-muted p-5 text-sm leading-relaxed">
          <h2 className="mb-2 text-lg font-bold">Recruitment questions</h2>
          <p>
            For course coordinator and internal quality assurance roles, or help
            with your application, email{' '}
            <a href="mailto:jobs@unipathway.pk" className="font-bold underline">
              jobs@unipathway.pk
            </a>
            . Please keep identity documents and references private until
            requested through a verified channel.
          </p>
          <p className="mt-2">
            Appointments depend on qualification checks, safeguarding,
            references and agreed terms.
          </p>
        </section>
      </main>
      <PublicFooter teaching />
    </div>
  );
}
