import {useState} from 'react';
import {Link} from 'react-router-dom';
import {db} from '@/lib/db';
import {programmeSchool} from '@/lib/schoolRoutes';
import {batch,candidates,checkedProposals,type Programme,type Proposal,type Unit} from '@/lib/learning/intakeReview';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import StaffTaskBoard from '@/components/StaffTaskBoard';

type Props={tenant:string;school:string;programmes:Programme[];modules:Unit[];director:boolean};
export default function IntakeReview({tenant,school,programmes,modules,director}:Props){
 const [data,setData]=useState<Proposal[]>();
 const [busy,setBusy]=useState(false),[failed,setFailed]=useState(false);
 const [query,setQuery]=useState(''),[day,setDay]=useState('');
 const [task,setTask]=useState<{title:string;detail:string}>();
 const matches=(code:string|null)=>!school||programmeSchool(code)?.slug===school;
 const routes=programmes.filter(p=>p.course_number&&matches(p.course_number)&&Object.hasOwn(candidates,p.course_number));
 async function load(){
  setBusy(true);setFailed(false);setData(undefined);setDay('');setQuery('');
  try{
   const r=await db.from('uni_teaching_review_queue').select('tenant_id,programme_id,module_id,programme_code,module_code,module_title,lesson_sections,proposed_on,start_time,end_time,room,capacity,batch')
    .eq('tenant_id',tenant).eq('batch',batch).order('proposed_on').limit(70);
   if(r.error)throw r.error;
   setData(checkedProposals(r.data,tenant,programmes,modules));
  }catch{setFailed(true)}finally{setBusy(false)}
 }
 const records=data?.filter(r=>matches(r.programme_code))??[];
 const visible=records.filter(r=>(!day||r.proposed_on===day)&&[r.module_code,r.module_title,r.room,r.programme_code].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 return <section aria-label="Private teaching review" className="surface-card mb-4 min-w-0 space-y-4 p-4 sm:p-6">
  <div className="flex flex-wrap items-center justify-between gap-3">
   <div><p className="text-xs font-semibold uppercase tracking-wide text-primary">January 2027 · Private</p>
   <h2 className="text-lg font-bold">Lesson drafts and proposed timetable</h2></div>
   <Button variant="outline" disabled={busy} className="min-h-11" onClick={load}>{busy?'Checking records…':data?'Refresh drafts':'Review lesson drafts'}</Button>
  </div>
  <p className="text-sm text-muted-foreground">Pakistan time · Tutor keys included. No room or teacher is booked here. Verify availability, teaching rights and the live calendar separately.</p>
  {failed&&<p role="alert">The centre’s review queue could not be verified. Refresh the programme records and try again.</p>}
  {data&&<>
   <div className="flex flex-wrap gap-3">
    <label className="min-w-0 flex-1 text-sm">Search drafts<Input className="mt-1 min-h-11" type="search" placeholder="Subject, code or room" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    <label className="text-sm">Proposed date<select className="mt-1 block min-h-11 rounded-lg border bg-background px-3" value={day} onChange={e=>setDay(e.target.value)}>
     <option value="">All dates</option>{[...new Set(records.map(r=>r.proposed_on))].map(d=><option key={d}>{d}</option>)}
    </select></label>
   </div>
   <p role="status" className="text-sm">{visible.length} of {records.length} visible drafts in this selection</p>
   {!visible.length&&<p>No matching drafts are available to this account.</p>}
   <div className="divide-y">{visible.map(r=><details className="py-2 text-sm" key={r.module_id}>
    <summary className="min-h-11 cursor-pointer py-2 font-semibold">{r.module_title} · {r.module_code}
     <span className="mt-1 block font-normal text-muted-foreground">{r.proposed_on} · {r.start_time.slice(0,5)}–{r.end_time.slice(0,5)} · {r.room} · {r.capacity} seats</span>
    </summary>
    <div className="max-w-3xl space-y-4 rounded-lg bg-muted/50 p-4">
     {r.lesson_sections.map((part,i)=><div key={i}><h3 className="font-semibold">{part.label}</h3><p className="mt-1 whitespace-pre-wrap break-words">{part.text}</p></div>)}
     <Button variant="outline" disabled={!!task} onClick={()=>setTask({title:'Review teaching draft · '+r.module_code,detail:'Check '+r.module_title+' against the specification. Review tutor eligibility and room capacity for '+r.proposed_on+' '+r.start_time.slice(0,5)+' PKT, '+r.room+'. Keep approval and booking separate.'})}>Prepare review task</Button>
    </div>
   </details>)}</div>
  </>}
  {task&&<div className="space-y-3 rounded-xl border p-3"><Button variant="outline" onClick={()=>setTask(undefined)}>Close task board</Button><StaffTaskBoard initialDraft={task}/></div>}
  {routes.length>0&&<details><summary className="min-h-11 cursor-pointer py-3 font-semibold">Qualification title checks · {routes.length}</summary>
    <p className="text-sm">Research candidates only. Verify the current specification, centre and site permission, unit mapping and assessment rights before any change.</p>
    {routes.map(p=>{
     const c=candidates[p.course_number!];
     return <article key={p.id} className="mt-3 space-y-2 rounded-lg border p-4 text-sm">
      <h3 className="font-semibold">{p.course_number} · {p.awarding_body} · {p.title}</h3>
      <a className="block py-2 text-primary underline" href={c.url} target="_blank" rel="noreferrer">{c.issuer} · {c.award} · {c.reference} ↗</a>
      <p>{c.gap}</p>
      {director&&<Link className="inline-block py-3 font-semibold underline" to="/director/specifications">Review specifications</Link>}
     </article>
    })}
  </details>}
 </section>
}
