import {useEffect,useRef,useState} from 'react';
import {Link,useLocation} from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import {ArrowRight,BookOpen,BriefcaseBusiness,Check,GraduationCap,MapPin,Monitor,Headphones,Mail,Globe,Video,X} from 'lucide-react';
import BrandLogo from '@/components/BrandLogo';
import SocialBrandIcon from '@/components/SocialBrandIcon';
import {getConsent} from '@/components/CookieConsent';
import {CAMPAIGN_KEY,campaignContact,campaignCourses,campaignTutorSubjects,campaignEnquiryUrl,campaignWhatsApp} from '@/lib/januaryCampaign';
const socials=[
 {brand:'Facebook',href:'https://www.facebook.com/unipathwayofficial'},
 {brand:'Instagram',href:'https://www.instagram.com/unipathwayofficial/'},
 {brand:'TikTok',href:'https://www.tiktok.com/@unipathwayofficial'},
] as const;

const focus='focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e8bd59] focus-visible:ring-offset-2';
const mainCta='inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-extrabold leading-snug text-center transition-colors '+focus;
const heroImages={
 study:{small:'/images/heroes/academy-english-v1-640.webp',large:'/images/heroes/academy-english-v1.webp',alt:'Illustrative female tutor and learner practising English in a separate learning setting'},
 teaching:{small:'/images/heroes/academy-technology-v2-640.webp',large:'/images/heroes/academy-technology-v2.webp',alt:'Illustrative male instructor teaching a separate technology classroom'},
} as const;

function PanelPhoto({kind}:{kind:keyof typeof heroImages}){
 const photo=heroImages[kind];
 return <div className="relative isolate overflow-hidden rounded-xl border border-white/15 bg-[#102e2a]">
  <img src={photo.small} srcSet={photo.small+' 640w, '+photo.large+' 1200w'} sizes="(min-width: 768px) 480px, calc(100vw - 48px)" alt={photo.alt} width={640} height={427} loading="lazy" decoding="async" className="block h-28 w-full object-cover object-[center_40%] sm:h-36 lg:h-40"/>
  <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#071f32]/60 to-transparent"/>
 </div>;
}
function CampaignContent({modal=false,onNavigate}:{modal?:boolean;onNavigate?:()=>void}){
 return <div className="relative isolate min-w-0 overflow-hidden rounded-[1.5rem] border border-[#d7b96c] bg-[#fcf8ee] text-[#092744] shadow-[0_12px_35px_-18px_rgba(8,39,60,0.45)] [overflow-wrap:anywhere]">
  <header className="relative isolate grid min-w-0 justify-items-center gap-2 overflow-hidden bg-gradient-to-br from-white via-[#fdfbf4] to-[#e8f2e9] px-4 py-4 text-center sm:px-6">
   <div aria-hidden="true" className="pointer-events-none absolute -left-20 -top-32 h-60 w-80 -rotate-[28deg] rounded-[3rem] border-b-4 border-[#dfb452] bg-[#09833d]/10"/>
   <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-32 h-60 w-80 rotate-[28deg] rounded-[3rem] border-b-4 border-[#dfb452] bg-[#092744]/10"/>
   <BrandLogo className="relative h-auto w-[min(100%,16rem)] max-h-16 sm:w-[min(100%,20rem)]"/>
   <div className="relative min-w-0 rounded-lg border border-[#e0ba5e] bg-gradient-to-r from-[#f8e6b5] via-[#f4ce75] to-[#f8e6b5] px-4 py-2 shadow-sm sm:px-6">
    {modal?<Dialog.Title className="text-lg font-extrabold leading-tight tracking-tight sm:text-2xl">Starting from January 2027</Dialog.Title>:<h2 className="text-lg font-extrabold leading-tight tracking-tight sm:text-2xl">Starting from January 2027</h2>}
   </div>
   <p className="relative flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-bold uppercase tracking-wide sm:text-sm"><span className="inline-flex items-center gap-1"><MapPin className="size-4 text-[#087d3a]" aria-hidden="true"/> In class in Jhelum</span><span aria-hidden="true">·</span><span className="inline-flex items-center gap-1"><Video className="size-4 text-[#087d3a]" aria-hidden="true"/> Online across Pakistan</span></p>
  </header>
  {modal&&<Dialog.Description className="sr-only">Explore student enrolment and academic recruitment starting from January 2027. Both options remain available below the homepage hero.</Dialog.Description>}
  <div className="grid min-w-0 gap-px bg-[#d7b96c] md:grid-cols-2">
   <section className="relative isolate flex min-w-0 flex-col overflow-hidden bg-gradient-to-br from-[#092744] via-[#103655] to-[#063e32] p-3 text-white sm:p-5 lg:p-6" aria-label="Student enrolment">
    <div className="relative">
     <PanelPhoto kind="study"/>
     <div className="absolute inset-x-2 bottom-2"><span className="inline-flex max-w-full items-center gap-2 rounded-lg border border-[#ecd08c] bg-[#092744] px-3 py-2 text-xs font-extrabold uppercase tracking-wide text-[#f4d68b]"><GraduationCap className="size-5 shrink-0" aria-hidden="true"/> Student enrolment</span></div>
    </div>
    <h3 className="mt-3 text-[clamp(1.4rem,2.6vw,2rem)] font-extrabold leading-tight tracking-tight">Learn today. <span className="text-[#f4d68b]">Lead tomorrow.</span></h3>
    <p className="mt-1 text-sm leading-relaxed text-white/90">Register your interest in the planned January preparation intake. Qualification pathways are separate future-intake enquiries.</p><div className="mt-3 grid gap-2 grid-cols-[repeat(auto-fit,minmax(min(100%,7em),1fr))]" data-location-pair=""><Link onClick={onNavigate} to="/online" className={mainCta+' !px-2 border border-white/30 bg-white/10 text-white hover:bg-white/20'}><Video aria-hidden="true" className="size-4 shrink-0"/>Online</Link><Link onClick={onNavigate} to="/jhelum" className={mainCta+' !px-2 border border-white/30 bg-white/10 text-white hover:bg-white/20'}><MapPin aria-hidden="true" className="size-4 shrink-0"/>Jhelum</Link></div>
    <ul className="mt-3 space-y-0.5">{campaignCourses.map(c=><li key={c.area}><Link onClick={onNavigate} to={campaignEnquiryUrl(c.area)} className={'group flex min-h-11 items-center gap-2 rounded-lg border border-transparent px-2 py-1.5 hover:border-white/20 hover:bg-white/10 '+focus}><span className="grid size-5 shrink-0 place-items-center rounded-full bg-[#f4d68b] text-[#092744]"><Check className="size-3.5" strokeWidth={3} aria-hidden="true"/></span><span className="min-w-0 flex-1"><strong className="block text-sm leading-snug">{c.title}</strong><span className="block text-xs text-white/80">{c.detail}</span></span><ArrowRight className="size-4 shrink-0 text-[#f4d68b]" aria-hidden="true"/></Link></li>)}</ul>
    <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl border border-white/20 bg-white/10 p-2 text-center text-[11px] leading-tight font-semibold text-white">{[[Monitor,'Technology labs'],[Headphones,'Language labs'],[BookOpen,'Learning portal']].map(([I,label])=>{const Icon=I as typeof Monitor;return <div key={String(label)} className="flex min-w-0 flex-col items-center gap-1.5 rounded-lg bg-[#092744]/60 p-2"><Icon className="size-5 text-[#f4d68b]" aria-hidden="true"/>{String(label)}</div>;})}</div>
    <p className="my-3 text-xs leading-relaxed text-white/80">January preparation priorities: school tuition, IELTS, ACCA and technology skills. No place is confirmed until admissions verifies staffing, timetable and fees. Regulated diplomas require separately verified approvals and a published course offer. Lab and LMS access depends on the course and activation.</p>
    <Link onClick={onNavigate} to={campaignEnquiryUrl()} className={mainCta+' mt-auto border border-[#efd796] bg-gradient-to-r from-[#f7de99] to-[#e9bd5a] text-[#092744] hover:from-[#fff0c8] hover:to-[#f5d789]'}>Enquire about enrolment <ArrowRight className="size-4 shrink-0" aria-hidden="true"/></Link>
   </section>
   <section className="flex min-w-0 flex-col bg-gradient-to-br from-[#fffdf5] via-[#f8f3e5] to-[#e6f1e6] p-3 sm:p-5 lg:p-6" aria-label="Join our team">
    <div className="relative">
     <PanelPhoto kind="teaching"/>
     <div className="absolute inset-x-2 bottom-2"><span className="inline-flex max-w-full items-center gap-2 rounded-lg border border-[#ecd08c] bg-[#092744] px-3 py-2 text-xs font-extrabold uppercase tracking-wide text-[#f4d68b]"><BriefcaseBusiness className="size-5 shrink-0" aria-hidden="true"/> We're recruiting</span></div>
    </div>
    <h3 className="mt-3 text-[clamp(1.4rem,2.6vw,2rem)] font-extrabold leading-tight tracking-tight">Inspire minds. <span className="text-[#086735]">Shape futures.</span></h3>
    <p className="mt-1 text-sm leading-relaxed text-[#36514b]">Join our academic team, starting from January 2027.</p>
    <div className="mt-3 rounded-xl border border-[#d7b96c] bg-white/80 p-3 sm:p-4"><p className="inline-flex rounded-full bg-[#092744] px-3 py-1 text-sm font-extrabold text-[#f4d68b]">Part-time tutors</p><p className="mt-2 text-xs font-semibold text-[#36514b]">Online and in class · Jhelum</p><div className="mt-3 grid grid-cols-1 gap-1.5 min-[380px]:grid-cols-2">{campaignTutorSubjects.map(s=><span key={s} className="flex items-center gap-1.5 rounded-lg border border-[#cbd8cf] bg-[#edf4ed] px-2 py-2 text-xs font-semibold"><Check className="size-3.5 shrink-0 text-[#087d3a]" aria-hidden="true"/>{s}</span>)}</div></div>
    <div className="mt-3 rounded-xl border border-[#d7b96c] bg-white/80 p-3 sm:p-4"><p className="inline-flex rounded-full bg-[#092744] px-3 py-1 text-sm font-extrabold text-[#f4d68b]">Full-time centre roles</p><p className="mt-2 text-xs font-semibold text-[#36514b]">On site · Jhelum centre</p><ul className="mt-2 space-y-2 text-sm font-semibold"><li className="flex items-center gap-2"><Check className="size-4 shrink-0 text-[#087d3a]" aria-hidden="true"/> Course coordinators</li><li className="flex items-center gap-2"><Check className="size-4 shrink-0 text-[#087d3a]" aria-hidden="true"/> Internal Quality Assurers (IQAs)</li></ul><a className="mt-1 inline-flex min-h-11 items-center text-sm font-bold underline" href="mailto:jobs@unipathway.pk">Ask about full-time roles</a></div>
    <p className="my-3 text-xs leading-relaxed text-[#36514b]">Tell us about your qualifications, experience and availability. Role requirements and appointment terms will be confirmed during recruitment.</p>
    <Link onClick={onNavigate} to="/teach-with-us/apply" className={mainCta+' mt-auto border border-[#d7b96c] bg-[#092744] text-white hover:bg-[#104735]'}>Tutor &amp; lecturer application <ArrowRight className="size-4 shrink-0" aria-hidden="true"/></Link>
   </section>
  </div>
  <footer className="min-w-0 border-t-2 border-[#d7b96c] bg-gradient-to-r from-[#092744] to-[#07512e] px-4 py-2 text-xs text-white sm:px-6">
   <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
    <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
     <a href={'https://'+campaignContact.website} className={'inline-flex min-h-11 items-center gap-1.5 font-semibold hover:underline '+focus}><Globe className="size-4 shrink-0 text-[#f4d68b]" aria-hidden="true"/>{campaignContact.website}</a>
     <a href={'mailto:'+campaignContact.email} className={'inline-flex min-h-11 items-center gap-1.5 font-semibold hover:underline '+focus}><Mail className="size-4 shrink-0 text-[#f4d68b]" aria-hidden="true"/>{campaignContact.email}</a>
     <a href={campaignWhatsApp()} target="_blank" rel="noopener noreferrer" className={'inline-flex min-h-11 items-center gap-1.5 font-semibold hover:underline '+focus}><SocialBrandIcon brand="WhatsApp" className="size-4 shrink-0 text-[#f4d68b]"/><span>WhatsApp {campaignContact.whatsapp}</span></a>
    </div>
    <div className="flex min-w-0 flex-wrap items-center gap-1"><span className="mr-1 font-bold">{campaignContact.handle}</span>{socials.map(s=><a key={s.brand} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.brand+' · UniPathway official'} className={'grid size-11 shrink-0 place-items-center rounded-full border border-[#d7b96c] hover:bg-white/10 '+focus}><SocialBrandIcon brand={s.brand} className="size-4"/></a>)}</div>
   </div>
   <p className="pb-1 text-[11px] text-white/80">Illustrative learning scenes; not photographs of the Jhelum centre, staff or enrolled learners.</p>
  </footer>
 </div>;
}
export default function JanuaryCampaign(){
 const [open,setOpen]=useState(false);
 const [visible,setVisible]=useState(false);
 const trigger=useRef<HTMLButtonElement>(null);
 const {hash,search}=useLocation();
 const shown=useRef(false),banner=useRef<HTMLElement>(null),closedByAction=useRef(false);
 useEffect(()=>{
  // No competing dialog before the visitor has made their cookie choice.
  const show=()=>{
   // Respect deep links and existing study filters; the banner remains available.
   if(shown.current||hash||new URLSearchParams(search).has('q')||new URLSearchParams(search).has('area')||!getConsent())return;
   try{if(sessionStorage.getItem(CAMPAIGN_KEY)==='1'){shown.current=true;return;}}catch{/* Session storage may be unavailable; still show once per mount. */}
   shown.current=true;setVisible(true);
  };
  show();window.addEventListener('unipathway:cookie-consent-changed',show);
  return()=>window.removeEventListener('unipathway:cookie-consent-changed',show);
 },[hash,search]);
 function dismiss(){
  setVisible(false);
  try{sessionStorage.setItem(CAMPAIGN_KEY,'1');}catch{/* Session storage is optional. */}
  banner.current?.focus({preventScroll:true});
 }
 return <>
  {visible&&<aside aria-label="January intake" className="mx-auto flex max-w-7xl items-center justify-between gap-2 bg-secondary px-4 py-1 text-sm">
    <button ref={trigger} className="min-h-11 text-left font-semibold underline underline-offset-4" onClick={()=>{closedByAction.current=false;setOpen(true);}}>January 2027 · Enrolment and teaching opportunities</button>
    <button aria-label="Dismiss January notice" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-background" onClick={dismiss}><X aria-hidden="true" className="size-5"/></button>
  </aside>}
  <section id="january-2027-campaign" ref={banner} tabIndex={-1} aria-label="January 2027 enrolment and recruitment" className="mx-auto max-w-7xl scroll-mt-24 px-3 py-5 sm:px-6 sm:py-8"><CampaignContent/></section>
  <Dialog.Root open={open} onOpenChange={setOpen}><Dialog.Portal>
   <Dialog.Overlay className="fixed inset-0 z-[90] bg-[#071e1a]/75 backdrop-blur-[2px]"/>
   <Dialog.Content onCloseAutoFocus={e=>{e.preventDefault();if(!closedByAction.current)trigger.current?.focus({preventScroll:true});}} className="fixed left-1/2 top-1/2 z-[91] max-h-[min(92dvh,900px)] w-[calc(100%-1rem)] max-w-6xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-[1.5rem] bg-[#fbf8f0] shadow-2xl outline-none sm:w-[calc(100%-3rem)]">
    <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-[#d9c7a4] bg-white px-3 py-1.5 text-[#102e2a] sm:px-5"><p className="text-xs font-semibold">Starting from January 2027</p><Dialog.Close aria-label="Close January 2027 announcement" className={'grid size-11 shrink-0 place-items-center rounded-full border border-[#d9c7a4] hover:bg-[#edf4ed] '+focus}><X className="size-5" aria-hidden="true"/></Dialog.Close></div>
    <CampaignContent modal onNavigate={()=>{closedByAction.current=true;setOpen(false);}}/>
   </Dialog.Content>
  </Dialog.Portal></Dialog.Root>
 </>;
}
