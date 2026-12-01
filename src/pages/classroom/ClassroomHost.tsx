import {useEffect,useRef,useState} from 'react';
import ClassroomDevicesPanel from '@/components/classroom/ClassroomDevicesPanel';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {Button} from '@/components/ui/button';
import {useAuth} from '@/contexts/AuthContext';
import {activeRoleVerified} from '@/lib/roleMembership';
import {db} from '@/lib/db';
import {pakistanClassTime} from '@/lib/classroomExperience';
import {hostRoles,readHostTasks,checkLabels,type HostTask,type Check,type Checks,type HostState} from '@/lib/classroomHost';
export default function ClassroomHost(){
 const {user}=useAuth();
 if(!user?.id||!user.tenantId||!activeRoleVerified(user)||!(hostRoles as readonly string[]).includes(user.role))return <DashboardLayout title="Classroom host"><p role="alert">A verified centre host role is required.</p></DashboardLayout>;
 return <HostWorkspace key={JSON.stringify([user.id,user.tenantId,user.role,user.roles])} tenant={user.tenantId}/>;
}
function HostWorkspace({tenant}:{tenant:string}){
 const [rows,setRows]=useState<HostTask[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(false),[refresh,setRefresh]=useState(0);
 useEffect(()=>{let active=true;setLoading(true);setError(false);setRows([]);
  void (async()=>{try{const r=await db.rpc('get_my_uni_room_hosts');if(r.error)throw Error();const next=readHostTasks(r.data,tenant);if(active)setRows(next);}catch{if(active)setError(true);}finally{if(active)setLoading(false);}})();return()=>{active=false;};
 },[tenant,refresh]);
 return <DashboardLayout title="Classroom host" subtitle="Your assigned physical and hybrid classroom preparation tasks">
  <section className="mb-5 rounded-xl border bg-card p-4 sm:p-5"><div className="flex flex-wrap justify-between gap-3"><div><h2 className="text-lg font-semibold">Room readiness and tutor handoff</h2><p className="mt-1 text-sm text-muted-foreground">Check the room, touch display, audio and tutor connection. This workspace does not include the learner roster or Teams meeting credentials.</p></div><Button variant="outline" disabled={loading} onClick={()=>setRefresh(n=>n+1)}>Refresh assignments</Button></div><p className="mt-2 text-xs text-muted-foreground">Showing up to 100 assignments from the past seven days and next 30 days. All times are Pakistan time.</p></section>
  {loading?<p role="status">Checking your room assignments…</p>:error?<p role="alert">Assignments could not be verified. Refresh or contact your centre.</p>:!rows.length?<p className="rounded-xl border bg-card p-4">No assigned rooms in this period.</p>:<div className="grid gap-4 xl:grid-cols-2">{rows.map(row=><Task key={row.lesson_id+':'+row.revision} row={row} refresh={()=>setRefresh(n=>n+1)}/>)}</div>}
 </DashboardLayout>;
}
function Task({row,refresh}:{row:HostTask;refresh:()=>void}){
 const [checks,setChecks]=useState<Checks>(row.checks),[state,setState]=useState<HostState>(row.state),[note,setNote]=useState(row.note),[busy,setBusy]=useState(false),[error,setError]=useState(''),[uncertain,setUncertain]=useState(false);
 const lock=useRef(false);
 const editable=row.current&&row.editable&&row.state!=='completed'&&!uncertain;
 const all=Object.values(checks).every(Boolean);
 const valid=(state!=='ready'&&state!=='completed'||all)&&(state!=='blocked'||note.trim().length>=5);
 async function save(){
  if(!editable||!valid||lock.current)return;lock.current=true;setBusy(true);setError('');
  try{const r=await db.rpc('save_my_uni_room_host',{p_lesson:row.lesson_id,p_revision:row.revision,p_state:state,p_checks:checks,p_note:note});if(r.error||r.data!==row.revision+1)throw Error();refresh();}
  catch{setUncertain(true);setError('Save not confirmed. Refresh assignments to reconcile before trying again.');}
  finally{lock.current=false;setBusy(false);}
 }
 return <article className="rounded-xl border bg-card p-4 sm:p-5 space-y-3"><div><p className="text-xs font-semibold uppercase text-primary">{row.delivery_mode==='hybrid'?'Hybrid':'Physical'} · {row.room_name}</p><h3 className="mt-1 text-lg font-semibold break-words">{row.title}</h3><p className="text-sm text-muted-foreground">{pakistanClassTime(row.starts_at)} PKT</p></div><p className="font-medium capitalize">Status: {row.current?row.state:'Reconfirmation required'}</p>
 {!row.current&&<p className="text-sm">The lesson changed. Ask the assigned educator to reconfirm your assignment.</p>}
 <fieldset disabled={!editable||busy} className="space-y-3"><legend className="sr-only">Readiness checks</legend>{(Object.keys(checkLabels) as Check[]).map(k=><label key={k} className="flex min-h-11 items-center gap-3 rounded-lg border p-2 text-sm"><input type="checkbox" checked={checks[k]} onChange={e=>setChecks(c=>({...c,[k]:e.target.checked}))}/>{checkLabels[k]}</label>)}
 <label className="block text-sm">Report status<select className="mt-1 block min-h-11 w-full rounded-lg border bg-background p-2" value={state} onChange={e=>setState(e.target.value as HostState)}>{['assigned','ready','blocked',...(row.state==='ready'||row.state==='completed'?['completed']:[])].map(v=><option key={v} value={v}>{v}</option>)}</select></label>
 <label className="block text-sm">Operational note<textarea className="mt-1 block w-full rounded-lg border bg-background p-2" maxLength={500} placeholder="Describe equipment or room issues only; no student details." value={note} onChange={e=>setNote(e.target.value)}/></label>
 <Button disabled={!valid} onClick={()=>void save()}>{busy?'Saving…':'Save readiness report'}</Button></fieldset>
 {error&&<p role="alert">{error}</p>}{row.current&&row.editable&&row.state!=='completed'&&<ClassroomDevicesPanel tenant={row.tenant_id} lessonId={row.lesson_id}/>}<p className="text-xs text-muted-foreground">Ready can be confirmed from 20 minutes before the lesson. Completion records host activity only, not actual teaching duration or attendance.</p>
 </article>;
}
