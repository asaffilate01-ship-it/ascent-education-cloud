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
            Choose your subjects, teaching format and weekly availability in one
            application. Have your CV ready to paste as plain text.
          </p>
          {!tutorIntakeOpen && (
            <p className="mt-4 font-semibold">
              Applications are currently closed. You can preview the questions.
            </p>
          )}
          <Button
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
