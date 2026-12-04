import {useState} from 'react';
import {Link,useLocation,useSearchParams} from 'react-router-dom';
import {ArrowRight,CalendarDays,MapPin,Monitor,BookOpen} from 'lucide-react';
import PublicNav from '@/components/PublicNav';
import PublicFooter from '@/components/PublicFooter';
import Seo from '@/components/Seo';
import {Button} from '@/components/ui/button';
import {acquisitionChannels} from '@/lib/januaryCampaign';
import {feeProgramme,feeProgrammes,type FeeProgramme} from '@/lib/januaryFees';
import {introductoryEnquiryUrl,introductoryWindows,introductoryLandingUrl,introductoryDatePreference,type IntroductoryKind,type IntroductoryWindow} from '@/lib/introductoryLearning';
import {consultationDateBounds,normaliseConsultationDate} from '@/lib/consultationRequest';
export default function IntroductoryLearning({kind}:{kind:IntroductoryKind}){
 return <RequestForm key={kind} kind={kind}/>;
}
function RequestForm({kind}:{kind:IntroductoryKind}){
 const visit=kind==='visit';
 const [params]=useSearchParams();
 const {state}=useLocation();
 const [programme,setProgramme]=useState<FeeProgramme>(()=>feeProgramme(params.get('programme'))||'tuition');
 const [mode,setMode]=useState<'online'|'centre'>(()=>visit||params.get('mode')==='centre'?'centre':'online');
 const [window,setWindow]=useState<IntroductoryWindow>(()=>introductoryWindows.find(w=>w.id===state?.introductoryWindow)?.id||'flexible');
 const [date,setDate]=useState(()=>introductoryDatePreference(state));
 const bounds=consultationDateBounds();
 const dateValid=!date||!!normaliseConsultationDate(date);
 const channel=acquisitionChannels.find(c=>c===params.get('channel'));
 const market=visit||mode==='centre'||params.get('market')==='jhelum'?'jhelum':'pakistan';
 const title=visit?'Request a visit to UniPathway Jhelum':'Try an introductory lesson';
 const enquiry=introductoryEnquiryUrl(kind,programme,market,mode,window,channel);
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
      <label className="block text-sm font-semibold">Programme<select value={programme} onChange={e=>{const selected=feeProgramme(e.target.value);if(selected)setProgramme(selected);}} className="mt-2 block min-h-12 w-full rounded-lg border bg-background px-3 text-base">{feeProgrammes.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
      {visit?<p className="flex gap-2 text-sm font-medium"><MapPin className="size-5 text-success" aria-hidden="true"/> In person at 10 Civil Lines, Jhelum</p>:<fieldset><legend className="mb-2 text-sm font-semibold">Preferred lesson format</legend><div className="flex flex-wrap gap-2"><Button type="button" variant={mode==='online'?'default':'outline'} aria-pressed={mode==='online'} onClick={()=>setMode('online')}><Monitor aria-hidden="true" className="mr-2 size-4"/> Online</Button><Button type="button" variant={mode==='centre'?'default':'outline'} aria-pressed={mode==='centre'} onClick={()=>setMode('centre')}><MapPin aria-hidden="true" className="mr-2 size-4"/> In Jhelum</Button></div></fieldset>}
      <label className="block text-sm font-semibold">Preferred time window<select value={window} onChange={e=>{const selected=introductoryWindows.find(w=>w.id===e.target.value);if(selected)setWindow(selected.id);}} className="mt-2 block min-h-12 w-full rounded-lg border bg-background px-3 text-base">{introductoryWindows.map(w=><option key={w.id} value={w.id}>{w.label}</option>)}</select></label>
      <label className="block text-sm font-semibold">Preferred date (optional)<input type="date" value={date} min={bounds.min} max={bounds.max} onChange={e=>setDate(e.target.value)} aria-invalid={!dateValid} aria-describedby="intro-date-help" className="mt-2 block min-h-12 w-full min-w-0 rounded-lg border bg-background px-3 text-base"/></label>
      <p id="intro-date-help" className="text-xs text-muted-foreground">Pakistan calendar date, from today to 90 days ahead. Leave blank if flexible.</p>{!dateValid&&<p role="alert" className="text-sm text-destructive">Choose a valid preferred date or leave it blank.</p>}
     </div>
     <p className="mt-4 text-sm text-muted-foreground">Preferences are not available slots. Admissions must confirm the date, time, delivery, any conditions and availability.</p>
     {dateValid?<Button asChild className="mt-5 w-full sm:w-auto"><Link to={enquiry.replace(/^\/contact\?/,'/tenant/unipathway/contact?')} state={{introductoryDate:date}}>Review enquiry <ArrowRight className="ml-2 size-4" aria-hidden="true"/></Link></Button>:<Button className="mt-5 w-full sm:w-auto" disabled>Review enquiry</Button>}
    </section>
    <section className="min-w-0 rounded-2xl border bg-card p-5 sm:p-7">
     <h2 className="flex gap-2 text-xl font-bold"><BookOpen aria-hidden="true" className="size-5 text-success"/> What happens next</h2>
     <ol className="mt-5 space-y-4 text-sm">{[
      'Choose a programme and preferred time window.',
      'Review the enquiry and supply your contact details using the existing admissions form.',
      'Admissions checks tutor or centre availability and contacts you to confirm next steps.',
      'Decide whether to enrol once the course details, fees and timetable are confirmed.',
     ].map((item,i)=><li key={item} className="flex gap-3"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-secondary font-bold">{i+1}</span><span className="pt-1">{item}</span></li>)}</ol>
     <p className="mt-6 rounded-lg border bg-secondary/30 p-3 text-sm text-muted-foreground">For school-age learners, a parent or guardian should make the enquiry. Do not include identity documents or other sensitive information. No session or place is booked by this page.</p>
     <div className="mt-4 flex flex-wrap gap-4"><Link className="inline-flex min-h-11 items-center font-semibold underline" to={introductoryLandingUrl(visit?'trial':'visit',programme,market,mode,channel)}>{visit?'Request an introductory lesson':'Request a Jhelum centre visit'}</Link><Link className="inline-flex min-h-11 items-center font-semibold underline" to={'/fees?'+new URLSearchParams({programme,market,mode,...(channel?{channel}:{})})}>Compare course fees</Link></div>
    </section>
   </div>
  </main><PublicFooter/>
 </div>;
}
