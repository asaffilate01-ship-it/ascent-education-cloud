import {useEffect,useRef,useState} from 'react';
import {Link,useLocation} from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import {ArrowRight,BookOpen,BriefcaseBusiness,CalendarDays,Check,GraduationCap,MapPin,Monitor,Headphones,Mail,Globe,Video,X} from 'lucide-react';
import BrandLogo from '@/components/BrandLogo';
import SocialBrandIcon from '@/components/SocialBrandIcon';
import {getConsent} from '@/components/CookieConsent';
import {CAMPAIGN_KEY,CAMPAIGN_DURATION_MS,campaignContact,campaignCourses,campaignTutorSubjects,campaignEnquiryUrl,campaignRecruitmentUrl,campaignWhatsApp} from '@/lib/januaryCampaign';
const socials=[
 {brand:'Facebook',href:'https://www.facebook.com/unipathwayofficial'},
 {brand:'Instagram',href:'https://www.instagram.com/unipathwayofficial/'},
 {brand:'TikTok',href:'https://www.tiktok.com/@unipathwayofficial'},
] as const;
const focus='focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e9ca7a] focus-visible:ring-offset-2';
const mainCta='inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold leading-snug '+focus;
function CampaignContent({modal=false,onNavigate}:{modal?:boolean;onNavigate?:()=>void}){
 const title=modal?'January 2027 · Enrol & join our team':'Your next chapter starts in January 2027';
 return <div className="min-w-0 overflow-hidden rounded-[1.5rem] border border-[#d9c7a4] bg-[#fbf8f0] text-[#102e2a] shadow-sm [overflow-wrap:anywhere]">
  <header className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3 sm:px-6 sm:py-4">
   <BrandLogo className="h-10 sm:h-12"/>
   <div className="min-w-0 flex-1 sm:flex-none"><p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#42675e]"><CalendarDays className="size-4 shrink-0" aria-hidden="true"/> January 2027</p>{modal?<Dialog.Title className="mt-1 text-lg font-extrabold leading-tight sm:text-xl">{title}</Dialog.Title>:<h2 className="mt-1 text-lg font-extrabold leading-tight sm:text-xl">{title}</h2>}</div>
  </header>
  {modal&&<Dialog.Description className="sr-only">Explore January 2027 student intake and recruitment opportunities. This announcement closes automatically after 15 seconds and remains below the home hero.</Dialog.Description>}
  <div className="grid min-w-0 md:grid-cols-2">
   <section className="relative isolate flex min-w-0 flex-col overflow-hidden bg-[#102e2a] px-4 py-5 text-white sm:px-6 sm:py-6 lg:px-8" aria-label="Student enrolment">
    <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 size-52 rounded-full border border-white/10"/><div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full border border-white/10"/>
    <div className="flex items-center gap-2 text-[#e9ca7a]"><GraduationCap className="size-6 shrink-0" aria-hidden="true"/><span className="text-[11px] font-bold uppercase tracking-[0.13em]">Student enrolment</span></div>
    <h3 className="mt-2 text-[clamp(1.5rem,3vw,2.2rem)] font-extrabold leading-[1.12] tracking-tight">Learn today.<br/><span className="text-[#e9ca7a]">Lead tomorrow.</span></h3>
    <p className="mt-2 text-sm leading-relaxed text-white/90">Register your interest for our planned January 2027 intake.</p>
    <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold"><span className="inline-flex items-center gap-1.5 rounded-full border border-white/30 px-3 py-1.5"><MapPin className="size-3.5" aria-hidden="true"/> In class · Jhelum</span><span className="inline-flex items-center gap-1.5 rounded-full border border-white/30 px-3 py-1.5"><Video className="size-3.5" aria-hidden="true"/> Online</span></div>
    <ul className="mt-4 space-y-1">{campaignCourses.map(c=><li key={c.area}><Link onClick={onNavigate} to={campaignEnquiryUrl(c.area)} className={'group flex min-h-11 items-start gap-2 rounded-lg px-1 py-1.5 hover:bg-white/10 '+focus}><Check className="mt-1 size-4 shrink-0 text-[#e9ca7a]" aria-hidden="true"/><span className="min-w-0 flex-1"><strong className="block text-sm leading-snug">{c.title}</strong><span className="block text-xs text-white/80">{c.detail}</span></span><ArrowRight className="mt-1 size-4 shrink-0 text-[#e9ca7a]" aria-hidden="true"/></Link></li>)}</ul>
    <div className="mt-4 grid grid-cols-3 gap-1.5 border-y border-white/20 py-3 text-center text-[11px] leading-tight font-semibold text-white/95">{[[Monitor,'Tech labs'],[Headphones,'Language labs'],[BookOpen,'Advanced LMS']].map(([I,label])=>{const Icon=I as typeof Monitor;return <div key={String(label)} className="flex min-w-0 flex-col items-center gap-1.5"><Icon className="size-5 text-[#e9ca7a]" aria-hidden="true"/>{String(label)}</div>;})}</div>
    <p className="mt-2 text-[11px] leading-snug text-white/75">Course availability, centre and awarding-body approvals, and progression requirements must be confirmed. Lab and LMS features depend on your course and activation.</p>
    <Link onClick={onNavigate} to={campaignEnquiryUrl()} className={mainCta+' mt-4 bg-[#e9ca7a] text-[#102e2a] hover:bg-[#f3dca0] md:mt-auto'}>Enquire about enrolment <ArrowRight className="size-4 shrink-0" aria-hidden="true"/></Link>
   </section>
   <section className="flex min-w-0 flex-col bg-[#fbf8f0] px-4 py-5 sm:px-6 sm:py-6 lg:px-8" aria-label="Join our team">
    <div className="flex items-center gap-2 text-[#45665c]"><BriefcaseBusiness className="size-6 shrink-0" aria-hidden="true"/><span className="text-[11px] font-bold uppercase tracking-[0.13em]">We're recruiting</span></div>
    <h3 className="mt-2 text-[clamp(1.5rem,3vw,2.2rem)] font-extrabold leading-[1.12] tracking-tight">Inspire minds.<br/><span className="text-[#567b68]">Shape futures.</span></h3>
    <p className="mt-2 text-sm leading-relaxed text-[#36514b]">Join our academic team for the January 2027 launch.</p>
    <div className="mt-4 rounded-xl border border-[#d9c7a4] bg-white/70 p-3 sm:p-4"><p className="text-sm font-extrabold">Part-time tutors</p><p className="mt-1 text-xs text-[#36514b]">Online and in class · Jhelum</p><div className="mt-3 flex flex-wrap gap-1.5">{campaignTutorSubjects.map(s=><span key={s} className="rounded-md border border-[#cbd8cf] bg-[#edf4ed] px-2 py-1.5 text-xs font-semibold">{s}</span>)}</div></div>
    <div className="mt-3 rounded-xl border border-[#d9c7a4] bg-white/70 p-3 sm:p-4"><p className="text-sm font-extrabold">Full-time centre roles</p><p className="mt-1 text-xs text-[#36514b]">On site · Jhelum centre</p><ul className="mt-2 space-y-2 text-sm font-semibold"><li className="flex items-center gap-2"><Check className="size-4 shrink-0 text-[#45665c]" aria-hidden="true"/> Course coordinators</li><li className="flex items-center gap-2"><Check className="size-4 shrink-0 text-[#45665c]" aria-hidden="true"/> Internal Quality Assurers (IQAs)</li></ul></div>
    <p className="mt-3 text-xs text-[#36514b]">Tell us about your qualifications, experience and availability. Role requirements and appointment terms will be confirmed during recruitment.</p>
    <Link onClick={onNavigate} to={campaignRecruitmentUrl} className={mainCta+' mt-4 bg-[#102e2a] text-white hover:bg-[#234e43] md:mt-auto'}>Register your interest <ArrowRight className="size-4 shrink-0" aria-hidden="true"/></Link>
   </section>
  </div>
  <footer className="grid min-w-0 gap-2 border-t border-[#d9c7a4] bg-white px-4 py-3 text-xs sm:px-6 lg:grid-cols-[1fr_auto] lg:items-center">
   <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
    <a href={'https://'+campaignContact.website} className={'inline-flex min-h-11 items-center gap-1.5 font-semibold '+focus}><Globe className="size-4 shrink-0" aria-hidden="true"/>{campaignContact.website}</a>
    <a href={'mailto:'+campaignContact.email} className={'inline-flex min-h-11 items-center gap-1.5 font-semibold '+focus}><Mail className="size-4 shrink-0" aria-hidden="true"/>{campaignContact.email}</a>
    <a href={campaignWhatsApp()} target="_blank" rel="noopener noreferrer" className={'inline-flex min-h-11 items-center gap-1.5 font-semibold '+focus}><SocialBrandIcon brand="WhatsApp" className="size-4 shrink-0"/><span>WhatsApp {campaignContact.whatsapp}</span></a>
   </div>
   <div className="flex min-w-0 flex-wrap items-center gap-1"><span className="mr-1 font-bold">{campaignContact.handle}</span>{socials.map(s=><a key={s.brand} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.brand+' · UniPathway official'} className={'grid size-11 shrink-0 place-items-center rounded-full border border-[#d9c7a4] hover:bg-[#edf4ed] '+focus}><SocialBrandIcon brand={s.brand} className="size-4"/></a>)}</div>
  </footer>
 </div>;
}
export default function JanuaryCampaign(){
 const [open,setOpen]=useState(false);
 const {hash,search}=useLocation();
 const shown=useRef(false),banner=useRef<HTMLElement>(null),closedByAction=useRef(false);
 useEffect(()=>{
  // No competing dialog before the visitor has made their cookie choice.
  const show=()=>{
   // Respect deep links and existing study filters; the banner remains available.
   if(shown.current||hash||new URLSearchParams(search).has('q')||new URLSearchParams(search).has('area')||!getConsent())return;
   try{if(sessionStorage.getItem(CAMPAIGN_KEY)==='1'){shown.current=true;return;}sessionStorage.setItem(CAMPAIGN_KEY,'1');}catch{/* Session storage may be unavailable; still show once per mount. */}
   shown.current=true;closedByAction.current=false;setOpen(true);
  };
  show();window.addEventListener('unipathway:cookie-consent-changed',show);
  return()=>window.removeEventListener('unipathway:cookie-consent-changed',show);
 },[hash,search]);
 useEffect(()=>{if(!open)return;const timer=window.setTimeout(()=>setOpen(false),CAMPAIGN_DURATION_MS);return()=>window.clearTimeout(timer);},[open]);
 return <>
  <section id="january-2027-campaign" ref={banner} tabIndex={-1} aria-label="January 2027 enrolment and recruitment" className="mx-auto max-w-7xl scroll-mt-24 px-3 py-5 sm:px-6 sm:py-8"><CampaignContent/></section>
  <Dialog.Root open={open} onOpenChange={setOpen}><Dialog.Portal>
   <Dialog.Overlay className="fixed inset-0 z-[90] bg-[#071e1a]/75 backdrop-blur-[2px]"/>
   <Dialog.Content onCloseAutoFocus={e=>{e.preventDefault();if(!closedByAction.current)banner.current?.focus({preventScroll:true});}} className="fixed left-1/2 top-1/2 z-[91] max-h-[min(92dvh,900px)] w-[calc(100%-1rem)] max-w-5xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-[1.5rem] bg-[#fbf8f0] shadow-2xl outline-none sm:w-[calc(100%-3rem)]">
    <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-[#d9c7a4] bg-white px-3 py-1.5 text-[#102e2a] sm:px-5"><p className="text-xs font-semibold">January 2027 announcement · closes automatically</p><Dialog.Close aria-label="Close January 2027 announcement" className={'grid size-11 shrink-0 place-items-center rounded-full border border-[#d9c7a4] hover:bg-[#edf4ed] '+focus}><X className="size-5" aria-hidden="true"/></Dialog.Close></div>
    <CampaignContent modal onNavigate={()=>{closedByAction.current=true;setOpen(false);}}/>
   </Dialog.Content>
  </Dialog.Portal></Dialog.Root>
 </>;
}
