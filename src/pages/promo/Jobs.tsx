import { careersContact, schoolLink, selectedSchool } from '@/lib/schoolRoutes';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, BriefcaseBusiness, Building2, GraduationCap, ShieldCheck } from 'lucide-react';
import PublicNav from '@/components/PublicNav';
import PublicFooter from '@/components/PublicFooter';
import PublicHero from '@/components/PublicHero';
import Seo from '@/components/Seo';
import { Button } from '@/components/ui/button';
import PublicVacancies from '@/components/career/PublicVacancies';
import PartnerCareerLinks from '@/components/career/PartnerCareerLinks';

export default function Jobs() {
  const [params] = useSearchParams();
  const school = selectedSchool(params);
  return <div className="public-site min-h-dvh bg-background">
    <Seo canonical="/jobs" title="Jobs, Internships & Career Opportunities | UniPathway" description="Find your route to career opportunities in Pakistan: verified student placements, employer recruitment and independent job search." />
    <PublicNav />
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-8 sm:py-12">
      <PublicHero topic="careers">
        <p className="text-label text-success">UniPathway Careers{school && ' · '+school.title}</p>
        <h1 className="mt-3 text-3xl font-extrabold text-[#0B2D5B] dark:text-white sm:text-5xl">Find your next opportunity.</h1>
        <p className="mt-4 max-w-2xl text-slate-700 dark:text-slate-300">Explore work, internships and career development. Choose the route that fits you. Access to student opportunities requires a verified student account; other job seekers can search independently through XpertJobs.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild className="min-h-11"><Link to={schoolLink("/student/opportunities",params)}>Student jobs dashboard <ArrowRight aria-hidden="true" className="ml-2 size-4"/></Link></Button>
          <Button asChild variant="outline" className="min-h-11"><a href="https://xpertjobs.lovable.app/jobs">Search independent vacancies <ArrowRight aria-hidden="true" className="ml-2 size-4"/></a></Button>
        </div>
      </PublicHero>
      <section aria-label="Career routes" className="grid gap-4 md:grid-cols-3">
        <article className="min-w-0 rounded-xl border bg-card p-5">
          <GraduationCap aria-hidden="true" className="size-7 text-success"/>
          <h2 className="mt-3 text-lg font-bold">Students and graduates</h2>
          <p className="mt-2 text-sm text-muted-foreground">See centre-approved roles and your application history in the learner workspace. Build a CV and practise interviews.</p>
          <Button asChild variant="outline" className="mt-4 min-h-11"><Link to="/student/career">Career preparation</Link></Button>
        </article>
        <article className="min-w-0 rounded-xl border bg-card p-5">
          <BriefcaseBusiness aria-hidden="true" className="size-7 text-success"/>
          <h2 className="mt-3 text-lg font-bold">Work at UniPathway</h2>
          <p className="mt-2 text-sm text-muted-foreground">Explore our teaching-interest process. Contact our team about other employment enquiries; these are not advertised vacancies.</p>
          <Button asChild variant="outline" className="mt-4 min-h-11"><Link to={schoolLink("/teach-with-us",params)}>Teach with us</Link></Button>
          <Button asChild variant="link" className="mt-1 min-h-11"><Link to={careersContact(params,"employment")}>Other employment enquiries</Link></Button>
        </article>
        <article className="min-w-0 rounded-xl border bg-card p-5">
          <Building2 aria-hidden="true" className="size-7 text-success"/>
          <h2 className="mt-3 text-lg font-bold">Employers</h2>
          <p className="mt-2 text-sm text-muted-foreground">Verified employer partners can submit role drafts for centre review. New employers can enquire about joining the network.</p>
          <Button asChild variant="outline" className="mt-4 min-h-11"><Link to="/employer/jobs">Employer dashboard</Link></Button>
          <Button asChild variant="link" className="mt-1 min-h-11"><Link to={careersContact(params,"employer")}>Become a partner</Link></Button>
        </article>
      </section>
      {import.meta.env.VITE_UNIPATHWAY_PUBLIC_VACANCIES_ENABLED==='true'&&import.meta.env.VITE_UNIPATHWAY_INSTITUTIONAL_AUTH_ENABLED==='true'&&<PublicVacancies/>}
      <section className="rounded-xl border bg-secondary/40 p-5 sm:p-6">
        <ShieldCheck aria-hidden="true" className="size-7 text-success"/>
        <h2 className="mt-3 text-xl font-bold">Verified opportunities and privacy</h2>
        <p className="mt-2 text-sm text-muted-foreground">This public page does not publish unapproved or student-only vacancies. Public listings require separate publication approval. Centre-approved opportunities are available in the student dashboard. XpertJobs is separate and does not automatically receive student profiles, CVs or applications.</p>
        <Button asChild variant="outline" className="mt-4 min-h-11"><Link to="/careers">Explore career pathways</Link></Button>
      </section>
      <PartnerCareerLinks />
    </main>
    <PublicFooter />
  </div>;
}
