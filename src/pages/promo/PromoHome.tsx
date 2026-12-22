import { SchoolDirectory } from "@/SchoolHub";
import { StudyRoutes } from '@/components/promo/StudyRoutes';
import EmployerLogoBanner from '@/components/career/EmployerLogoBanner';
import { useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, BookOpen, BriefcaseBusiness, GraduationCap, Globe2, School, Video, Search, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Seo from '@/components/Seo';
import PublicNav from '@/components/PublicNav';
import PublicFooter from '@/components/PublicFooter';
import { TeachingInvitation } from '@/components/promo/TeachingInvitation';
import LearningHero from '@/components/promo/LearningHero';
import JanuaryCampaign from '@/components/promo/JanuaryCampaign';
import { matchesLocalSearch } from '@/lib/localSearch';
import LaunchPhaseBadge from '@/components/launch/LaunchPhaseBadge';
import PhaseOneLaunch from '@/components/launch/PhaseOneLaunch';
import { byLaunchPhase, routePhase } from '@/lib/launchPhases';
const allPathways = [
  { title: 'Complete Education Centre', caption: 'Matric, FSc, ICS/ICom, IGCSE, O/A Levels, IELTS and technology certifications', to: '/education-centre', icon: GraduationCap, number: '00' },
  { title: 'UK & international qualifications', caption: 'Later-2027 technology, business and accounting diploma pathways, Levels 3–5, subject to approval and intake', to: '/qualifications', icon: GraduationCap, number: '01' },
  { title: 'Technology Academy', caption: 'AI, Python, web, cloud and database skills plus Microsoft, AWS and Cisco certification preparation', to: '/tech-academy', icon: School, number: '02' },
  { title: 'Accounting & Finance Academy', caption: 'ACCA preparation, accounting and professional finance', to: '/finance-academy', icon: GraduationCap, number: '09' },
  { title: 'Quantity Surveying & Construction Academy', caption: 'Assistant QS, measurement, BOQ, estimating, tendering, commercial management and retrofit cost skills', to: '/quantity-surveying', icon: BriefcaseBusiness, number: '14' },
  { title: 'UniPathway Trading Academy', caption: 'Proposed financial markets, forex, energy, risk, quantitative finance and investment banking courses', to: '/trading-academy', icon: GraduationCap, number: '13' },
  { title: 'Women’s Beauty & Aesthetics', caption: 'Planned beauty training; CIBTAC centre and CPD UK approvals under preparation', to: '/beauty-aesthetics', icon: GraduationCap, number: '10' },
  { title: 'Art, Crafts & Sewing', caption: 'Fine art, sewing, tailoring, embroidery, ceramics and selling handmade products online across Pakistan', to: '/creative-crafts', icon: School, number: '11' },

  { title: 'Classes 9–12 Tuition', caption: 'Sciences, maths, English, technology and commerce for Pakistan boards, IGCSE, O and A Level', to: '/tuition', icon: BriefcaseBusiness, number: '03' },
  { title: 'European & Global University Pathways', caption: 'Explore EU and wider European destinations, alongside the UK, USA, Canada, Australia and Pakistan', to: '/europe', icon: Globe2, number: '04' },
  { title: 'IELTS Preparation', caption: 'Academic & General Training with guided practice', to: '/ielts-preparation', icon: BookOpen, number: '05' },
  { title: 'German Courses', caption: 'A1–C1, Goethe, TestDaF, telc and DSH preparation', to: '/german-preparation', icon: BookOpen, number: '06' },
  { title: 'Pakistan Funded Skills', caption: 'PSDF, PITB e-Rozgaar, WDD SEHR and NAVTTC programmes', to: '/funded-courses', icon: GraduationCap, number: '07' },
  { title: 'Careers & Internships', caption: 'Pakistan employers, placements and overseas student support', to: '/careers', icon: BriefcaseBusiness, number: '08' },
  { title: 'UniPathway Foundation', caption: 'Reduced or fully funded fees for talented students from less privileged backgrounds, with employer co-funding', to: '/scholarships', icon: GraduationCap, number: '12' },
];
const pathways = byLaunchPhase(allPathways, p => routePhase(p.to));
const learningAreas: {key: string; label: string; paths: string[]}[] = [
  {key: 'all', label: 'All subjects', paths: []},
  {key: 'school-tuition', label: 'School tuition', paths: ['/tuition', '/education-centre']},
  {key: 'languages', label: 'Languages', paths: ['/ielts-preparation', '/german-preparation']},
  {key: 'career-skills', label: 'Career skills', paths: ['/tech-academy', '/finance-academy', '/trading-academy', '/quantity-surveying', '/beauty-aesthetics', '/creative-crafts', '/funded-courses', '/careers']},
  {key: 'qualifications-university', label: 'Qualifications & university', paths: ['/qualifications', '/europe', '/scholarships']},
];

export default function PromoHome() {
  const navigate = useNavigate();
  const {hash} = useLocation();
  const [params] = useSearchParams();
  const query = (params.get('q') || '').slice(0, 120);
  const area = learningAreas.find(item => item.key === params.get('area')) || learningAreas[0];
  const hasFilters = params.has('q') || params.has('area');
  const searchInput = useRef<HTMLInputElement>(null);
  const launchGuide = useRef<HTMLDetailsElement>(null);
  const commitFilters = (next: URLSearchParams, replace = false) => {
    navigate({search: next.toString() ? `?${next}` : '', hash}, {replace, preventScrollReset: true});
  };
  const updateFilter = (key: 'q' | 'area', value: string) => {
    if (key === 'area' && !learningAreas.some(item => item.key === value)) return;
    const next = new URLSearchParams(params);
    const bounded = value.slice(0, 120);
    if (bounded && (key !== 'area' || bounded !== 'all')) next.set(key, bounded);
    else next.delete(key);
    commitFilters(next, key === 'q');
  };
  const clearSearch = () => {
    const next = new URLSearchParams(params);
    next.delete('q'); next.delete('area');
    commitFilters(next);
    searchInput.current?.focus();
  };
  useEffect(() => {
    if (['#phase-one', '#phase-one-title'].includes(hash) && launchGuide.current) {
      launchGuide.current.open = true;
      document.getElementById(hash.slice(1))?.scrollIntoView({block: 'start'});
    }
  }, [hash]);
  const matches = pathways.filter(p => matchesLocalSearch(`${p.title} ${p.caption}`, query) && (area.key === 'all' || area.paths.includes(p.to)));
  return <div className="public-site min-h-dvh bg-background text-foreground [overflow-wrap:anywhere]">
    <Seo title="UniPathway | Online & In-Class Learning in Pakistan" description="Explore tuition, languages, qualifications and skills. Learn online across Pakistan or in class in Jhelum." canonical="/" />
    <PublicNav />
    <main id="main-content" tabIndex={-1}>
      <LearningHero />
      <SchoolDirectory />
      <TeachingInvitation />
      <StudyRoutes />
      <section className="mx-auto my-8 max-w-5xl rounded-2xl border p-6">
          <h2 className="text-xl font-semibold">Aviation Academy</h2>
          <p className="mt-2 text-sm">Explore aviation classes, exam preparation and flight planning for Pakistan.</p>
          <div className="mt-2 flex flex-wrap gap-x-5"><a referrerPolicy="no-referrer" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" href="https://itechlounge.co.uk/aviation.html?country=PK#0">Course pathways ↗</a>
          <a referrerPolicy="no-referrer" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" href="https://itechlounge.co.uk/aviation.html?country=PK#2">IATA practice ↗</a>
          <a referrerPolicy="no-referrer" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" href="https://itechlounge.co.uk/aviation.html?country=PK#4">Flight dispatch ↗</a>
          <a referrerPolicy="no-referrer" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" href="https://itechlounge.co.uk/aviation.html?country=PK#5">Work experience ↗</a>
          <a referrerPolicy="no-referrer" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" href="https://itechlounge.co.uk/aviation.html?country=PK#9">Study and mock exams ↗</a>
          <a referrerPolicy="no-referrer" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" href="https://itechlounge.co.uk/aviation.html?country=PK#9/8">Passenger services exam ↗</a>
          <a referrerPolicy="no-referrer" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" href="https://itechlounge.co.uk/aviation.html?country=PK#7">Placement workspace ↗</a> <a referrerPolicy="no-referrer" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" href="/schools/aviation/labs">Aviation labs ↗</a></div>
        </section>
      <JanuaryCampaign />
      <section aria-label="Choose where to learn" className="mx-auto grid max-w-7xl grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-4 px-5 pb-8 sm:px-8">
        {[
          {to:'/online',title:'Online',description:'Study from home with a tutor anywhere in Pakistan.',Icon:Video},
          {to:'/jhelum',title:'Jhelum',description:'Explore in-class and online options at our Jhelum centre.',Icon:School},
        ].map(({to,title,description,Icon})=>(
          <Link key={to} to={to} className="group min-w-0 rounded-2xl border bg-card p-5 transition-colors hover:border-success focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <h2 className="flex items-center gap-3 text-lg font-bold"><Icon className="size-6 shrink-0 text-success" aria-hidden="true"/>{title}<ArrowRight className="ml-auto size-4 shrink-0" aria-hidden="true"/></h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
          </Link>
        ))}
      </section>
      <div className="mx-auto max-w-7xl px-5 pb-8 sm:px-8"><Link to="/fees" className="inline-flex min-h-11 items-center gap-2 font-semibold underline">Compare January 2027 course fees <ArrowRight aria-hidden="true" className="size-4"/></Link><div className="mt-3 flex flex-wrap gap-x-6 gap-y-2"><Link className="inline-flex min-h-11 items-center font-semibold underline" to="/free-trial">Request an introductory lesson</Link><Link className="inline-flex min-h-11 items-center font-semibold underline" to="/jhelum/open-day">Request a Jhelum centre visit</Link></div></div>
      <nav aria-label="Learning and student support" className="border-b bg-secondary/30">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-px px-5 py-3 sm:grid-cols-2 sm:px-8 lg:grid-cols-4">{([
          ['Explore courses', '/study', BookOpen], ['Funding & Foundation', '/scholarships', GraduationCap],
          ['International study & visa guidance', '/international-study', Globe2], ['Student portal', '/login', Video],
        ] as const).map(([label,to,Icon])=><Link key={to} to={to} className="group flex min-h-14 items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold hover:bg-success/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Icon className="size-5 shrink-0 text-success"/><span className="min-w-0 break-words">{label}</span><ArrowRight className="ml-auto size-4 shrink-0 text-muted-foreground"/></Link>)}</div>
      </nav>
      <section id="study" className="scroll-mt-28 py-14 sm:py-20"><div className="mx-auto max-w-7xl px-5 sm:px-8">
        <p className="text-xs font-bold uppercase tracking-widest text-success">01 / Find your direction</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-6"><div className="min-w-0 flex-[1_1_24rem]"><h2 className="text-3xl font-bold tracking-tight sm:text-4xl">What would you like to learn?</h2><p className="mt-3 max-w-xl text-muted-foreground">Start with a subject. Check the course details, then speak to us about entry requirements, fees and the next intake.</p></div><div className="relative min-w-0 flex-[1_1_20rem]"><label htmlFor="home-course-search" className="sr-only">Search learning areas</label><Search aria-hidden="true" className="pointer-events-none absolute left-4 top-4 size-5 text-muted-foreground" /><input ref={searchInput} id="home-course-search" type="search" maxLength={120} aria-describedby="home-course-results" value={query} onChange={e=>updateFilter('q', e.target.value)} placeholder="Try Python, IELTS or finance" className="h-14 w-full rounded-xl border bg-card pl-12 pr-4 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" /></div></div>
        <div role="group" aria-label="Filter learning areas" className="mt-7 flex flex-wrap gap-2">{learningAreas.map(item => <button key={item.key} type="button" aria-pressed={area.key === item.key} onClick={() => updateFilter('area', item.key)} className={`min-h-11 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${area.key === item.key ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:bg-accent'}`}>{item.label}</button>)}</div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2"><p id="home-course-results" role="status" aria-atomic="true" className="text-sm text-muted-foreground">{query || area.key !== 'all' ? `${matches.length} matching learning ${matches.length === 1 ? 'area' : 'areas'}` : 'Explore all learning areas'}</p>{hasFilters && <Button type="button" variant="ghost" onClick={clearSearch}>Clear learning filters</Button>}</div>
        <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-4">{matches.map(({title,caption,to,icon:Icon})=><Link to={to} key={to} className="group relative grid min-w-0 grid-cols-[1fr_auto] items-start gap-4 rounded-2xl border border-border/80 bg-card p-5 sm:p-6 transition-colors hover:border-success hover:bg-success/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="grid size-11 place-items-center rounded-xl bg-success/10 text-success"><Icon className="size-5" /></span><ArrowRight className="mt-1 size-4" /><div className="col-span-2 min-w-0"><LaunchPhaseBadge phase={routePhase(to)} className="mb-2" /><h3 className="font-bold leading-snug">{title}</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{caption}</p></div></Link>)}</div>
        {matches.length===0&&<div className="rounded-xl border p-8"><h3 className="font-bold">Let’s find the right option.</h3><p className="mt-2 text-muted-foreground">Try a broader subject or ask an adviser for guidance.</p><button onClick={clearSearch} className="mt-4 min-h-11 font-semibold underline">Show all learning areas</button></div>}
        <details ref={launchGuide} className="mt-8 rounded-xl border bg-secondary/20 px-4 sm:px-5"><summary className="min-h-11 cursor-pointer py-4 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">First courses and launch phases<span className="mt-1 block text-sm font-normal text-muted-foreground">January preparation is planned first. Later intakes require confirmed availability.</span></summary><div className="border-t py-5"><PhaseOneLaunch eyebrow="January 2027 plan · Phase 1" /></div></details>
        <div className="mt-6 flex flex-wrap gap-x-8 gap-y-2"><Link className="inline-flex min-h-11 items-center gap-2 font-semibold" to="/study">View the full course guide <ArrowRight className="size-4" /></Link><Link className="inline-flex min-h-11 items-center gap-2 font-semibold" to="/employer-learning">Learning for your team <ArrowRight className="size-4" /></Link></div>
      </div></section>
      <div id="internships" className="mx-auto max-w-7xl px-5 py-6 sm:px-8"><EmployerLogoBanner /></div>
      <section id="how-it-works" className="scroll-mt-28 border-y bg-secondary/40 py-14 sm:py-20"><div className="mx-auto max-w-7xl px-5 sm:px-8"><p className="text-xs font-bold uppercase tracking-widest text-success">02 / Know what happens next</p><h2 className="mt-3 text-3xl font-bold sm:text-4xl">A clear path from interest to learning.</h2><div className="mt-10 grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-8">{[
        ['Choose your course','Explore the subjects, skills and qualifications that fit your goals.'],
        ['Confirm the details','We’ll help you check eligibility, availability, fees and whether your course is online, in class or a mix of both.'],
        ['Start with a plan','Once enrolled, use your student portal for your timetable, available materials and learning support.'],
      ].map(([title,copy],i)=><article key={title} className="border-t border-border pt-5"><span className="text-sm font-bold text-success">0{i+1}</span><h3 className="mt-4 text-xl font-bold">{title}</h3><p className="mt-3 leading-relaxed text-muted-foreground">{copy}</p></article>)}</div></div></section>
      <section className="py-14 sm:py-20"><div className="mx-auto grid max-w-7xl grid-cols-[repeat(auto-fit,minmax(min(100%,25rem),1fr))] items-center gap-10 px-5 sm:px-8"><div className="min-w-0"><p className="text-xs font-bold uppercase tracking-widest text-success">03 / Keep learning simple</p><h2 className="mt-3 text-3xl font-bold sm:text-4xl">Your learning.<br />In one place.</h2><p className="mt-5 max-w-lg leading-relaxed text-muted-foreground">On your phone, tablet or computer, your student portal helps you find the next thing to do. Features and class delivery depend on your programme.</p><Button asChild className="mt-7"><Link to="/login">Sign in to your portal <ArrowRight /></Link></Button></div><div className="min-w-0 rounded-2xl border bg-card p-6 sm:p-8"><p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Inside your student portal</p>{[['Your classes','Check your timetable and join available live sessions.'],['Your study materials','Find the resources shared for your modules.'],['Your next steps','Keep track of coursework and ask for support.']].map(([title,copy])=><div key={title} className="flex flex-wrap gap-4 border-b py-6 last:border-0 last:pb-0"><CheckCircle2 className="mt-1 size-5 shrink-0 text-success" /><div className="min-w-0 flex-[1_1_12rem]"><h3 className="font-bold">{title}</h3><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{copy}</p></div></div>)}</div></div></section>
      <section aria-labelledby="home-support-title" className="border-t bg-secondary/25 py-14 sm:py-20"><div className="mx-auto max-w-7xl px-5 sm:px-8"><p className="text-xs font-bold uppercase tracking-widest text-success">04 / Support for your next step</p><h2 id="home-support-title" className="mt-3 text-3xl font-bold sm:text-4xl">Make a confident choice.</h2><p className="mt-4 max-w-2xl leading-relaxed text-muted-foreground">Returning to study, planning a career change or exploring university? Get the details that matter before you apply.</p><div className="mt-8 grid grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))] gap-4">{[
        {title:'Understand your study route',copy:'Compare qualifications, entry requirements and progression options. University entry depends on the receiving institution.',to:'/university-progression',label:'Explore progression'},
        {title:'Discuss fees and support',copy:'Ask about your course fees and circumstance-based Foundation support. Reduced or fully funded places depend on eligibility and available funding.',to:'/scholarships',label:'Explore Foundation support'},
        {title:'Speak to a real adviser',copy:'Discuss the next intake, course delivery and the support you may need before making your decision.',to:'/contact',label:'Talk to an adviser'},
      ].map(item=><article key={item.to} className="flex flex-col rounded-2xl border bg-card p-6"><h3 className="text-xl font-bold">{item.title}</h3><p className="mb-6 mt-3 text-sm leading-relaxed text-muted-foreground">{item.copy}</p><Link to={item.to} className="mt-auto inline-flex min-h-11 items-center gap-2 font-semibold text-success underline-offset-4 hover:underline">{item.label}<ArrowRight className="size-4"/></Link></article>)}</div></div></section>
      <section className="bg-primary py-14 text-primary-foreground"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-5 sm:px-8"><div className="min-w-0 flex-[1_1_24rem]"><h2 className="text-3xl font-bold">Not sure where to start?</h2><p className="mt-3 max-w-xl text-primary-foreground/80">Tell us your goals. We’ll help you understand your options and choose your next step.</p></div><Button size="lg" variant="secondary" asChild className="h-auto min-h-12"><Link to="/contact">Talk to an adviser <ArrowRight /></Link></Button></div></section>
    </main><PublicFooter />
  </div>;
}
