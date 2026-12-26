import WeeklyBoard from './WeeklyBoard';
import {weeklyPreview,type WeeklyReview} from '@/lib/learning/weeklyPreview';
import {pagedRows,rowsByIds} from '@/lib/pagedRows';
import {intakeCoverage,needsReview,type Coverage,type CoverageFilter,type Lesson,type Slot,type Assignment} from '@/lib/learning/intakeCoverage';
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
 const [coverage,setCoverage]=useState<Map<string,Coverage>>();
 const [preview,setPreview]=useState<Map<string,WeeklyReview>>();
 const [filter,focusOn]=useState<CoverageFilter|'hours'|'replan'|'blocked'>('all');
 const [busy,setBusy]=useState(false),[failed,setFailed]=useState(false);
 const [query,setQuery]=useState(''),[day,setDay]=useState('');
 const [task,setTask]=useState<{title:string;detail:string}>();
 const matches=(code:string|null)=>!school||programmeSchool(code)?.slug===school;
 const routes=programmes.filter(p=>p.course_number&&matches(p.course_number)&&Object.hasOwn(candidates,p.course_number));
 async function load(){
  setBusy(true);setPreview(undefined);setCoverage(undefined);focusOn('all');setTask(undefined);setFailed(false);setData(undefined);setDay('');setQuery('');
  try{
   const r=await db.from('uni_teaching_review_queue').select('tenant_id,programme_id,module_id,programme_code,module_code,module_title,lesson_sections,proposed_on,start_time,end_time,room,capacity,batch')
    .eq('tenant_id',tenant).eq('batch',batch).order('proposed_on').limit(70);
   if(r.error)throw r.error;
   const proposals=checkedProposals(r.data,tenant,programmes,modules);
   setData(proposals);
   if(!proposals.length)return;
   try{
    const [assignments,lessons,slots]=await Promise.all([
     rowsByIds<Assignment>(proposals.map(p=>p.module_id),ids=>()=>db.from('modules')
      .select('id,tenant_id,programme_id,lecturer_id').eq('tenant_id',tenant).in('id',ids)),
     rowsByIds<Lesson>(proposals.map(p=>p.module_id),ids=>()=>db.from('unipathway_lessons')
      .select('id,tenant_id,module_id,status').eq('tenant_id',tenant).eq('status','published').in('module_id',ids)),
     pagedRows<Slot>(()=>db.from('scheduled_lectures')
      .select('id,tenant_id,module_id,lecturer_id,day_of_week,start_time,end_time,room,is_active,effective_from,effective_until')
      .eq('tenant_id',tenant).eq('is_active',true)),
    ]);
    const checked=intakeCoverage(tenant,proposals,assignments,lessons,slots);
    setPreview(weeklyPreview(proposals,assignments,slots));
    setCoverage(checked);
   }catch{setCoverage(undefined)}
  }catch{setFailed(true)}finally{setBusy(false)}
 }
 const records=data?.filter(r=>matches(r.programme_code))??[];
 const selection=records.filter(r=>(!day||r.proposed_on===day)&&[r.module_code,r.module_title,r.room,r.programme_code].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 function include(p:Proposal,key:typeof filter){
  const review=preview?.get(p.module_id);
  if(key==='hours')return review?.outside;
  if(key==='replan')return review?.candidate?.changed;
  if(key==='blocked')return !review?.candidate;
  return needsReview(coverage!.get(p.module_id)!,key);
 }
 const visible=coverage?selection.filter(r=>include(r,filter)):selection;
 const filters:[typeof filter,string][]=[['all','All proposals'],['content','No published lesson'],['staff','No tutor linked'],['private','Private outlines'],
  ['hours','Outside weekly hours'],['replan','Suggested changes'],['blocked','No option found'],['overlap','Possible clashes'],['room','Room clashes'],['tutor','Tutor clashes'],['module','Module clashes']];
 return <section aria-label="Private teaching review" className="surface-card mb-4 min-w-0 space-y-4 p-4 sm:p-6">
  <div className="flex flex-wrap items-center justify-between gap-3">
   <div><p className="text-xs font-semibold uppercase tracking-wide text-primary">January 2027 · Private</p>
   <h2 className="text-lg font-bold">Lesson drafts and proposed timetable</h2></div>
   <Button variant="outline" disabled={busy||!!task} className="min-h-11" onClick={load}>{busy?'Checking records…':data?'Refresh drafts':'Review lesson drafts'}</Button>
  </div>
  <p className="text-sm text-muted-foreground">Pakistan time · Tutor keys included. No room or teacher is booked here. Verify tutor credentials, availability and the live calendar separately.</p>
  {failed&&<p role="alert">The centre’s review queue could not be verified. Refresh the programme records and try again.</p>}
  {data&&<>
   <div className="flex flex-wrap gap-3">
    <label className="min-w-0 flex-[1_1_13rem] text-sm">Search drafts<Input className="mt-1 min-h-11" type="search" placeholder="Subject, code or room" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    <label className="min-w-0 flex-[1_1_9rem] text-sm sm:grow-0">Proposed date<select className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3" value={day} onChange={e=>setDay(e.target.value)}>
     <option value="">All dates</option>{[...new Set(records.map(r=>r.proposed_on))].map(d=><option key={d}>{d}</option>)}
    </select></label>
   </div>
   {records.length>0&&(busy?<p role="status">Checking the timetable and lesson records…</p>:coverage?
    <div className="space-y-3 rounded-xl bg-muted/50 p-3">
     <h3 className="font-semibold">Teaching preparation</h3>
     <div role="group" aria-label="Filter by preparation status" className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,max(7rem,22%)),1fr))] gap-2">
      {filters.map(([key,label])=><button key={key} type="button" aria-pressed={filter===key}
       onClick={()=>focusOn(key)} className="min-h-11 min-w-0 rounded-lg border bg-background px-2 py-3 text-left text-sm [overflow-wrap:anywhere] aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground">
       <span className="block text-xl font-bold tabular-nums">{selection.filter(p=>include(p,key)).length}</span>{label}
      </button>)}
     </div>
     <p className="text-sm">Weekly preview · Monday to Friday, 09:00–12:00, 14:00–17:00 or 18:00–21:00 PKT. Suggestions keep the original room and week and compare all visible schools, linked tutors and programmes. Confirm dated assignments, external calendars, tutor eligibility and availability before booking.</p>
     <p className="text-xs leading-relaxed">Filters count selected drafts. We check all visible proposals and timetable entries at this centre. Each overlapping session counts once, even if both room and tutor match. Check recurring slots, alternative room names and external bookings separately.</p>
    </div>:<p role="alert">Lesson coverage, tutor links and possible clashes could not be checked. Refresh drafts to retry.</p>)}
   <p role="status" className="text-sm">{visible.length} of {records.length} visible drafts in this selection</p>
   {!visible.length&&<p>No matching drafts are available to this account.</p>}
   {preview&&coverage&&!task&&!!visible.length&&<WeeklyBoard rows={visible} preview={preview} coverage={coverage} prepare={draft=>{
    if(!task)setTask(draft);
    requestAnimationFrame(()=>document.getElementById('weekly-task')?.focus());
   }}/>}
   <div className="divide-y">{visible.map(r=><details className="py-2 text-sm" key={r.module_id}>
    <summary className="min-h-11 cursor-pointer py-2 font-semibold">{r.module_title} · {r.module_code}
     <span className="mt-1 block font-normal text-muted-foreground">{r.proposed_on} · {r.start_time.slice(0,5)}–{r.end_time.slice(0,5)} · {r.room} · {r.capacity} seats</span>
     {coverage&&<Preparation row={coverage.get(r.module_id)!}/>}
    </summary>
    <div className="max-w-3xl space-y-4 rounded-lg bg-muted/50 p-4">
     {preview?.get(r.module_id)&&<Suggestion review={preview.get(r.module_id)!} room={r.room} onTask={(detail)=>setTask({title:'Check weekly timetable · '+r.module_code,detail:r.module_title+' · Original '+r.proposed_on+' '+r.start_time.slice(0,5)+' PKT. '+detail})} disabled={!!task}/>}
     {r.lesson_sections.map((part,i)=><div key={i}><h3 className="font-semibold">{part.label}</h3><p className="mt-1 whitespace-pre-wrap break-words">{part.text}</p></div>)}
     <Link className="mr-4 inline-flex min-h-11 items-center font-semibold text-primary underline" to={(director?'/director':'/programme')+'/course-content?'+new URLSearchParams({programme:r.programme_id,proposal:r.module_id})}>Prepare in course creator</Link>
     <Button variant="outline" disabled={!!task} onClick={()=>setTask({title:'Review teaching draft · '+r.module_code,detail:'Check '+r.module_title+' against the specification. Review tutor eligibility and room capacity for '+r.proposed_on+' '+r.start_time.slice(0,5)+' PKT, '+r.room+'. Keep approval and booking separate.'})}>Prepare review task</Button>
    </div>
   </details>)}</div>
  </>}
  {task&&<div id="weekly-task" tabIndex={-1} className="space-y-3 rounded-xl border p-3"><p className="font-semibold">{task.title}</p><Button variant="outline" onClick={()=>setTask(undefined)}>Close task board</Button><StaffTaskBoard initialDraft={task}/></div>}
  {routes.length>0&&<details><summary className="min-h-11 cursor-pointer py-3 font-semibold">Qualification title checks · {routes.length}</summary>
    <p className="text-sm">Research candidates only. Verify the current specification, centre and site permission, unit mapping and assessment rights before any change.</p>
    {routes.map(p=>{
     const c=candidates[p.course_number!];
     return <article key={p.id} className="mt-3 space-y-2 rounded-lg border p-4 text-sm">
      <h3 className="font-semibold">{p.course_number} · {p.awarding_body} · {p.title}</h3>
      <a className="block py-2 text-primary underline" href={c.url} target="_blank" rel="noreferrer">{c.issuer} · {c.award} · {c.reference} ↗</a>
      <p>{c.gap}</p>
      {director&&<Link className="inline-block py-3 font-semibold underline" to={'/director/specifications?candidate='+encodeURIComponent(p.course_number!)}>Review specifications</Link>}
     </article>
    })}
  </details>}
 </section>
}

function Preparation({row}:{row:Coverage}){
 return <span className="mt-2 flex flex-wrap gap-2 text-xs font-medium">
  <span className="rounded-md bg-muted px-2 py-1">{row.published?row.published+' published '+(row.published===1?'lesson':'lessons'):'No published lesson'}</span>
  <span className="rounded-md bg-muted px-2 py-1">{row.assigned?'Tutor linked · check credentials':'No tutor linked'}</span>
  {row.conflicts>0&&<span className="rounded-md border border-destructive px-2 py-1">Review overlap · {row.conflicts}</span>}
  {row.roomConflicts>0&&<span className="rounded-md border border-destructive px-2 py-1">Room clash · {row.roomConflicts}</span>}
  {row.tutorConflicts>0&&<span className="rounded-md border border-destructive px-2 py-1">Tutor clash · {row.tutorConflicts}</span>}
  {row.moduleConflicts>0&&<span className="rounded-md border border-destructive px-2 py-1">Module clash · {row.moduleConflicts}</span>}
  {row.privateOutline&&<span className="rounded-md bg-muted px-2 py-1">Private outline</span>}
 </span>;
}

function Suggestion({review,room,onTask,disabled}:{review:WeeklyReview;room:string;onTask:(detail:string)=>void;disabled:boolean}){
 const c=review.candidate;
 const label=c?c.date+' · '+c.start+'–'+c.end+' PKT · '+room:'';
 return <section className="space-y-2 rounded-xl border bg-background p-3">
  <h3 className="font-semibold">{review.outside?'Outside weekly teaching hours':!c?'No weekly slot found':c.changed?'Alternative weekly slot':'Original time fits weekly hours'}</h3>
  <p>{c?(c.changed?'Suggested first class · ':'')+label:'No option found in this room. Review room availability and programme clashes.'}</p>
  <p className="text-xs text-muted-foreground">Private preview only. No class, availability or timetable entry has been confirmed.</p>
  {c?.changed&&<Button disabled={disabled} variant="outline" className="min-h-11 h-auto whitespace-normal" onClick={()=>onTask('Review '+label+'. Verify tutor, room, dates and cohort. Approval and booking are separate.')}>Prepare timetable task</Button>}
 </section>
}
