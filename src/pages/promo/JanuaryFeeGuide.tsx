import {courseSchedule} from '@/lib/courseCampaigns';
import {compactTuitionLabel} from '@/lib/tuitionPricing';
import {TuitionPricing} from '@/components/school/TuitionPricing';
import {RegisterInterest} from '@/components/enquiry/FamilyInterest';
import {Link,useSearchParams} from 'react-router-dom';
import {ArrowRight,Calculator,Check,Monitor,MapPin} from 'lucide-react';
import PublicNav from '@/components/PublicNav';
import PublicFooter from '@/components/PublicFooter';
import Seo from '@/components/Seo';
import {Button} from '@/components/ui/button';
import {acquisitionChannels,campaignEnquiryUrl,campaignContact} from '@/lib/januaryCampaign';
import {feeProgrammes,feeOptions,feeProgramme,feeQuote,formatPkr,accaPapers,accaPaperForBand,readFeeGuideSelection,feeGuideSearchParams,type FeeGuideSelection} from '@/lib/januaryFees';
import {introductoryLandingUrl} from '@/lib/introductoryLearning';

export default function JanuaryFeeGuide(){
 const [params,setParams]=useSearchParams();
 const selection=readFeeGuideSelection(params);
 const {programme,optionId,paperCode,mode}=selection;
 const paper=programme==='acca'?accaPaperForBand(optionId,paperCode):undefined;
 function updateSelection(change:Partial<FeeGuideSelection>){
  setParams(current=>{
   const previous=readFeeGuideSelection(current);
   const next={...previous,...change};
   return feeGuideSearchParams(current,next);
  });
 }
 const selected=feeProgrammes.find(p=>p.id===programme)!;
 const quote=feeQuote(programme,optionId,mode);
 const channel=acquisitionChannels.find(c=>c===params.get('channel'));
 const market=params.get('market')==='jhelum'||mode==='centre'?'jhelum':'pakistan';
 const url=new URL(campaignEnquiryUrl(selected.area,market,mode,channel),'https://unipathway.pk');
 if(quote){url.searchParams.set('fee_programme',programme);url.searchParams.set('fee_option',optionId);if(paper)url.searchParams.set('fee_paper',paper.code);}
 const enquiry=url.pathname+url.search+url.hash;
 return <div className="public-site min-h-dvh bg-background text-foreground">
  <Seo title="January 2027 course fees | UniPathway" description="Compare indicative tuition, IELTS, ACCA and technology fees for online and Jhelum classroom learning." canonical="/fees"/>
  <PublicNav/>
  <main id="main-content" tabIndex={-1}>
   <section className="border-b bg-secondary/40"><div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
    <p className="text-xs font-bold uppercase tracking-widest text-success">January 2027 · Pakistan</p>
    <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">Plan your learning budget</h1>
    <p className="mt-4 max-w-2xl text-lg text-muted-foreground">Compare our indicative course fees for online learning across Pakistan and classroom learning in Jhelum. Confirm your final fee and timetable with admissions.</p>
   </div></section>
   <section className="mx-auto grid max-w-7xl gap-6 px-5 py-10 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
    <div className="min-w-0 rounded-2xl border bg-card p-5 sm:p-7">
     <h2 className="flex items-center gap-2 text-xl font-bold"><Calculator className="size-5 text-success" aria-hidden="true"/> Fee comparison</h2>
     <div className="mt-5 grid gap-4">
      <label className="grid gap-2 text-sm font-semibold">Programme<select value={programme} onChange={e=>{const next=feeProgramme(e.target.value);if(next){updateSelection({programme:next,optionId:feeOptions[next][0].id,paperCode:''});}}} className="min-h-12 w-full rounded-lg border bg-background px-3">{feeProgrammes.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
      <label className="grid gap-2 text-sm font-semibold">Course or class<select value={optionId} onChange={e=>{updateSelection({optionId:e.target.value,paperCode:''});}} className="min-h-12 w-full rounded-lg border bg-background px-3">{feeOptions[programme].map(o=><option value={o.id} key={o.id}>{programme==='tuition'?compactTuitionLabel(o.label):o.label}</option>)}</select></label>
      {programme==='acca'&&<label className="grid gap-2 text-sm font-semibold">ACCA paper (optional)<select value={paper?.code||''} onChange={e=>updateSelection({paperCode:e.target.value})} className="min-h-12 w-full min-w-0 rounded-lg border bg-background px-3"><option value="">Choose a paper / ask for advice</option>{accaPapers.filter(p=>p.band===optionId).map(p=><option key={p.code} value={p.code}>{p.code} — {p.label}</option>)}</select><span className="text-xs font-normal text-muted-foreground">Paper preference only; admissions must confirm variant, intake and timetable.</span></label>}
      <fieldset><legend className="mb-2 text-sm font-semibold">Preferred delivery</legend><div className="grid gap-2 sm:grid-cols-2">
       <Button type="button" variant={mode==='online'?'default':'outline'} aria-pressed={mode==='online'} onClick={()=>updateSelection({mode:'online'})}><Monitor className="mr-2 size-4" aria-hidden="true"/> Online</Button>
       <Button type="button" variant={mode==='centre'?'default':'outline'} aria-pressed={mode==='centre'} onClick={()=>updateSelection({mode:'centre'})}><MapPin className="mr-2 size-4" aria-hidden="true"/> In class</Button>
      </div></fieldset>
     </div>
     {programme==='technology'&&optionId==='cloud'&&<p className="mt-3 text-sm text-muted-foreground">AWS is priced separately. <Link className="inline-flex min-h-11 items-center font-semibold underline" to={{search:feeGuideSearchParams(params,{...selection,optionId:'aws'}).toString()}}>See AWS course fees</Link></p>}
     <p className="mt-3 text-xs text-muted-foreground">Your choices stay in the page link, so you can bookmark or share your selection.</p>
     {quote&&<div aria-live="polite" className="mt-6 rounded-xl border bg-secondary/30 p-4">
      <p className="text-sm text-muted-foreground">Indicative fee · {mode==='online'?'Online':'Jhelum classroom'}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums">{formatPkr(quote.amount)}</p>
      <p className="mt-1 text-sm text-muted-foreground">Per {quote.option.unit}{paper?' · '+paper.code+' — '+paper.label:''}</p>
      <p className="mt-2 text-sm font-semibold">{courseSchedule(programme)}</p>{quote.option.availability&&<p className="mt-3 text-sm font-medium">{quote.option.availability}</p>}
     </div>}
     <div className="mt-5 flex flex-wrap gap-2"><Button asChild><Link to={'/january?'+feeGuideSearchParams(new URLSearchParams(),selection)}>Plan for my family</Link></Button>{quote&&<RegisterInterest selection={{title:selected.label+' · '+(paper?.code||quote.option.label),details:(mode==='online'?'Online':'Jhelum')+' · '+formatPkr(quote.amount)+' / '+quote.option.unit+' '+courseSchedule(programme),tuitionRate:programme==='tuition'?quote.amount:undefined,parent:programme==='tuition'}}/>}<Button variant="outline" asChild><Link to={enquiry}>Enquire about this fee <ArrowRight className="ml-2 size-4" aria-hidden="true"/></Link></Button><Button asChild variant="outline"><a target="_blank" rel="noopener noreferrer" href={'https://wa.me/'+campaignContact.international+'?text='+encodeURIComponent('Hello UniPathway, please confirm the current fee and availability for '+(paper?paper.code+' — '+paper.label:quote?.option.label||selected.label)+' ('+mode+').')}>Ask on WhatsApp</a></Button></div>
     <div className="mt-4 flex flex-wrap gap-4"><Link className="inline-flex min-h-11 items-center font-semibold underline" to={introductoryLandingUrl("trial",programme,market,mode,channel,optionId)}>Request an introductory lesson</Link>{market==="jhelum"&&<Link className="inline-flex min-h-11 items-center font-semibold underline" to={introductoryLandingUrl("visit",programme,market,mode,channel)}>Request a centre visit</Link>}</div>
    </div>
    <div className="min-w-0 rounded-2xl border bg-card p-5 sm:p-7">
     <h2 className="text-xl font-bold">Compare online and classroom fees</h2>
     {quote&&<dl className="mt-4 grid gap-3 sm:grid-cols-2">
      <div className="rounded-xl border p-4"><dt className="text-sm text-muted-foreground">Online</dt><dd className="mt-1 text-xl font-bold tabular-nums">{formatPkr(quote.option.online)}</dd></div>
      <div className="rounded-xl border p-4"><dt className="text-sm text-muted-foreground">In class</dt><dd className="mt-1 text-xl font-bold tabular-nums">{formatPkr(quote.option.centre)}</dd></div>
      <div className="rounded-xl border bg-success/5 p-4 sm:col-span-2"><dt className="text-sm text-muted-foreground">Difference if you study online</dt><dd className="mt-1 text-xl font-bold tabular-nums">{formatPkr(quote.onlineSaving)} per {quote.option.unit}</dd></div>
     </dl>}
     {programme==='tuition'&&<TuitionPricing optionId={optionId} mode={mode}/>}
     <h3 className="mt-6 font-semibold">What to confirm before enrolling</h3>
     <ul className="mt-3 space-y-3 text-sm text-muted-foreground">{[
      'The monthly tuition package covers two subjects per learner. Request a quote for one, three or four subjects.',
      'IELTS and technology prices are for an eight-week course. ACCA prices are per paper for a twelve-week course.',
      'External examination, registration, subscription and certification fees are not included.',
      'Courses are subject to launch availability, eligibility and timetable confirmation. This guide does not reserve a place or collect a payment.',
     ].map(item=><li className="flex gap-2" key={item}><Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true"/>{item}</li>)}</ul>
     <p className="mt-5 text-sm"><Link className="font-semibold underline" to="/qualifications">Ask separately about hybrid qualification fees and attendance requirements.</Link></p>
    </div>
   </section>
  </main><PublicFooter/>
 </div>;
}
