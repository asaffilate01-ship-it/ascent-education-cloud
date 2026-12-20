import {TuitionPricing} from '@/components/school/TuitionPricing';
import ProgrammePreview from '@/components/promo/ProgrammePreview';
import {Link,useLocation,useNavigate,useSearchParams} from 'react-router-dom';
import {ArrowRight,BookOpen,GraduationCap,MapPin,Monitor,Video} from 'lucide-react';
import PublicNav from '@/components/PublicNav';
import PublicFooter from '@/components/PublicFooter';
import Seo from '@/components/Seo';
import {introductoryLandingUrl} from '@/lib/introductoryLearning';
import {Button} from '@/components/ui/button';
import {acquisitionChannels,acquisitionLandingUrl,acquisitionProgrammes,acquisitionDeliveryPreference,acquisitionDeliverySearch,acquisitionFeeGuideUrl,campaignEnquiryUrl,campaignContact,type AcquisitionMarket,type AcquisitionProgramme} from '@/lib/januaryCampaign';

const offers=[
 {area:'tuition',title:'Classes 9–12 tuition',description:'Maths, sciences, English, computing and commerce. Pakistan boards, Cambridge and Edexcel.',details:'/tuition',icon:BookOpen},
 {area:'languages',title:'IELTS preparation',description:'Academic and General Training, speaking practice, writing feedback and mock-test preparation.',details:'/ielts-preparation',icon:Video},
 {area:'accounting',title:'ACCA preparation',description:'Tutor-led professional exam preparation. ACCA exam and registration fees are separate.',details:'/finance-academy#acca-prep',icon:GraduationCap},
 {area:'technology',title:'Technology and AI',description:'Explore Microsoft, AWS and Cisco certification preparation, AI and practical skills. Later tracks are subject to launch.',details:'/tech-academy',icon:Monitor},
] as const;

export default function AcquisitionLanding({market,programme}:{market:AcquisitionMarket;programme?:AcquisitionProgramme}){
 return <MarketPage key={market+':'+(programme||'all')} market={market} programme={programme}/>;
}
function MarketPage({market,programme}:{market:AcquisitionMarket;programme?:AcquisitionProgramme}){
 const local=market==='jhelum';
 const [params]=useSearchParams();
 const channel=acquisitionChannels.find(c=>c===params.get('channel'));
 const selected=acquisitionProgrammes.find(p=>p.id===programme);
 const location=useLocation(),navigate=useNavigate();
 const mode=acquisitionDeliveryPreference(market,params);
 function setMode(next:'online'|'centre'){
  if(!local||next===mode)return;
  navigate({pathname:location.pathname,search:'?'+acquisitionDeliverySearch(market,params,next).toString(),hash:location.hash});
 }
 const title=selected?selected.title+(local?' in Jhelum or online':' online across Pakistan'):local?'Learn in Jhelum, or join online':'Learn online, anywhere in Pakistan';
 const description=selected?(local?'Explore tutor-led '+selected.title.toLowerCase()+' at our Jhelum centre or online.':'Explore tutor-led '+selected.title.toLowerCase()+' from your home in Pakistan.'):local?'Explore tutor-led learning at our Jhelum centre or online from home.':'Explore tutor-led tuition, IELTS, ACCA and technology programmes from your home in Pakistan.';
 const visibleOffers=selected?offers.filter(o=>o.area===selected.area):offers;
 return <div className="public-site min-h-dvh bg-background text-foreground [overflow-wrap:anywhere]">
  <Seo title={title+' | UniPathway'} description={description} canonical={acquisitionLandingUrl(market,undefined,programme)}/>
  <PublicNav/>
  <main id="main-content" tabIndex={-1}>
   <section className="border-b bg-secondary/40">
    <div className="mx-auto grid max-w-7xl gap-8 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-2 lg:items-center">
     <div className="min-w-0">
      <p className="text-xs font-bold uppercase tracking-widest text-success">January 2027 intake · {local?'Jhelum centre':'Pakistan-wide online'}</p>
      <h1 className="mt-4 max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">{title}</h1>
      <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">{description}</p>
      {selected&&<ul className="mt-4 space-y-2 text-sm">{selected.benefits.map(benefit=><li key={benefit} className="flex gap-2"><span aria-hidden="true" className="text-success">✓</span>{benefit}</li>)}</ul>}
     <p className="mt-3 text-sm text-muted-foreground">{local?'10 Civil Lines, Jhelum · Enquire about available classroom places.':'From Karachi and Lahore to Islamabad, Peshawar, Quetta and beyond. No local branch or travel is required for online-only courses.'}</p>
      <div className="mt-6 flex flex-wrap gap-3"><Button asChild size="lg"><a href="#acquisition-courses">{selected?'Explore this programme':'Explore programmes'} <ArrowRight className="ml-2 size-4"/></a></Button><Button asChild variant="outline" size="lg"><Link to={acquisitionLandingUrl(local?'pakistan':'jhelum',channel,programme)}>{local?'Nationwide online learning':'Jhelum centre learning'}</Link></Button></div>
     </div>
     <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
      <img src="/images/heroes/academy-english-v1-640.webp" srcSet="/images/heroes/academy-english-v1-640.webp 640w, /images/heroes/academy-english-v1.webp 1200w" sizes="(min-width: 1024px) 48vw, 100vw" alt="Illustrative tutor and learner practising English" width={640} height={427} className="h-auto w-full object-cover"/>
      <p className="p-3 text-xs text-muted-foreground">Illustrative learning scene, not a photograph of UniPathway students or premises.</p>
     </div>
    </div>
   </section>
   <section id="acquisition-courses" className="mx-auto max-w-7xl scroll-mt-28 px-5 py-12 sm:px-8 sm:py-16">
    <div className="flex flex-wrap items-end justify-between gap-4">
     <div><h2 className="text-2xl font-bold sm:text-3xl">{selected?'Your programme options':'Choose your programme'}</h2><p className="mt-2 text-muted-foreground">Request course availability, fees and your timetable before enrolling.</p></div>
     {local?<div role="group" aria-label="Preferred delivery" className="grid w-full grid-cols-2 gap-2 sm:w-auto"><Button type="button" className="min-h-11 whitespace-normal" variant={mode==='centre'?'default':'outline'} aria-pressed={mode==='centre'} onClick={()=>setMode('centre')}><MapPin className="mr-2 size-4"/> In class</Button><Button type="button" className="min-h-11 whitespace-normal" variant={mode==='online'?'default':'outline'} aria-pressed={mode==='online'} onClick={()=>setMode('online')}><Monitor className="mr-2 size-4"/> Online</Button></div>:<p className="flex items-center gap-2 text-sm font-semibold"><Monitor className="size-5 text-success"/> Online across Pakistan</p>}
    </div>
    {local&&<p className="mt-3 text-sm text-muted-foreground">Your delivery preference stays in the page link when you refresh or share it.</p>}
    {selected?.id==='tuition'&&<TuitionPricing mode={mode}/>}
    {selected?.id==='tuition'&&<Link className="my-4 inline-flex min-h-12 items-center rounded-lg border px-4 py-2 font-semibold underline" to={'/tuition/plan?'+new URLSearchParams({mode,...(channel?{channel}:{})})}>Choose a board and your subjects</Link>}
    {selected&&<Link className="my-3 inline-flex min-h-12 items-center rounded-xl bg-primary px-4 py-2 font-semibold text-primary-foreground" to={'/find-a-course?area='+selected.id+'&mode='+mode+(channel?'&channel='+channel:'')}>Compare courses and register interest</Link>}
    {selected&&<ProgrammePreview key={selected.id} programme={selected.id} market={market} mode={mode} channel={channel}/>}
    <div className={selected?"mt-7 grid gap-4 max-w-2xl":"mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"}>{visibleOffers.map(({area,title,description,details,icon:Icon})=><article key={area} className="flex min-w-0 flex-col rounded-2xl border bg-card p-5">
     <div className="grid size-11 place-items-center rounded-xl bg-success/10 text-success"><Icon aria-hidden="true" className="size-5"/></div>
     <h3 className="mt-4 text-lg font-bold">{title}</h3><p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
     <Link className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold underline" to={selected?details:acquisitionLandingUrl(market,channel,acquisitionProgrammes.find(p=>p.area===area)?.id,mode)}>Course details<span className="sr-only">: {title}</span></Link>
     <Link className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4" to={acquisitionFeeGuideUrl(market,mode,acquisitionProgrammes.find(p=>p.area===area)?.id,channel)}>View indicative fees<span className="sr-only">: {title}</span></Link>
     <Button asChild className="mt-2 min-h-11 w-full"><Link to={campaignEnquiryUrl(area,market,mode,channel)}>Enquire<span className="sr-only">: {title}</span><ArrowRight aria-hidden="true" className="ml-2 size-4"/></Link></Button>
    </article>)}</div>
    <div className="mt-6 flex flex-wrap gap-3"><Button variant="outline" asChild><Link to={acquisitionFeeGuideUrl(market,mode,programme,channel)}>Compare course fees</Link></Button></div>
    <div className="mt-4 flex flex-wrap gap-3"><Button variant="outline" asChild><Link to={introductoryLandingUrl('trial',programme,market,mode,channel)}>Request an introductory lesson</Link></Button>{local&&<Button variant="outline" asChild><Link to={introductoryLandingUrl('visit',programme,market,mode,channel)}>Request a centre visit</Link></Button>}</div>
    {selected&&<Link className="mt-5 inline-flex min-h-11 items-center font-semibold underline" to={acquisitionLandingUrl(market,channel,undefined,mode)}>Explore all programmes</Link>}
    <aside className="mt-6 rounded-xl border bg-secondary/20 p-4 sm:p-5"><h3 className="font-bold">UK qualification pathways</h3><p className="mt-2 text-sm text-muted-foreground">Some diploma pathways require centre attendance and approval. Confirm the exact hybrid delivery requirements separately; these are not advertised as fully online.</p><Link className="mt-2 inline-flex min-h-11 items-center font-semibold underline" to="/qualifications">Explore qualification pathways</Link></aside>
    <p className="mt-4 text-sm text-muted-foreground">For school-age learners, parents and guardians can enquire on their behalf. Do not send identity documents or sensitive information in your initial enquiry.</p>
   </section>
   <section className="border-y bg-secondary/30"><div className="mx-auto max-w-7xl px-5 py-10 sm:px-8"><h2 className="text-2xl font-bold">Ask admissions about your next step</h2><p className="mt-2 max-w-xl text-muted-foreground">We will confirm eligibility, course availability, delivery, fees and any applicable approval requirements. An enquiry is not a confirmed place.</p><div className="mt-5 flex flex-wrap gap-3"><Button asChild><Link to={campaignEnquiryUrl(selected?.area,market,mode,channel)}>Send a study enquiry</Link></Button><Button asChild variant="outline"><a href={'https://wa.me/'+campaignContact.international+'?text='+encodeURIComponent('Hello UniPathway, I would like to enquire about '+(selected?selected.title+' · ':'')+(mode==='centre'?'in-class learning in Jhelum':'online learning across Pakistan')+'.'+(channel?' Campaign channel: '+channel+'.':''))} target="_blank" rel="noopener noreferrer">WhatsApp admissions</a></Button></div></div></section>
   {selected?.id==='tuition'&&<section aria-labelledby="tuition-study" className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
    <h2 id="tuition-study" className="text-2xl font-bold">How individual tuition works</h2>
    <ol className="my-5 grid gap-4 sm:grid-cols-3">
     <li className="rounded-xl border bg-card p-4"><strong>1 · Agree a goal</strong><p className="mt-2">Bring a recent question you found difficult. Your tutor can use it to identify a skill to practise.</p></li>
     <li className="rounded-xl border bg-card p-4"><strong>2 · Show your working</strong><p className="mt-2">Open your assigned learning plan in class or at home. Explain each step or request help.</p></li>
     <li className="rounded-xl border bg-card p-4"><strong>3 · Review together</strong><p className="mt-2">Read your tutor’s feedback and try a fresh example. A verified guardian can see the progress you choose to share.</p></li>
    </ol><Link className="inline-flex min-h-12 items-center rounded-lg bg-primary px-5 font-semibold text-primary-foreground" to="/login">Sign in to continue learning</Link>
   </section>}
  </main><PublicFooter/>
 </div>;
}

