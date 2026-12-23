import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight,Search,Pause,Play,School,Video} from 'lucide-react';
import {Button} from '@/components/ui/button';
import heroImage from '@/assets/promo-hero-1200.webp';
import heroImageSmall from '@/assets/promo-hero-640.webp';

type Connection=EventTarget & {saveData?:boolean;effectiveType?:string};
export default function LearningHero(){
 const video=useRef<HTMLVideoElement>(null);
 const [allowed,setAllowed]=useState(false),[paused,setPaused]=useState(false),[ready,setReady]=useState(false),[failed,setFailed]=useState(false);
 useEffect(()=>{
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const desktop=window.matchMedia('(min-width: 1024px)');
  const connection=(navigator as Navigator & {connection?:Connection}).connection;
  const update=()=>setAllowed(desktop.matches&&!reduced.matches&&!connection?.saveData&&!['slow-2g','2g'].includes(connection?.effectiveType||'')&&document.visibilityState!=='hidden');
  update();desktop.addEventListener('change',update);reduced.addEventListener('change',update);connection?.addEventListener('change',update);document.addEventListener('visibilitychange',update);
  return()=>{desktop.removeEventListener('change',update);reduced.removeEventListener('change',update);connection?.removeEventListener('change',update);document.removeEventListener('visibilitychange',update);};
 },[]);
 useEffect(()=>{
  const element=video.current;
  if(!element)return;
  if(paused||!allowed){element.pause();return;}
  let active=true;
  const attempt=element.play();
  attempt?.catch(()=>{if(active)setFailed(true);});
  return()=>{active=false;element.pause();};
 },[allowed,paused]);
 return <section aria-labelledby="home-hero-title" className="relative isolate overflow-hidden rounded-b-[2rem] bg-[#102e2a] text-white sm:rounded-b-[3rem]">
  <div className="mx-auto grid max-w-[1440px] lg:grid-cols-[0.85fr_1.15fr] lg:gap-10 lg:px-10 lg:py-16 xl:gap-14 xl:px-14">
  <div className="relative lg:order-2 lg:my-auto lg:overflow-hidden lg:rounded-2xl lg:border lg:border-white/15 lg:shadow-2xl" aria-hidden="true">
   <img src={heroImage} srcSet={`${heroImageSmall} 640w, ${heroImage} 1200w`} sizes="100vw" width={1200} height={756} alt="" fetchPriority="high" className="block h-auto w-full lg:aspect-[3/2] lg:object-contain lg:bg-[#0b2421]" />
   {allowed&&!failed&&<video ref={video} muted loop playsInline preload="none" poster={heroImage} aria-hidden="true" tabIndex={-1} onLoadStart={()=>setReady(false)} onPlaying={()=>setReady(true)} onError={()=>{setFailed(true);setReady(false);}} className={`absolute inset-0 h-full w-full object-contain bg-[#0b2421] transition-opacity duration-700 ${ready?'opacity-100':'opacity-0'}`}>
    <source src="/media/unipathway-learning-hero-v2.mp4" type="video/mp4" />
   </video>}
  </div>
  <div className="px-5 pt-8 sm:px-8 sm:pt-10 lg:order-1 lg:px-0 lg:pt-0">
   <div className="max-w-2xl pb-8 sm:pb-10 lg:pb-0">
    <p className="inline-flex items-center border-l-2 border-[#e9ca7a] pl-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-white">Your next chapter starts in Pakistan</p>
    <h1 id="home-hero-title" className="mt-6 text-[clamp(2rem,4.4vw,4rem)] font-extrabold leading-[1.08] tracking-tight">Learn online.<br/>Learn in class.<br/><span className="text-[#e9ca7a]">Move forward.</span></h1>
    <p className="mt-6 max-w-lg text-base leading-relaxed text-white/90 sm:text-lg">Parents and students can compare fees and register interest in courses or school tuition. Study online across Pakistan or in class in Jhelum.</p>
    <button type="button" className="mt-5 flex min-h-12 w-full max-w-lg items-center gap-3 rounded-xl border border-white/40 bg-white/10 px-4 py-2 text-left text-base text-white hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white" onClick={()=>{
      const field = document.getElementById('directory-search');
      field?.focus({preventScroll:true});
      field?.scrollIntoView({block:'center'});
    }}><Search className="size-5 shrink-0 text-[#e9ca7a]" aria-hidden/>Search all 12 schools by subject</button>
    <div className="mt-4 flex flex-col gap-3 sm:flex-row lg:flex-col xl:flex-row"><Button size="lg" className="h-auto min-h-12 bg-[#e9ca7a] px-6 text-[#102e2a] hover:bg-[#f3dca0]" asChild><Link to="/find-a-course">Find your course <ArrowRight/></Link></Button><Button variant="outline" size="lg" className="h-auto min-h-12 border-white/50 bg-transparent text-white hover:bg-white/10 hover:text-white" asChild><Link to="/find-a-course?area=tuition">School tuition <ArrowRight/></Link></Button></div>
    <div className="flex flex-wrap items-center gap-x-5"><Link to="/apply" className="mt-5 inline-flex min-h-11 items-center text-sm font-semibold text-white underline">Plan your application</Link><Link to="/tuition/plan" className="mt-5 inline-flex min-h-11 items-center text-sm font-semibold text-[#f1d591] underline underline-offset-4">School tuition planner</Link><a href="#how-it-works"  className="mt-5 inline-flex min-h-11 items-center text-sm font-semibold text-white underline underline-offset-4">See how learning works</a></div>
   </div>
  </div>
  </div>
  <div className="mx-auto max-w-[1440px] px-5 pb-7 sm:px-8 lg:px-10 xl:px-14">
   <div className="flex flex-col justify-between gap-4 border-t border-white/25 pt-5 text-sm sm:flex-row sm:items-end">
    <div className="flex flex-wrap gap-x-6 gap-y-3 font-semibold"><span className="flex items-center gap-2"><Video className="size-4 text-[#e9ca7a]"/>Online across Pakistan</span><span className="flex items-center gap-2"><School className="size-4 text-[#e9ca7a]"/>In class in Jhelum</span></div>
    <div className="flex flex-wrap items-center gap-3"><p className="text-xs text-white/75">Illustrative learning scenes</p>{allowed&&!failed&&<button type="button" onClick={()=>setPaused(value=>!value)} aria-label={paused?'Play background animation':'Pause background animation'} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/40 px-4 text-xs font-semibold text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">{paused?<Play className="size-3"/>:<Pause className="size-3"/>}{paused?'Play':'Pause'}</button>}</div>
   </div>
  </div>
 </section>;
}
