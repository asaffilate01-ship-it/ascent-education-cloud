import {useState,useRef} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Button} from '@/components/ui/button';
import {db} from '@/lib/db';
import {useAuth} from '@/contexts/AuthContext';
import {activeClassroomCentre,activeClassroomTeacher} from '@/lib/classroomScope';

type Mark='present'|'late'|'absent'|'excused'|'unmarked';
type Source='room_observation'|'reviewed_teams_report'|'staff_review';
type Row={id:string;name:string;allocation:'remote'|'in_class';mark:Mark;revision:number;source:Source|null;note:string|null;marked_at:string|null};
type Snapshot={can_manage:boolean;starts_at:string;ends_at:string;status:string;rows:Row[]};
const marks:Mark[]=['unmarked','present','late','absent','excused'];
const sources:Source[]=['room_observation','reviewed_teams_report','staff_review'];
const sourceLabel:Record<Source,string>={room_observation:'Observed in classroom',reviewed_teams_report:'Teams report reviewed by staff',staff_review:'Other staff-confirmed evidence'};
function readRegister(v:unknown):Snapshot{
 const s=v as Snapshot;
 if(!s||typeof s.can_manage!=='boolean'||!Number.isFinite(Date.parse(s.starts_at))||!Number.isFinite(Date.parse(s.ends_at))||typeof s.status!=='string'||!Array.isArray(s.rows)||s.rows.some(r=>!r||typeof r.id!=='string'||typeof r.name!=='string'||!['remote','in_class'].includes(r.allocation)||!marks.includes(r.mark)||!Number.isSafeInteger(r.revision)||r.revision<0||(r.source!==null&&!sources.includes(r.source))||(r.note!==null&&typeof r.note!=='string'))||new Set(s.rows.map(r=>r.id)).size!==s.rows.length)throw Error('Register could not be verified');
 return s;
}
export default function SessionRegister({sessionId}:{sessionId:string}){
 const {user}=useAuth();
 const centre=activeClassroomCentre(user);
 const key=JSON.stringify([sessionId,user?.id,centre,user?.role,user?.roles?.join(',')]);
 return centre?<Register key={key} sessionId={sessionId}/>:null;
}
function Register({sessionId}:{sessionId:string}){
 const {user}=useAuth();
 const centre=activeClassroomCentre(user), teacher=activeClassroomTeacher(user);
 const [opened,setOpened]=useState(false);
 const q=useQuery({queryKey:['lesson-register',sessionId,user?.id,centre,user?.role,user?.roles?.join(',')],enabled:opened&&!!centre,queryFn:async()=>{
  const r=await db.rpc('get_uni_session_register',{p_session:sessionId});
  if(r.error)throw Error('Register unavailable');
  const s=readRegister(r.data);
  if(!teacher&&(s.can_manage||s.rows.some(row=>row.id!==user?.id)))throw Error('Unexpected register scope');
  return s;
 }});
 const s=q.data;
 const manager=teacher&&s?.can_manage===true;
 const editable=manager&&!!s&&Date.now()>=Date.parse(s.starts_at)&&!['cancelled','deleted'].includes(s.status);
 const reportReady=!!s&&Date.now()>=Date.parse(s.ends_at);
 return <section id="session-register" className="rounded-xl border bg-card p-4 sm:p-5 space-y-3">
  <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold">Lesson attendance register</h2><p className="text-xs text-muted-foreground">Physical and remote attendance for this individual lesson.</p></div><Button variant="outline" onClick={()=>setOpened(v=>!v)}>{opened?'Hide register':'Open register'}</Button></div>
  {opened&&<>
   {q.isFetching&&<p role="status">Checking register…</p>}
   {q.isError&&<p role="alert">Register unavailable. Check your class access and database deployment.</p>}
   <Button variant="outline" disabled={q.isFetching} onClick={()=>void q.refetch()}>Refresh register</Button>
   {s&&!q.isError&&<>
    {manager&&<><div className="grid grid-cols-2 sm:grid-cols-5 gap-2">{marks.map(mark=><div className="rounded-lg border p-2" key={mark}><p className="capitalize text-xs">{mark}</p><p className="text-lg font-bold">{s.rows.filter(r=>r.mark===mark).length}</p></div>)}</div>
    <p className="text-sm text-muted-foreground">Allocation is not proof of attendance. Only mark attendance after observing the learner or reviewing evidence. Microsoft report retrieval is separate. Marks are session-specific and do not yet update the legacy daily register.</p>
    {!editable&&<p className="text-sm">Marking opens when the lesson starts. Cancelled lessons cannot be marked.</p>}</>}
    {!s.rows.length&&<p>No eligible invited learners in this register.</p>}
    {s.rows.map(row=>manager?<RegisterRow key={row.id+':'+row.revision} row={row} sessionId={sessionId} editable={editable&&!q.isFetching} reportReady={reportReady} refresh={()=>q.refetch()}/>:<article className="rounded-lg border p-3" key={row.id}><p className="text-sm">Planned attendance: {row.allocation==='in_class'?'In class':'Remote'}</p><p className="font-semibold capitalize">Attendance: {row.mark}</p>{row.marked_at&&<p className="text-xs text-muted-foreground">Confirmed by staff</p>}</article>)}
   </>}
  </>}
 </section>;
}
function RegisterRow({row,sessionId,editable,reportReady,refresh}:{row:Row;sessionId:string;editable:boolean;reportReady:boolean;refresh:()=>Promise<unknown>}){
 const [mark,setMark]=useState<Mark>(row.mark),[source,setSource]=useState<Source>(row.source|| (row.allocation==='in_class'?'room_observation':'staff_review')),[note,setNote]=useState(row.note||''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[uncertain,setUncertain]=useState(false);
 const lock=useRef(false);
 const validSource=source==='staff_review'||(source==='room_observation'&&row.allocation==='in_class')||(source==='reviewed_teams_report'&&row.allocation==='remote'&&reportReady);
 const changed=mark!==row.mark||source!==row.source||note.trim()!==(row.note||'');
 async function save(){
  if(lock.current||!editable||!validSource||!changed||note.trim().length<3||uncertain)return;
  lock.current=true;setBusy(true);setMessage('');
  try{
   const r=await db.rpc('mark_uni_session_attendance',{p_session:sessionId,p_student:row.id,p_mark:mark,p_source:source,p_note:note.trim(),p_revision:row.revision});
   if(r.error||r.data!==row.revision+1)throw Error('Unconfirmed save');
   setUncertain(true);setMessage('Saved. Refreshing confirmed register…');
   await refresh();
  }catch{setUncertain(true);setMessage('Save not confirmed. Refresh register before making another change.');}
  finally{setBusy(false);lock.current=false;}
 }
 return <article className="rounded-lg border p-3 space-y-2"><div className="flex flex-wrap justify-between gap-2"><p className="font-medium break-words">{row.name}</p><span className="text-xs">{row.allocation==='in_class'?'In class':'Remote'} · <span className="capitalize">{row.mark}</span></span></div>
 <fieldset disabled={!editable||busy||uncertain} className="grid gap-2 sm:grid-cols-2">
 <label className="text-sm">Attendance mark<select className="block w-full min-h-11 rounded border bg-background p-2 capitalize" value={mark} onChange={e=>setMark(e.target.value as Mark)}>{marks.map(m=><option key={m} value={m}>{m}</option>)}</select></label>
 <label className="text-sm">Evidence source<select className="block w-full min-h-11 rounded border bg-background p-2" value={source} onChange={e=>setSource(e.target.value as Source)}>{sources.filter(s=>s==='staff_review'||s==='room_observation'&&row.allocation==='in_class'||s==='reviewed_teams_report'&&row.allocation==='remote'&&reportReady||s===source).map(s=><option key={s} value={s}>{sourceLabel[s]}</option>)}</select></label>
 <label className="text-sm sm:col-span-2">Evidence or correction note<textarea maxLength={500} className="block w-full rounded border bg-background p-2" value={note} onChange={e=>setNote(e.target.value)} placeholder="Brief factual evidence; avoid sensitive personal details."/></label>
 <Button className="sm:w-fit" disabled={!validSource||!changed||note.trim().length<3} onClick={()=>void save()}>{busy?'Saving…':'Save mark'}</Button>
 </fieldset>{message&&<p role="status" className="text-sm">{message}</p>}</article>;
}
