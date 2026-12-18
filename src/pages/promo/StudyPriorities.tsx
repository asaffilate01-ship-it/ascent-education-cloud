import PublicHero from '@/components/PublicHero';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import PublicNav from '@/components/PublicNav';
import PublicFooter from '@/components/PublicFooter';
import Seo from '@/components/Seo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { programmePriorities, progressionDestinations } from '@/lib/programmePriorities';
import DeferredStudyCalculator from '@/components/promo/DeferredStudyCalculator';
import {matchesLocalSearch} from '@/lib/localSearch';
import LanguageAcademy from '@/components/tenant/LanguageAcademy';
import LaunchPhaseBadge from '@/components/launch/LaunchPhaseBadge';
import PhaseOneLaunch from '@/components/launch/PhaseOneLaunch';
import { byLaunchPhase, priorityPhase } from '@/lib/launchPhases';
import {feeProgramme,feeOptions,feeGuideSearchParams} from '@/lib/januaryFees';

// Only explicit planned fee areas link to the fee guide; no pricing inferred from a title.
export function studyFeeGuidePath(id:string,params:URLSearchParams){
  const key:Record<string,string>={tuition:'tuition',ielts:'ielts',accountancy:'acca',it:'technology'};
  const programme=feeProgramme(Object.hasOwn(key,id)?key[id]:undefined);
  if(!programme||priorityPhase(id)!==1)return null;
  const attribution=new URLSearchParams();
  for(const k of ['channel','market','utm_source','utm_medium','utm_campaign','utm_content','utm_term']){
    const v=params.get(k);if(v&&v.length<=120)attribution.set(k,v);
  }
  const next=feeGuideSearchParams(attribution,{programme,optionId:feeOptions[programme][0].id,mode:params.get('mode')==='centre'?'centre':'online',paperCode:''});
  return '/fees?'+next.toString();
}

export default function StudyPriorities() {
  const guideRef = useRef<HTMLDetailsElement>(null);
  const launchRef = useRef<HTMLDetailsElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const {hash} = useLocation();
  const [guideVisited, setGuideVisited] = useState(false);
  useEffect(() => {
    if (['#technology-training', '#accounting-finance', '#european-languages', '#study-costs'].includes(hash) && guideRef.current) {
      guideRef.current.open = true;
      setGuideVisited(true);
      document.getElementById(hash.slice(1))?.scrollIntoView({block:'start'});
    }
    if (['#phase-one', '#phase-one-title'].includes(hash) && launchRef.current) {
      launchRef.current.open = true;
      document.getElementById(hash.slice(1))?.scrollIntoView({block:'start'});
    }
  }, [hash]);
  const [params] = useSearchParams();
  const search = (params.get('q') || '').slice(0, 120);
  const categories = ['All', 'Phase 1 courses', 'Qualifications', 'Professional skills', 'School tuition', 'Languages', 'Funding', 'Careers & support'];
  const category = categories.includes(params.get('category') || '') ? params.get('category')! : 'All';
  const categoryFor = (id: string) => ['othm','qualifi'].includes(id) ? 'Qualifications' : ['beauty','accountancy','it','trading','qs'].includes(id) ? 'Professional skills' : id === 'tuition' ? 'School tuition' : ['ielts','german'].includes(id) ? 'Languages' : ['funded','international'].includes(id) ? 'Funding' : 'Careers & support';
  const commitFilters = (next: URLSearchParams, replace=false) => navigate({search:next.toString()?`?${next}`:'',hash},{replace,preventScrollReset:true});
  const updateFilter = (key: 'q'|'category', value: string) => {
    const next = new URLSearchParams(params), bounded = value.slice(0,120);
    if (key==='category' && !categories.includes(bounded)) return;
    if (bounded && (key==='q' || bounded!=='All')) next.set(key,bounded); else next.delete(key);
    commitFilters(next,key==='q');
  };
  const clearFilters = () => { const next = new URLSearchParams(params); next.delete('q'); next.delete('category'); commitFilters(next); searchRef.current?.focus(); };
  const hasFilters = params.has('q') || params.has('category');
  const visible = byLaunchPhase(programmePriorities.filter(p => (category === 'All' || (category === 'Phase 1 courses' ? priorityPhase(p.id) === 1 : categoryFor(p.id) === category)) && matchesLocalSearch(`${p.title} ${p.description}`,search)), p => priorityPhase(p.id));
  return <div className="public-site min-h-dvh bg-background [overflow-wrap:anywhere]"><Seo title="Study options — Qualifications, Accountancy & IT | UniPathway" description="Explore qualifications, IT training, subject tuition, IELTS, funded-course enquiries and international progression." canonical="/study" /><PublicNav />
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:space-y-8 sm:px-8 sm:py-10">
      <div className="[&_.public-hero>img]:hidden lg:[&_.public-hero>img]:block"><PublicHero topic="study" compact><h1 className="text-3xl font-bold sm:text-4xl">Find the right course for you.</h1><p className="mt-3 max-w-3xl text-sm text-muted-foreground sm:text-base">Find tuition, qualifications, languages and professional training. Choose a learning area or search a subject. Review the details, then ask admissions about fees, entry requirements and available dates.</p></PublicHero></div>

      <Button asChild className="h-auto min-h-12 whitespace-normal"><Link to="/find-a-course">Check fees and register interest <ArrowRight aria-hidden="true"/></Link></Button>
      <section id="study-options" aria-label="Find a study option" className="scroll-mt-24 space-y-4">
        <div className="space-y-4 rounded-2xl border bg-card p-4 sm:p-5">
          <label className="block text-sm font-semibold" htmlFor="study-search">Search subjects and training</label>
          <div className="relative"><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 size-5 text-muted-foreground"/><Input ref={searchRef} id="study-search" type="search" maxLength={120} aria-describedby="study-results" className="min-h-12 pl-10" value={search} onChange={e => updateFilter('q', e.target.value)} placeholder="Try chemistry, bookkeeping or IELTS" /></div>
          <div role="group" aria-label="Study categories" className="flex flex-wrap gap-2">{categories.map(c => <Button key={c} type="button" className="min-h-11 max-w-full rounded-lg" variant={category === c ? 'default' : 'outline'} aria-pressed={category === c} onClick={() => updateFilter('category', c)}>{c}</Button>)}</div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"><p id="study-results" role="status" aria-atomic="true" className="text-sm font-medium">{visible.length} matching options</p>{hasFilters&&<Button type="button" variant="ghost" className="min-h-11" onClick={clearFilters}>Clear filters</Button>}</div>
        </div>
        <details ref={launchRef} className="rounded-xl border bg-secondary/20 px-4 sm:px-5"><summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">First courses and launch phases<span className="mt-1 block text-sm font-normal text-muted-foreground">January preparation plans are listed first. Future qualifications require confirmed availability.</span></summary><div className="border-t pb-5 pt-5"><PhaseOneLaunch /></div></details>
        {!visible.length&&<div className="space-y-2 rounded-xl border bg-card p-5"><h2 className="font-semibold">No matching study options</h2><p className="text-sm text-muted-foreground">Try a broader subject or clear your filters. Admissions can help you compare the available routes.</p><Link className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4" to="/contact">Ask an adviser</Link></div>}
        <div className="grid gap-4 md:grid-cols-2">{visible.map(p=>{const fees=studyFeeGuidePath(p.id,params);return <article key={p.id} aria-labelledby={'study-option-'+p.id} className="flex min-w-0 flex-col rounded-2xl border bg-card p-4 sm:p-6">
          <div className="flex flex-wrap items-center gap-2"><p className="text-xs font-semibold text-muted-foreground">{categoryFor(p.id)}</p><LaunchPhaseBadge phase={priorityPhase(p.id)} /></div>
          <h2 id={'study-option-'+p.id} className="mt-3 text-lg font-bold sm:text-xl">{p.title}</h2><p className="mb-5 mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">{p.description}</p>
          {fees&&<p className="mb-3 text-xs leading-relaxed text-muted-foreground">Online and Jhelum classroom fee guidance · confirm dates, entry requirements and availability.</p>}
          <div className="mt-auto flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Button asChild variant="outline" className="min-h-11 w-full justify-between rounded-xl text-left sm:w-auto"><Link to={p.to} aria-label={'View course details: '+p.title}>View course details<ArrowRight aria-hidden="true" className="size-4 shrink-0"/></Link></Button>
            {fees&&<Button asChild variant="ghost" className="min-h-11 w-full justify-start rounded-xl text-left sm:w-auto"><Link to={fees} aria-label={'Compare indicative fees: '+p.title}>Compare indicative fees</Link></Button>}
          </div>
        </article>})}</div>
      </section>
<section className="flex flex-col justify-between gap-4 rounded-xl bg-primary p-6 text-primary-foreground sm:flex-row sm:items-center"><div><h2 className="text-xl font-bold">Need help choosing?</h2><p className="mt-2 text-sm text-primary-foreground/80">Tell us your goal and current level. Admissions can help you compare your options.</p></div><Button variant="secondary" asChild><Link to="/contact">Ask an adviser</Link></Button></section>
<details ref={guideRef} onToggle={event => {if (event.currentTarget.open) setGuideVisited(true);}} className="group rounded-xl border bg-card p-5"><summary className="cursor-pointer rounded-lg py-2 text-lg font-bold focus-visible:outline focus-visible:outline-2">More about delivery, languages and progression <span className="mt-1 block text-sm font-normal text-muted-foreground">Open this guide for programme details, study costs and residential learning.</span></summary><div className="mt-6 space-y-8">
<section className="grid gap-5 lg:grid-cols-2">
  <article id="technology-training" className="scroll-mt-24 rounded-xl border bg-card p-6"><h2 className="text-2xl font-bold">Technology and digital skills</h2><p className="mt-2 text-sm text-muted-foreground">Planned taught modules: AI and machine learning, Python/Django, software coding, cybersecurity fundamentals and Cyber Essentials awareness, networking, cloud computing, DevOps, digital marketing and data skills. Cyber Essentials is a UK organisational certification scheme, not itself a UniPathway student qualification.</p><Button className="mt-4" variant="outline" asChild><Link to="/tech-academy">Explore technology courses</Link></Button></article>
  <article id="accounting-finance" className="scroll-mt-24 rounded-xl border bg-card p-6"><h2 className="text-2xl font-bold">Accounting and finance academy</h2><p className="mt-2 text-sm text-muted-foreground">Bookkeeping, financial accounting, management accounting, corporate finance, taxation fundamentals, business administration and tutor-led preparation for IFA and ACCA examinations. Professional institute registration and exemptions are assessed separately.</p><Button className="mt-4" variant="outline" asChild><Link to="/finance-academy">Explore finance courses</Link></Button></article>
</section>
<section className="rounded-xl border bg-secondary/40 p-6"><h2 className="text-2xl font-bold">Qualifications, careers and international guidance</h2><p className="mt-2 text-sm text-muted-foreground">Review the proposed UK qualification titles, explore university progression from Pakistan, compare public-funded skills programmes, and prepare for internships and international study.</p><div className="mt-4 flex flex-wrap gap-3"><Button asChild><Link to="/qualifications">UK qualification list</Link></Button><Button asChild variant="outline"><Link to="/university-progression">University progression directory</Link></Button><Button asChild variant="outline"><Link to="/funded-courses">Pakistan funded skills</Link></Button><Button asChild variant="outline"><Link to="/student-support">Study abroad support</Link></Button><Button asChild variant="outline"><Link to="/europe">Explore EU study countries</Link></Button><Button asChild variant="outline"><Link to="/careers">Jobs and internships</Link></Button></div></section>

      <section className="rounded-xl border bg-secondary/40 p-6">
        <LaunchPhaseBadge phase={2} />
        <h2 className="mt-2 text-2xl font-bold">Women’s Beauty & Aesthetics Academy</h2>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">Explore ladies’ salon and beauty-therapy skills, make-up, skincare, nails and proposed CPD workshops. CIBTAC centre authorisation and individual qualification delivery rights are subject to approval.</p>
        <Button asChild className="mt-4"><Link to="/beauty-aesthetics">Explore Beauty Academy</Link></Button>
      </section>
      <section id="european-languages" className="space-y-8 scroll-mt-24">
        <h2 className="text-2xl font-bold">European Language Academy — Spanish, French and Italian</h2>
        <LaunchPhaseBadge phase={2} />
        <p className="text-muted-foreground">Explore A1–C1 learning and language preparation for universities in Spain, France and Italy. Spanish-language university programmes may require DELE, SIELE or other evidence approved by the institution. Language courses do not guarantee university admission.</p>
        <LanguageAcademy track="spanish" />
        <LanguageAcademy track="french" />
        <LanguageAcademy track="italian" />
      </section>
      <div id="study-costs" className="scroll-mt-24">{guideVisited && <DeferredStudyCalculator />}</div>
      <section className="rounded-md bg-secondary p-6"><h2 className="text-2xl font-bold">UK diplomas: online learning, connected in person</h2><p className="mt-3">The planned delivery model combines 24/7 online LMS access with two 14-day centre visits each academic year for applicable programmes. In-centre teaching includes lectures, workshops, coursework support, presentations, supervised activities and field trips.</p><p className="mt-3 text-muted-foreground">The residential offer is planned to include three daily meals and supervised, secure, separately managed male and female accommodation for eligible adult learners, alongside 72 scheduled teaching hours and three hours of optional individual support. Safety arrangements, accessibility, dates, accommodation, programme requirements and actual inclusions must be verified in the signed offer before booking.</p></section>
      <section className="rounded-md border p-6"><h2 className="text-2xl font-bold">24/7 online learning and student services</h2><p className="mt-3 text-muted-foreground">A single student workspace for registration, admissions, fees, academic calendars, timetables, classes, recordings, materials, coursework submission, tutor marking, feedback, assessment history and communications. STEMCoach access is intended to be included for verified active UniPathway learners, while non-students can enquire about separate international subscriptions. Live activation and entitlement checks remain subject to testing.</p><div className="mt-4 flex flex-wrap gap-3"><Button asChild variant="outline"><Link to="/tuition">Explore Classes 9–12 tuition</Link></Button><Button asChild variant="outline"><Link to="/ielts-preparation">IELTS preparation</Link></Button></div></section>
      <section><h2 className="text-2xl font-bold">University progression destinations</h2><div className="my-4 flex flex-wrap gap-3">{progressionDestinations.map(country => <span key={country} className="rounded-md border px-4 py-2">{country}</span>)}</div><p className="mb-4 text-muted-foreground">These are our target destinations. Admission, credit transfer and funding depend on the institution and verified route; a destination listing does not establish a university partnership.</p><Button asChild><Link to="/pathways">Explore progression guidance</Link></Button></section>
    </div></details></main><PublicFooter /></div>;
}
