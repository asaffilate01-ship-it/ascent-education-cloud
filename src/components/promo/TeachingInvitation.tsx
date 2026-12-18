import { ArrowRight, GraduationCap } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  teachingApplication,
  tutorIntakeOpen,
} from '@/lib/teachingApplication';

export function TeachingInvitation() {
  const [params] = useSearchParams();
  return (
    <section
      aria-labelledby="teach-invitation"
      className="mx-auto max-w-7xl px-5 pt-6 sm:px-8"
    >
      <div className="grid min-w-0 items-center gap-5 rounded-2xl border border-emerald-800/20 bg-emerald-50 p-5 dark:bg-emerald-950 md:grid-cols-[1fr_auto] sm:p-6">
        <div className="min-w-0">
          <h2
            id="teach-invitation"
            className="flex items-center gap-3 text-xl font-bold tracking-tight sm:text-2xl"
          >
            <GraduationCap
              className="size-7 shrink-0 text-success"
              aria-hidden="true"
            />
            Teach with UniPathway
          </h2>
          <p className="mt-2 text-sm leading-relaxed sm:text-base">
            Teach online, in our Jhelum classrooms or both. Get full LMS access,
            competitive session pay and opportunities for regular classes.
          </p>
        </div>
        <Link
          to={teachingApplication(params)}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#07543e] px-5 py-3 text-center text-sm font-bold text-white hover:bg-[#063e32] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-success"
        >
          {tutorIntakeOpen ? 'Apply to teach' : 'Express teaching interest'}
          <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
        </Link>
      </div>
    </section>
  );
}
