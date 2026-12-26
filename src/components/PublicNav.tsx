import {matchesLocalSearch} from '@/lib/localSearch';
import WhatsAppWidget from '@/components/WhatsAppWidget';
import SocialIcons from '@/components/SocialIcons';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, BookOpen, BriefcaseBusiness, ChevronDown, Globe2, GraduationCap, Menu, School, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import BrandLogo from '@/components/BrandLogo';
import PublicBottomNav from '@/components/PublicBottomNav';
import { cn } from '@/lib/utils';
import { routePhase } from '@/lib/launchPhases';
import { schoolRoutes, teachingSchools } from '@/lib/schoolRoutes';
import { Monitor, ChartColumn, Calculator, HeartHandshake, Map, Utensils, Plane, Ruler, Palette, Flower2, Languages, Atom } from 'lucide-react';
import { isMobileTabActive } from '@/lib/mobileTabRoutes';

const acquisitionLinks=[
  {label:'Study with us',detail:'Ask admissions about courses, tuition and study options',to:'/study-with-us',icon:GraduationCap},
  {label:'Online across Pakistan',detail:'Online tuition, IELTS, ACCA and technology programmes',to:'/online',icon:Globe2},
  {label:'Jhelum centre',detail:'In-class and online learning at 10 Civil Lines',to:'/jhelum',icon:School},
  {label:'Compare course fees',detail:'Monthly tuition and short-course fee guide',to:'/fees',icon:BookOpen},
  {label:'January family planner',detail:'Compare fees and request trials for each learner',to:'/january',icon:School},
  {label:'Introductory lesson request',detail:'Ask about a free trial lesson before enrolling',to:'/free-trial',icon:GraduationCap},
  {label:'Centre visit request',detail:'Ask about a Jhelum open day or visit',to:'/jhelum/open-day',icon:School},
];

export const studyLinks = [
  { label: 'Browse schools', detail: 'Technology, business, finance, health, aviation, travel, hospitality, creative arts, languages, construction, beauty and STEM tuition', to: '/schools', icon: School },
  { label: 'Find courses & fees', detail: 'Parents and students · Register interest in courses or tuition', to: '/find-a-course', icon: BookOpen },
  ...acquisitionLinks,
  {label:'School tuition planner',detail:'Choose a board, subjects and a monthly budget',to:'/tuition/plan',icon:School},
  {label:'Programme guides',detail:'Download prospectuses for families and teaching applicants',to:'/prospectus',icon:BookOpen},
  { label: 'Complete Education Centre', detail: 'Pakistan board exams, O/A Levels, global languages, professional certification, care, beauty and UK diplomas', to: '/education-centre', icon: GraduationCap },
  { label: 'All study options', detail: 'Live online / in-centre tuition, qualifications, digital skills, finance and more', to: '/study', icon: BookOpen },
  { label: 'European country explorer', detail: 'All EU university destinations with language and study preparation', to: '/europe', icon: Globe2 },
  { label: 'UniPathway Foundation', detail: 'Reduced or fully funded fees, talent and financial need, employer co-funding', to: '/scholarships', icon: GraduationCap },
  { label: 'School partnerships', detail: 'Tuition support, referrals and optional school software', to: '/school-partners', icon: School },
  { label: 'Study in Pakistan', detail: 'HEC universities, local degree progression and study guidance', to: '/pakistan', icon: School },
  { label: 'Women’s Beauty & Aesthetics', detail: 'CIBTAC, VTCT Skills guidance, salon skills and CPD training', to: '/beauty-aesthetics', icon: GraduationCap },
  { label: 'Art, Crafts & Sewing', detail: 'Fine art, sewing, tailoring, embroidery, ceramics and selling handmade products', to: '/creative-crafts', icon: BookOpen },

  { label: 'UK & international qualifications', detail: 'OTHM, Qualifi, ATHE, Pearson BTEC NCFE, Highfield and VTCT Skills guidance', to: '/qualifications', icon: GraduationCap },
  { label: 'University progression directory', detail: 'OTHM and Qualifi named university routes with in-site guidance', to: '/university-progression', icon: GraduationCap },
  { label: 'Classes 9–12 tuition', detail: 'Pakistan boards, IGCSE, O/A Level: sciences, maths, English, tech, commerce', to: '/tuition', icon: School },
  { label: 'IELTS preparation', detail: 'Academic and General Training practice', to: '/ielts-preparation', icon: BookOpen },
  { label: 'German language courses', detail: 'A1–C1, Goethe, TestDaF, telc and DSH preparation', to: '/german-preparation', icon: BookOpen },
  { label: 'Technology & certification prep', detail: 'AI courses; Microsoft, AWS and Cisco certification prep', to: '/tech-academy', icon: BookOpen },
  { label: 'ACCA & AAT preparation', detail: 'ACCA preparation, accountancy and professional finance', to: '/finance-academy', icon: GraduationCap },
  { label: 'Quantity surveying courses', detail: 'Assistant QS, take-off, BOQ, estimating, procurement, contracts, digital and retrofit cost management', to: '/quantity-surveying', icon: BriefcaseBusiness },
  { label: 'Quantminster Academy', detail: 'Financial markets, forex, investment banking, risk and quantitative finance', to: '/trading-academy', icon: GraduationCap },
  { label: 'Workforce development', detail: 'Skills needs, employer cohorts, education partnerships and funding feasibility', to: '/workforce-development', icon: BriefcaseBusiness },
  { label: 'Employer learning', detail: 'Skills for teams and organisations', to: '/employer-learning', icon: BriefcaseBusiness },
  { label: 'Education consultancy', detail: 'Universities, admissions, counselling and career guidance', to: '/pathways', icon: Globe2 },
  { label: 'Pakistan funded skills', detail: 'PSDF, PITB e-Rozgaar, WDD SEHR and NAVTTC', to: '/funded-courses', icon: BriefcaseBusiness },
  { label: 'Pakistan careers & internships', detail: 'Planned employer partnerships and practical placements', to: '/careers', icon: BriefcaseBusiness },
  { label: 'Jobs & opportunities', detail: 'Student vacancies, employers and independent job search', to: '/jobs', icon: BriefcaseBusiness },
  { label: 'Teach with UniPathway', detail: 'Tutor and lecturer applications', to: '/teach-with-us', icon: BriefcaseBusiness },
  { label: 'Overseas student support', detail: 'Accommodation, banking, work and graduate guidance', to: '/student-support', icon: Globe2 },
];

export const destinationLinks = [
  { label: 'International study & visa guidance', detail: 'Country guides and official immigration links for applicants from Pakistan', to: '/international-study' },
  { label: 'Request a consultation', detail: 'Prepare study preferences and request an adviser meeting', to: '/consultation' },
  { label: 'All overseas destinations', detail: 'Explore university progression beyond Pakistan', to: '/pathways' },
  { label: 'Europe — all EU countries', detail: 'EU study destinations, universities, languages and training', to: '/europe' },
  { label: 'University progression directory', detail: 'Named OTHM and Qualifi university routes', to: '/university-progression' },
  { label: 'United Kingdom', detail: 'UK admissions and progression', to: '/uk' },
  { label: 'Germany', detail: 'German study options and pathways', to: '/germany' },
  { label: 'United States', detail: 'U.S. universities, English and career guidance', to: '/usa' },
  { label: 'Australia', detail: 'Universities, VET, CRICOS and English requirements', to: '/australia' },
  { label: 'Canada', detail: 'English/French study routes and university options', to: '/canada' },
];

const subjects = [
  ['technology', Monitor, 'Computing · AI · tech prep'],
  ['business', ChartColumn, 'Management · enterprise'],
  ['finance', Calculator, 'ACCA · AAT · Quantminster'],
  ['health', HeartHandshake, 'Health · social care'],
  ['travel', Map, 'Tourism · travel planning'],
  ['hospitality', Utensils, 'Hotels · food service'],
  ['aviation', Plane, 'IATA · PCAA information'],
  ['construction', Ruler, 'Estimating · surveying'],
  ['creative', Palette, 'Art · crafts · sewing'],
  ['beauty', Flower2, 'Beauty · salon skills'],
  ['languages', Languages, 'IELTS · German · English'],
  ['tuition', Atom, 'Classes 9–12 · O/A Levels'],
] as const;
const schoolLinks = subjects.map(([slug, icon, detail]) => {
  const school = teachingSchools.find(s => s.slug === slug)!;
  return { label: school.title.replace('School of ', ''), icon, detail, to: `/schools/${slug}` };
});
const options = [...schoolLinks, ...studyLinks];
const shortcut = 'flex min-h-11 items-center rounded-xl bg-secondary px-3 py-2 text-sm font-semibold hover:bg-primary hover:text-primary-foreground';

function CourseDirectory({ query }: { query: string }) {
  const links = query.trim() ? searchOptions(query) : schoolLinks;
  return <>
    {!query.trim() && <div className="my-3 flex flex-wrap gap-2">
      <Link className={shortcut} to="/study">All courses</Link>
      <Link className={shortcut} to="/schools">Browse schools</Link>
      <Link className={shortcut} to="/find-a-course">Find courses & fees</Link>
      <Link className={shortcut} to="/qualifications">Qualifications</Link>
      <Link className={shortcut} to="/scholarships">Scholarships</Link>
    </div>}
    <div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
      {links.map(({ label, detail, to, icon: Icon }) => <Link key={to} to={to}
        className="flex min-w-0 items-center gap-3 rounded-xl p-2 hover:bg-secondary focus-visible:ring-2">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-success/10 text-success"><Icon aria-hidden="true" size={20}/></span>
        <span className="min-w-0 text-sm font-bold">{label}
          {routePhase(to)===2 && <span className="ml-1 text-xs">Coming soon</span>}
          <span className="block text-xs font-normal text-muted-foreground">{detail}</span>
        </span>
      </Link>)}
    </div>
    {!query.trim() && <div className="mt-3 flex flex-wrap gap-x-5 border-t text-sm font-medium">
      {studyLinks.filter(l=>['/ielts-preparation','/tuition','/tech-academy','/finance-academy','/trading-academy','/university-progression'].includes(l.to)).map(l=>
        <Link key={l.to} to={l.to} className="inline-flex min-h-11 items-center hover:underline">{l.label}{routePhase(l.to)===2?' · Coming soon':''}</Link>)}
    </div>}
    {!query.trim() && <section className="mb-6 space-y-2" aria-label="Enrolment shortcuts"><h2 className="text-sm font-bold">Start learning</h2><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{acquisitionLinks.map(({label,to,icon:Icon})=><Link key={to} to={to} className="flex min-h-12 min-w-0 items-center gap-2 rounded-xl border bg-card px-3 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"><Icon aria-hidden="true" className="size-4 shrink-0 text-success"/><span className="min-w-0 flex-1 break-words">{label}</span><ArrowRight aria-hidden="true" className="size-4 shrink-0"/></Link>)}</div></section>}
  </>;
}
function searchOptions(query:string) {
  return options.filter(link => matchesLocalSearch(link.label+' '+link.detail, query));
}
const linkCls = (active: boolean) => cn('relative inline-flex min-h-11 items-center rounded-full px-1.5 py-2 xl:px-2 text-sm font-semibold transition-colors', active ? 'bg-primary/5 text-primary' : 'text-foreground/80 hover:bg-accent hover:text-foreground');

export default function PublicNav() {
  const headerRef = useRef<HTMLElement>(null);
  const mobileTrigger = useRef<HTMLButtonElement>(null);
  const coursesTrigger = useRef<HTMLButtonElement>(null);
  const destinationsTrigger = useRef<HTMLButtonElement>(null);
  const [courseQuery, setCourseQuery] = useState('');
  const [open, setOpen] = useState(false);
  const matchingCourses = searchOptions(courseQuery);
  const [studyOpen, setStudyOpen] = useState(false);
  const [destinationsOpen, setDestinationsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { pathname, key: locationKey } = useLocation();
  // Campaign pages already have dedicated contact actions. Keep admissions off tutor forms.
  const teaching = /^\/teach-with-us(?:\/apply)?\/?$/.test(pathname);
  const studying = /^\/study-with-us\/?$/.test(pathname);
  const school = schoolRoutes.find(s => pathname.split('/').slice(0,3).join('/') === '/schools/' + s.slug);
  const studyPath = '/study-with-us' + (school ? '?school=' + school.slug : '');
  const directContact = /^\/(schools|tenant\/unipathway\/courses)\/?$/.test(pathname) || teaching || studying || pathname.startsWith('/tuition/') || pathname==='/prospectus' || /^\/(?:(?:jhelum|online)(?:\/(?:tuition|ielts|acca|technology))?)\/?$/.test(pathname);
  const courseSection = !studying && !teaching && isMobileTabActive('/study', pathname);
  const abroadSection = isMobileTabActive('/international-study', pathname);
  // Selecting a link to this same path still completes the navigation task.
  // Router keys also change for query/hash navigation and same-path links.
  useEffect(() => { setOpen(false); setStudyOpen(false); setDestinationsOpen(false); setCourseQuery(''); }, [locationKey]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll(); window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    if(!open)return;
    const previous=document.body.style.overflow;
    document.body.style.overflow='hidden';
    return ()=>{document.body.style.overflow=previous;};
  },[open]);
  useEffect(()=>{
    const media=window.matchMedia('(min-width: 1024px)');
    const resize=()=>{setOpen(false);setStudyOpen(false);setDestinationsOpen(false);setCourseQuery('');};
    media.addEventListener?.('change',resize);
    return()=>media.removeEventListener?.('change',resize);
  },[]);

  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') { const trigger = open ? mobileTrigger : studyOpen ? coursesTrigger : destinationsOpen ? destinationsTrigger : null; setOpen(false); setStudyOpen(false); setDestinationsOpen(false); trigger?.current?.focus(); } };
    const outside = (event: Event) => { if (!headerRef.current?.contains(event.target as Node)) { setStudyOpen(false); setDestinationsOpen(false); } };
    document.addEventListener('keydown', close);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => { document.removeEventListener('keydown', close); document.removeEventListener('pointerdown', outside); document.removeEventListener('focusin', outside); };
  }, [open, studyOpen, destinationsOpen]);
  useEffect(() => {
    if (!open) return;
    const containFocus = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const controls = Array.from(headerRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input, summary') || []).filter(el => el.getClientRects().length > 0);
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', containFocus);
    return () => document.removeEventListener('keydown', containFocus);
  }, [open]);
  return <>{!open && !directContact && <WhatsAppWidget />}{!open && <PublicBottomNav />}<header ref={headerRef} className={cn('sticky top-0 z-50 border-b bg-background/85 backdrop-blur-xl transition-shadow', scrolled ? 'border-border shadow-surface-lg' : 'border-transparent')}>
    <div className="relative mx-auto flex min-h-16 max-w-7xl flex-wrap items-center justify-between gap-x-[6px] lg:gap-x-2 xl:gap-x-3 gap-y-2 px-2 min-[375px]:px-3 py-2 sm:min-h-20 sm:px-8 lg:px-4 xl:px-5">
      <Link to="/" aria-label="UniPathway home" className="min-w-0 flex-1 basis-0 lg:flex-none lg:basis-auto">{!teaching && <BrandLogo compact className="h-11 min-[390px]:hidden" />}<BrandLogo className={cn("h-11 max-w-full object-left lg:h-10 xl:h-12", !teaching && "hidden min-[390px]:block")} /></Link>
      <nav aria-label="Main navigation" className="hidden min-w-0 max-w-full flex-wrap items-center gap-0 xl:gap-1 lg:flex">
        <Link to="/schools" className={cn(linkCls(pathname.startsWith("/schools")), "hidden xl:inline-flex")}>Schools</Link>
        <div>
          <button ref={coursesTrigger} type="button" aria-expanded={studyOpen} aria-current={courseSection ? 'location' : undefined} aria-controls="desktop-course-navigation" onClick={() => { setStudyOpen(!studyOpen); setDestinationsOpen(false); setCourseQuery(''); }} className={cn(linkCls(studyOpen || courseSection), 'inline-flex items-center gap-1')}>Courses <ChevronDown aria-hidden="true" className={cn('size-4 transition-transform', studyOpen && 'rotate-180')} /></button>
          {studyOpen && <div id="desktop-course-navigation" role="region" aria-label="Course options" className="absolute inset-x-4 top-full mx-auto max-h-[min(82dvh,40rem,calc(100dvh_-_100%_-_8px))] overflow-y-auto w-[946px] max-w-[calc(100%_-_2rem)] pt-3 animate-in fade-in-0 slide-in-from-top-1 motion-reduce:animate-none"><div className="flex flex-wrap rounded-2xl border border-border bg-card shadow-surface-xl">
            <div className="min-w-0 flex-[3_1_30rem] p-4"><label className="block text-sm font-semibold" htmlFor="desktop-course-search">Search course options</label><input id="desktop-course-search" type="search" maxLength={120} value={courseQuery} onChange={e=>setCourseQuery(e.target.value)} placeholder="Search courses and services" className="mt-2 min-h-11 w-full min-w-0 rounded-lg border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"/><div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"><span role="status">{courseQuery.trim()?matchingCourses.length+" matching options":"Explore all 12 schools"}</span>{courseQuery.trim()&&<button type="button" className="min-h-11 underline" onClick={()=>{setCourseQuery('');document.getElementById('desktop-course-search')?.focus();}}>Clear course options</button>}</div>{courseQuery.trim()&&!matchingCourses.length&&<p className="p-3 text-sm">No matching course options. Try another search or ask an adviser.</p>}<CourseDirectory query={courseQuery}/></div>



          </div></div>}
        </div>
        <div>
          <button ref={destinationsTrigger} type="button" aria-expanded={destinationsOpen} aria-current={abroadSection ? 'location' : undefined} aria-controls="desktop-destination-navigation" onClick={() => { setDestinationsOpen(!destinationsOpen); setStudyOpen(false); setCourseQuery(''); }} className={cn(linkCls(destinationsOpen || abroadSection), 'inline-flex items-center gap-1')}>Study Abroad <ChevronDown aria-hidden="true" className={cn('size-4 transition-transform', destinationsOpen && 'rotate-180')} /></button>
          {destinationsOpen && <div id="desktop-destination-navigation" role="region" aria-label="Study abroad options" className="absolute inset-x-4 top-full mx-auto max-h-[min(60dvh,40rem,calc(100dvh_-_100%_-_8px))] overflow-y-auto w-[500px] max-w-[calc(100%_-_2rem)] pt-3 animate-in fade-in-0 slide-in-from-top-1 motion-reduce:animate-none"><div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-1 rounded-2xl border border-border bg-card p-3 shadow-surface-xl">
            {destinationLinks.map(({ label, detail, to }) => <Link key={to} to={to} className="min-w-0 rounded-xl p-3 transition-colors hover:bg-secondary [overflow-wrap:anywhere]"><span className="block text-sm font-bold text-foreground">{label}</span><span className="mt-0.5 block text-xs text-muted-foreground">{detail}</span></Link>)}
          </div></div>}
        </div>
        <Link to={studyPath} aria-current={studying?'page':undefined} className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-bold bg-[#1455bd] text-white hover:bg-[#103f91] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary">Study with us</Link>
        <Link to="/teach-with-us" aria-current={teaching?'location':undefined} className="inline-flex min-h-11 items-center rounded-full bg-[#07543e] px-3 text-sm font-bold text-white hover:bg-[#063e32]">Teach with us</Link>
        <Link to="/jobs" aria-current={pathname === '/jobs' || pathname === '/careers' ? 'page' : undefined} className={linkCls(pathname === '/jobs' || pathname === '/careers')}>Careers</Link>
        <Link to="/about" aria-current={pathname === '/about' || pathname === '/tenant/unipathway/about' ? 'page' : undefined} className={linkCls(pathname === '/about' || pathname === '/tenant/unipathway/about')}>About</Link>
        <Link to="/contact" aria-current={pathname === '/contact' || pathname === '/tenant/unipathway/contact' ? 'page' : undefined} className={linkCls(pathname === '/contact' || pathname === '/tenant/unipathway/contact')}>Contact</Link>
      </nav>
      <div className="hidden items-center gap-2 lg:flex"><Button variant="ghost" className="rounded-full px-2 xl:px-4 font-semibold" asChild><Link to="/login">Sign in</Link></Button>{!teaching && <Button className="rounded-full px-3 xl:px-5 shadow-surface-lg" asChild><Link to="/apply">Apply now <ArrowRight /></Link></Button>}</div>
      {!teaching && <div className="grid max-w-[calc(100%_-_100px)] grid-cols-2 gap-[6px] text-center text-xs font-bold [overflow-wrap:anywhere] sm:text-sm lg:hidden">
        <Link to={studying ? '#study-enquiry' : studyPath} aria-current={studying ? 'page' : undefined}
          onClick={studying ? e=>{e.preventDefault();setOpen(false);document.getElementById('study-enquiry')?.focus();} : undefined}
          className="inline-flex min-h-11 items-center justify-center rounded-full px-[10px] bg-[#1455bd] text-white hover:bg-[#103f91] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary sm:px-4">Study with us</Link>
        <Link to="/teach-with-us" className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#07543e] px-[10px] text-white hover:bg-[#063e32] sm:px-4">Teach with us</Link>
      </div>}
      <Button ref={mobileTrigger} variant="outline" size="icon" className="size-[44px] shrink-0 rounded-full lg:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="mobile-public-navigation" onClick={() => {setOpen(!open);setCourseQuery('');}}>{open ? <X /> : <Menu />}</Button>
    </div>
    {open && <nav id="mobile-public-navigation" aria-label="Mobile navigation" className="h-[calc(100dvh-4rem)] overflow-y-auto border-t border-border bg-background px-4 pb-28 pt-4 animate-in fade-in-0 slide-in-from-top-2 sm:h-[calc(100dvh-5rem)] sm:px-8 lg:hidden">


      <label htmlFor="mobile-course-search" className="text-label">Find a course or service</label>
      <input id="mobile-course-search" type="search" maxLength={120} value={courseQuery} onChange={e => setCourseQuery(e.target.value)} placeholder="Try IELTS, tuition, technology…" className="mt-2 min-h-12 w-full rounded-xl border border-border bg-card px-4 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" />
      <p role="status" className="mt-2 text-xs text-muted-foreground">{courseQuery.trim() ? `${matchingCourses.length} matching options` : 'Explore all 12 schools'}</p>
      {courseQuery.trim() && matchingCourses.length === 0 && <p className="mt-3 text-sm">No matches. <button type="button" className="min-h-11 underline font-semibold" onClick={()=>{setCourseQuery('');document.getElementById('mobile-course-search')?.focus();}}>Clear course search</button> or <Link className="underline" to="/contact">Ask an adviser for help</Link>.</p>}
      <CourseDirectory query={courseQuery}/>

      <div className="mb-6 grid grid-cols-2 gap-2">{[['Study with us',studyPath],['International study & visa guidance','/international-study'],['Request a consultation','/consultation'],['Contact admissions','/contact'],['Jobs & careers','/jobs'],['Teach with us','/teach-with-us'],['About UniPathway','/about'],['Student sign in','/login']].map(([label,to])=><Link key={to} to={to} className={`flex min-h-12 min-w-0 items-center rounded-xl border px-3 py-2 text-sm font-semibold [overflow-wrap:anywhere] ${to===studyPath?"bg-[#1455bd] text-white hover:bg-[#103f91] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary":to==="/teach-with-us"?"bg-[#07543e] text-white":"bg-card"}`}>{label}</Link>)}</div>
      <details className="mt-6 rounded-xl border p-4"><summary className="cursor-pointer py-2 font-semibold">Explore study-abroad destinations</summary>
      <div className="mt-3 flex flex-wrap gap-2">{destinationLinks.map(({ label, to }) => <Link key={to} to={to} className="inline-flex min-h-11 max-w-full items-center rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold [overflow-wrap:anywhere]">{label}</Link>)}</div>
      </details><div className="mt-7 grid grid-cols-2 gap-2">{[['Learning advice', '/blog'], ['Student admissions', '/apply']].map(([label, to]) => <Link key={to} to={to} className="rounded-2xl border border-border bg-card px-4 py-3 text-sm font-semibold">{label}</Link>)}</div>
      <div className="mt-5"><SocialIcons className="mt-3" /></div>
      {!teaching && <Button size="lg" className="mt-5 w-full rounded-full" asChild><Link to="/apply">Apply now <ArrowRight /></Link></Button>}
    </nav>}
  </header></>;
}
