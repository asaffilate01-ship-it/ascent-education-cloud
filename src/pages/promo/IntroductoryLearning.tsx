import {useState,useEffect} from 'react';
import {familySummary,validateChoice} from '@/lib/schoolPlanner';
import {Link,useLocation,useNavigate,useNavigationType,useSearchParams} from 'react-router-dom';
import {ArrowRight,CalendarDays,MapPin,Monitor,BookOpen} from 'lucide-react';
import PublicNav from '@/components/PublicNav';
import PublicFooter from '@/components/PublicFooter';
import Seo from '@/components/Seo';
import {Button} from '@/components/ui/button';
import {acquisitionChannels} from '@/lib/januaryCampaign';
import {feeOptions,feeProgramme,feeProgrammes,type FeeProgramme} from '@/lib/januaryFees';
import {introductoryCourseOption,introductoryEnquiryUrl,introductoryWindows,introductoryLandingUrl,introductoryDraft,type IntroductoryKind,type IntroductoryDraft} from '@/lib/introductoryLearning';
import {consultationDateBounds,normaliseConsultationDate} from '@/lib/consultationRequest';
export default function IntroductoryLearning({kind}:{kind:IntroductoryKind}){
 return <RequestForm key={kind} kind={kind}/>;
}
function RequestForm({kind}:{kind:IntroductoryKind}){
 const visit=kind==='visit';
 const [params]=useSearchParams();
 const location=useLocation(),navigate=useNavigate();
 const programme=feeProgramme(params.get('programme'))||'tuition';
 const course=visit?undefined:introductoryCourseOption(programme,params.get('intro_course'));
 const mode=visit||params.get('mode')==='centre'?'centre':'online';
 const family=programme==='tuition'?validateChoice(location.state?.family,course?.id):undefined;
 const navigationType=useNavigationType();
 // Immediate edits must not wait for a concurrent router transition.
 const [draft,setDraft]=useState(()=>introductoryDraft(location.state));
 useEffect(()=>{if(navigationType==='POP')setDraft(introductoryDraft(location.state))},[navigationType,location.key,location.state]);
 const {introductoryWindow:window,introductoryDate:date}=draft;
 const bounds=consultationDateBounds();
 const dateValid=!date||!!normaliseConsultationDate(date);
 const channel=acquisitionChannels.find(c=>c===params.get('channel'));
 const market=visit||mode==='centre'||params.get('market')==='jhelum'?'jhelum':'pakistan';
 function updatePublic(nextProgramme:FeeProgramme,nextMode:'online'|'centre',nextCourse=nextProgramme===programme?course?.id:undefined){
  navigate(introductoryLandingUrl(kind,nextProgramme,market,nextMode,channel,nextCourse)+location.hash,{replace:true,state:{...draft,family:nextProgramme===programme&&nextCourse===course?.id?family:undefined}});
 }
 function updateDraft(change:Partial<IntroductoryDraft>){
  const next=introductoryDraft({...draft,...change});
  setDraft(next);
  navigate({pathname:location.pathname,search:location.search,hash:location.hash},{replace:true,state:{...next,family}});
 }
 const title=visit?'Request a visit to UniPathway Jhelum':'Try an introductory lesson';
 const enquiry=introductoryEnquiryUrl(kind,programme,market,mode,window,channel,course?.id);
 return <div className="public-site min-h-dvh bg-background text-foreground">
  <Seo title={title+' | UniPathway'} description={visit?'Ask about an open day or centre visit at 10 Civil Lines, Jhelum.':'Ask about a free introductory tuition, IELTS, ACCA or technology lesson online in Pakistan or in Jhelum.'} canonical={visit?'/jhelum/open-day':'/free-trial'}/>
  <PublicNav/>
  <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-8 sm:py-12">
   <header className="rounded-3xl bg-primary p-6 text-primary-foreground sm:p-10">
    <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest"><CalendarDays aria-hidden="true" className="size-5"/> January 2027 · {visit?'Jhelum':'Online or Jhelum'}</p>
    <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">{title}</h1>
    <p className="mt-4 max-w-2xl leading-relaxed">{visit?'Ask to meet the admissions team, learn about the centre and discuss your course choices at 10 Civil Lines, Jhelum.':'Ask about a free introductory lesson before deciding whether to enrol. Explore tuition, IELTS, ACCA or technology with the admissions team.'}</p>
   </header>
   <div className="grid gap-5 lg:grid-cols-2">
    <section aria-labelledby="intro-preferences" className="min-w-0 rounded-2xl border bg-card p-5 sm:p-7">
     <h2 id="intro-preferences" className="text-xl font-bold">Your preferences</h2>
     <div className="mt-5 space-y-4">
      <div className="min-w-0"><label htmlFor="intro-programme" className="block text-sm font-semibold">Programme</label><select id="intro-programme" value={programme} onChange={e=>{const selected=feeProgramme(e.target.value);if(selected)updatePublic(selected,mode);}} className="mt-2 block min-h-12 w-full rounded-lg border bg-background px-3 text-base">{feeProgrammes.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></div>
      {!visit&&<div className="min-w-0"><label htmlFor="intro-course" className="block text-sm font-semibold">Course interest (optional)</label><select id="intro-course" value={course?.id||''} onChange={e=>updatePublic(programme,mode,e.target.value)} className="mt-2 block min-h-12 w-full rounded-lg border bg-background px-3 text-base"><option value="">Help me choose</option>{feeOptions[programme].map(option=><option key={option.id} value={option.id}>{option.label}</option>)}</select></div>}
      {visit?<p className="flex gap-2 text-sm font-medium"><MapPin className="size-5 text-success" aria-hidden="true"/> In person at 10 Civil Lines, Jhelum</p>:<fieldset><legend className="mb-2 text-sm font-semibold">Preferred lesson format</legend><div className="flex flex-wrap gap-2"><Button type="button" variant={mode==='online'?'default':'outline'} aria-pressed={mode==='online'} className="min-h-11 whitespace-normal" onClick={()=>updatePublic(programme,'online')}><Monitor aria-hidden="true" className="mr-2 size-4"/> Online</Button><Button type="button" variant={mode==='centre'?'default':'outline'} aria-pressed={mode==='centre'} className="min-h-11 whitespace-normal" onClick={()=>updatePublic(programme,'centre')}><MapPin aria-hidden="true" className="mr-2 size-4"/> In Jhelum</Button></div></fieldset>}
      <div className="min-w-0"><label htmlFor="intro-window" className="block text-sm font-semibold">Preferred time window</label><select id="intro-window" value={window} onChange={e=>{const selected=introductoryWindows.find(w=>w.id===e.target.value);if(selected)updateDraft({introductoryWindow:selected.id});}} className="mt-2 block min-h-12 w-full rounded-lg border bg-background px-3 text-base">{introductoryWindows.map(w=><option key={w.id} value={w.id}>{w.label}</option>)}</select></div>
      <div className="min-w-0"><label htmlFor="intro-date" className="block text-sm font-semibold">Preferred date (optional)</label><input id="intro-date" type="date" value={date} min={bounds.min} max={bounds.max} onChange={e=>updateDraft({introductoryDate:e.target.value})} aria-invalid={!dateValid} aria-describedby="intro-date-help" className="mt-2 block min-h-12 w-full min-w-0 rounded-lg border bg-background px-3 text-base"/></div>
      <p id="intro-date-help" className="text-xs text-muted-foreground">Pakistan calendar date, from today to 90 days ahead. Leave blank if flexible.</p>{!dateValid&&<p role="alert" className="text-sm text-destructive">Choose a valid preferred date or leave it blank.</p>}
     </div>
     {date&&<Button type="button" variant="outline" className="mt-3 min-h-11" onClick={()=>updateDraft({introductoryDate:''})}>Clear preferred date</Button>}
     <p className="mt-4 text-sm text-muted-foreground">Course and format choices can be shared; your preferred date stays in this browser history entry and is not included in the page link. No contact details are collected here.</p>
     <p className="mt-4 text-sm text-muted-foreground">Preferences are not available slots. Admissions must confirm the date, time, delivery, any conditions and availability.</p>
     {family&&<p className="mt-3 rounded-xl bg-secondary p-3 text-sm">{familySummary(family,mode)}</p>}
     {dateValid?<Button asChild className="mt-5 w-full sm:w-auto"><Link to={enquiry.replace(/^\/contact\?/,'/tenant/unipathway/contact?')} state={{introductoryDate:date,family}}>Review enquiry <ArrowRight className="ml-2 size-4" aria-hidden="true"/></Link></Button>:<Button className="mt-5 w-full sm:w-auto" disabled>Review enquiry</Button>}
    </section>
    <section className="min-w-0 rounded-2xl border bg-card p-5 sm:p-7">
     <h2 className="flex gap-2 text-xl font-bold"><BookOpen aria-hidden="true" className="size-5 text-success"/> What happens next</h2>
     <ol className="mt-5 space-y-4 text-sm">{[
      'Choose a programme and preferred time window.',
      'Review the enquiry and supply your contact details using the existing admissions form.',
      'Admissions checks tutor or centre availability and contacts you to confirm next steps.',
      'Decide whether to enrol once the course details, fees and timetable are confirmed.',
     ].map((item,i)=><li key={item} className="flex gap-3"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-secondary font-bold">{i+1}</span><span className="pt-1">{item}</span></li>)}</ol>
     <div className="mt-6 border-t pt-4"><h3 className="font-semibold">Your request at a glance</h3><dl className="mt-3 space-y-2 text-sm"><div><dt className="text-xs text-muted-foreground">Programme</dt><dd className="font-medium break-words">{feeProgrammes.find(p=>p.id===programme)?.label}</dd></div>{course&&<div><dt className="text-xs text-muted-foreground">Course interest</dt><dd className="font-medium break-words">{course.label}</dd></div>}<div><dt className="text-xs text-muted-foreground">Delivery</dt><dd>{mode==='centre'?'In Jhelum':'Online'}</dd></div><div><dt className="text-xs text-muted-foreground">Preferred time</dt><dd>{introductoryWindows.find(w=>w.id===window)?.label}</dd></div><div><dt className="text-xs text-muted-foreground">Preferred date · Pakistan time</dt><dd>{date?(dateValid?date:'Choose a valid date'):'Flexible'}</dd></div></dl></div>
     <p className="mt-6 rounded-lg border bg-secondary/30 p-3 text-sm text-muted-foreground">For school-age learners, a parent or guardian should make the enquiry. Do not include identity documents or other sensitive information. No session or place is booked by this page.</p>
     <div className="mt-4 flex flex-wrap gap-4"><Link className="inline-flex min-h-11 items-center font-semibold underline" to={introductoryLandingUrl(visit?'trial':'visit',programme,market,mode,channel)}>{visit?'Request an introductory lesson':'Request a Jhelum centre visit'}</Link><Link className="inline-flex min-h-11 items-center font-semibold underline" to={'/fees?'+new URLSearchParams({programme,market,mode,...(course?{option:course.id}:{}),...(channel?{channel}:{})})}>Compare course fees</Link></div>
    </section>
   </div>
  </main><PublicFooter/>
 </div>;
}
