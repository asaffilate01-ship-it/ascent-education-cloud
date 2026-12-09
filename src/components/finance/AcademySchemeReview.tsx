import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import {useAuth} from '@/contexts/AuthContext';
import {supabase} from '@/integrations/supabase/client';
import {PAKISTAN_ACADEMY_PROGRAMMES} from '@/lib/pakistanTradingAcademy';
import {REVIEW_VERSION,readSchemeReview,type SchemeReview} from '../../../supabase/functions/_shared/zakstrader-review-contract';

export default function AcademySchemeReview(){
 const {user}=useAuth();
 if(!user?.id||!user.tenantId||!user.roles?.includes(user.role)||(user.role!=='centre_director'&&user.role!=='programme_leader'))return null;
 return <Review key={JSON.stringify([user.id,user.tenantId,user.role,user.roles])} role={user.role}/>;
}
function Review({role}:{role:'centre_director'|'programme_leader'}){
 const [selected,setSelected]=useState<string>(PAKISTAN_ACADEMY_PROGRAMMES[0].id);
 const [status,setStatus]=useState<'idle'|'checking'|'verified'|'unavailable'>('idle');
 const [draft,setDraft]=useState<SchemeReview|null>(null);
 const [week,setWeek]=useState(1);
 const generation=useRef(0),active=useRef(false),lock=useRef(false);
 useEffect(()=>{active.current=true;return()=>{active.current=false;generation.current++;};},[]);
 const programme=PAKISTAN_ACADEMY_PROGRAMMES.find(p=>p.id===selected)!;
 async function verify(){
  if(lock.current||!active.current)return;
  lock.current=true;const request=++generation.current;setStatus('checking');setDraft(null);setWeek(1);
  try{
   const result=await supabase.functions.invoke('unipathway-zakstrader-scheme-review',{body:{version:REVIEW_VERSION,programmeId:selected,role}});
   if(!active.current||request!==generation.current)return;
   const receipt=result.error?null:readSchemeReview(result.data,selected);
   if(!receipt){setStatus('unavailable');return;}
   setDraft(receipt);setStatus('verified');
  }catch{if(active.current&&request===generation.current)setStatus('unavailable');}
  finally{lock.current=false;}
 }
 const selectedWeek=draft?.weeks.find(w=>w.week===week);
 return <details className="surface-card mb-6 min-w-0 rounded-xl border p-4 sm:p-5">
  <summary className="min-h-11 cursor-pointer font-semibold">UniPathway Trading Academy · academic scheme review</summary>
  <div className="space-y-4">
   <p className="text-sm text-muted-foreground">Review the existing Pakistan course outline locally. An explicit authorised check can retrieve the versioned draft scheme from the academic curriculum service. No learner information, payment, UK fee schedule, live order, timetable invitation or grading authority is transferred.</p>
   <label className="block text-sm font-semibold">Proposed trading programme<select className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3" value={selected} disabled={status==='checking'} onChange={e=>{if(!PAKISTAN_ACADEMY_PROGRAMMES.some(p=>p.id===e.target.value))return;generation.current++;setSelected(e.target.value);setDraft(null);setStatus('idle');setWeek(1);}}>{PAKISTAN_ACADEMY_PROGRAMMES.map(p=><option value={p.id} key={p.id}>{p.title}</option>)}</select></label>
   <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">{[['Weeks',programme.weeks],['Proposed teaching hours',programme.weeks*4.5],['Proposed sessions',programme.weeks*3]].map(([label,value])=><div key={label} className="rounded-lg border p-3"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 text-lg font-semibold tabular-nums">{value}</dd></div>)}</dl>
   <details className="rounded-lg border p-3"><summary className="min-h-11 cursor-pointer text-sm font-semibold">Local public outline ({programme.weeks} weeks)</summary><ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">{programme.themes.map((theme,i)=><li key={i}>{theme}</li>)}</ol></details>
   <Button type="button" variant="outline" className="min-h-11" disabled={status==='checking'} onClick={()=>void verify()}>{status==='checking'?'Verifying draft…':'Retrieve authorised draft scheme'}</Button>
   {status==='unavailable'&&<p role="status" className="rounded-lg border p-3 text-sm">The remote scheme could not be verified. The local outline remains available. Confirm the institutional session, centre configuration and provider activation with the administrator.</p>}
   {status==='verified'&&draft&&<section className="rounded-xl border p-4 space-y-3" aria-label="Verified draft scheme"><p role="status" className="text-sm font-semibold">Draft scheme receipt verified for this request. Academic approval is still required.</p><h3 className="font-semibold break-words">{draft.title}</h3>
    <label className="block text-sm">Draft teaching week<select className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3" value={week} onChange={e=>setWeek(Number(e.target.value))}>{draft.weeks.map(w=><option key={w.week} value={w.week}>Week {w.week} · {w.theme}</option>)}</select></label>
    {selectedWeek&&<div className="grid gap-2 sm:grid-cols-3">{selectedWeek.sessions.map(s=><article key={s.id} className="min-w-0 rounded-lg border p-3"><p className="text-xs font-medium text-muted-foreground">Session {s.session} · {s.durationMinutes} mins</p><h4 className="mt-2 font-semibold capitalize break-words">{s.activity} · {s.moduleId.replace(/-/g,' ')}</h4><p className="mt-2 text-xs break-words">{s.tutorRole}</p><p className="mt-1 text-xs text-muted-foreground">{s.lab}</p></article>)}</div>}
    <details className="rounded-lg border p-3"><summary className="min-h-11 cursor-pointer text-sm font-semibold">Proposed capstone and evidence</summary><h4 className="mt-2 font-semibold">{draft.capstone.title}</h4><p className="mt-1 text-sm break-words">{draft.capstone.task}</p><ul className="mt-2 list-disc pl-5 space-y-1 text-sm">{draft.capstone.evidence.map((e,i)=><li key={i}>{e}</li>)}</ul></details>
    <Button variant="outline" onClick={()=>{generation.current++;setDraft(null);setStatus('idle');}}>Clear retrieved draft</Button>
   </section>}
   <p className="text-xs text-muted-foreground">Use the separate Jhelum teaching planner and authorised scheduler after independent tutor, curriculum and room approval. The draft cannot create a lesson or publish a course.</p>
   <Link to="/trading-academy#trading-programmes" className="inline-flex min-h-11 items-center text-sm font-semibold underline">View the Pakistan public catalogue</Link>
  </div>
 </details>;
}
