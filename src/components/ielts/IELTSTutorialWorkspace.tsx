import {useCallback,useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {useAuth} from '@/contexts/AuthContext';
import {db} from '@/lib/db';
import {pakistanClassTime} from '@/lib/classroomExperience';
import {readTutorialWorkspace,slotReceipt,tutorialManager,tutorialRole,tutorialStart,tutorialTopics,type TutorialRole,type TutorialSlot,type TutorialStatus,type TutorialWorkspace,type TutorialTopic,type TutorialMode} from '@/lib/ieltsTutorials';
const field='mt-1 block w-full min-h-11 rounded-lg border bg-background px-3 py-2 text-sm';
type Request={rpc:string;args:Record<string,unknown>;valid:(value:unknown)=>boolean;label:string};
export default function IELTSTutorialWorkspace(){
 const {user}=useAuth();
 if(!user?.id||!user.tenantId||!user.roles?.includes(user.role)||!tutorialRole(user.role))return null;
 return <Workspace key={JSON.stringify([user.id,user.tenantId,user.role,user.roles])} tenant={user.tenantId} actor={user.id} role={user.role}/>;
}
function Workspace({tenant,actor,role}:{tenant:string;actor:string;role:TutorialRole}){
 const [data,setData]=useState<TutorialWorkspace|null>(null),[loading,setLoading]=useState(false),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [selected,setSelected]=useState(''),[start,setStart]=useState(''),[mode,setMode]=useState<TutorialMode>('in_class'),[topic,setTopic]=useState<TutorialTopic>('speaking'),[room,setRoom]=useState('');
 const [participantFilter,setParticipantFilter]=useState<'all'|'lecturer'|'student'>('all'),[search,setSearch]=useState('');
 const active=useRef(true),lock=useRef(false),pending=useRef<Request|null>(null);const [uncertain,setUncertain]=useState(false);
 const manager=tutorialManager(role);
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 const refresh=useCallback(async()=>{
  setLoading(true);setError('');setData(null);
  try{const q=await db.rpc('get_ielts_tutorial_workspace',{p_tenant:tenant,p_role:role});if(q.error)throw Error();const w=readTutorialWorkspace(q.data,tenant,actor,role);if(active.current)setData(w);}
  catch{if(active.current)setError('Tutorial booking is unavailable or its database setup could not be verified. No availability or reservation is assumed.');}
  finally{if(active.current){setLoading(false);setLoaded(true);}}
 },[tenant,actor,role]);
 async function run(request:Request){
  if(lock.current)return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  const attempt=pending.current||request;pending.current=attempt;
  try{
   const q=await db.rpc(attempt.rpc,attempt.args);if(q.error||!attempt.valid(q.data))throw Error();
   pending.current=null;if(active.current){setUncertain(false);setNotice(attempt.label);await refresh();}
  }catch{if(active.current){setUncertain(true);setError('Action not confirmed. Retry this exact request, or refresh and reconcile the recorded availability before making another request.');}}
  finally{lock.current=false;if(active.current)setBusy(false);}
 }
 function approve(id:string,kind:'student'|'lecturer',approved:boolean){
  if(!manager||busy||uncertain||!data?.eligible)return;
  if(!window.confirm((approved?'Approve':'Withdraw approval for')+' this '+(kind==='lecturer'?'IELTS tutor':'learner')+'?'))return;
  void run({rpc:'set_ielts_tutorial_participant',args:{p_tenant:tenant,p_role:role,p_request:crypto.randomUUID(),p_user:id,p_kind:kind,p_enabled:approved},valid:v=>{const r=v as Record<string,unknown>|null;return !!r&&r.tenant_id===tenant&&r.user_id===id&&r.kind===kind&&r.approved===approved;},label:'Participant approval recorded.'});
 }
 function command(action:'book'|'cancel'|'complete',slot:TutorialSlot){
  if(!data?.eligible||busy||uncertain)return;
  if(!window.confirm(action==='book'?'Reserve this 25-minute tutorial? This does not create a Teams meeting or charge your account.':action==='cancel'?'Cancel this appointment? A replacement slot must be published separately.':'Record that this appointment was completed? This is not an attendance mark or score.'))return;
  const status:TutorialStatus=action==='book'?'booked':action==='cancel'?'cancelled':'completed';
  void run({rpc:'manage_ielts_tutorial_slot',args:{p_tenant:tenant,p_role:role,p_request:crypto.randomUUID(),p_action:action,p_slot:slot.id,p_revision:slot.revision},valid:v=>slotReceipt(v,tenant,slot.id,slot.revision+1,status),label:action==='book'?'Tutorial reservation confirmed. Your centre must arrange any online meeting separately.':action==='cancel'?'Tutorial cancellation confirmed.':'Staff-reported tutorial completion recorded.'});
 }
 const tutors=data?.participants.filter(p=>p.kind==='lecturer'&&p.approved)||[];
 const selectedTutor=manager?selected:actor,iso=tutorialStart(start);
 const publishReady=!!data?.eligible&&(manager?tutors.some(t=>t.id===selectedTutor):role==='lecturer')&&!!iso&&(mode==='online'||!!room.trim());
 function publish(){
  if(!publishReady||busy||uncertain)return;
  const id=crypto.randomUUID();
  void run({rpc:'manage_ielts_tutorial_slot',args:{p_tenant:tenant,p_role:role,p_request:crypto.randomUUID(),p_action:'publish',p_slot:id,p_revision:0,p_tutor:selectedTutor,p_start:iso,p_mode:mode,p_topic:topic,p_room:mode==='in_class'?room.trim():null},valid:v=>slotReceipt(v,tenant,id,1,'open'),label:'A 25-minute tutorial slot was published.'});
 }
 const visibleMembers=(data?.participants||[]).filter(p=>(participantFilter==='all'||p.kind===participantFilter)&&p.name.toLowerCase().includes(search.trim().toLowerCase()));
 return <section className="surface-card p-4 sm:p-5 space-y-4" aria-labelledby="ielts-tutorial-heading">
  <div className="flex flex-wrap justify-between items-start gap-3"><div><h3 id="ielts-tutorial-heading" className="text-lg font-semibold">Individual IELTS tutorials</h3><p className="mt-1 text-sm text-muted-foreground">25-minute speaking, writing and skills appointments for explicitly approved learners and tutors. Times are Pakistan time. No fees or lesson credits are charged here.</p></div><Button type="button" variant="outline" disabled={busy||loading} onClick={()=>void refresh()}>{loading?'Checking…':loaded?'Refresh tutorial availability':'Check tutorial availability'}</Button></div>
  {notice&&<p role="status" className="text-sm">{notice}</p>}{error&&<p role="alert" className="rounded-lg border p-3 text-sm">{error}</p>}
  {uncertain&&<div className="flex flex-wrap gap-2"><Button type="button" disabled={busy} onClick={()=>{if(pending.current)void run(pending.current);}}>Retry exact action</Button><Button type="button" variant="outline" disabled={busy||loading||!data} onClick={()=>{if(window.confirm('Have you reviewed the refreshed records and resolved the uncertain action?')){pending.current=null;setUncertain(false);setError('');}}}>I reconciled the records</Button></div>}
  {!loaded&&!loading&&<p className="text-sm text-muted-foreground">Check verified availability before booking or publishing a tutorial.</p>}
  {data&&!data.enabled&&<p className="rounded-lg border p-3 text-sm">Individual tutorials are not activated for this centre. Ask the centre team about the existing tutor support.</p>}
  {data?.enabled&&!data.eligible&&<p className="rounded-lg border p-3 text-sm">Your tutorial participation has not been approved. Contact your centre coordinator.</p>}
  {data?.enabled&&data.eligible&&<>
   {manager&&<details className="rounded-lg border p-3"><summary className="cursor-pointer font-semibold">Approve tutors and learners</summary><p className="mt-2 text-sm text-muted-foreground">Only eligible centre members are listed. Confirm tutorial entitlement and tutor suitability offline; this approval does not create a paid subscription.</p><div className="mt-3 grid gap-2 sm:grid-cols-2"><label className="text-sm">Filter roles<select className={field} value={participantFilter} onChange={e=>setParticipantFilter(e.target.value as typeof participantFilter)}><option value="all">All</option><option value="lecturer">Tutors</option><option value="student">Learners</option></select></label><label className="text-sm">Search name<Input className="mt-1" value={search} onChange={e=>setSearch(e.target.value)} /></label></div>
    <div className="mt-3 max-h-64 overflow-auto divide-y">{visibleMembers.map(p=><div className="flex flex-wrap justify-between gap-2 py-2 text-sm" key={p.id+':'+p.kind}><span className="min-w-0 break-words">{p.name} · {p.kind==='lecturer'?'Tutor':'Learner'} · {p.approved?'Approved':'Not approved'}</span><Button type="button" size="sm" variant="outline" disabled={busy||uncertain} onClick={()=>approve(p.id,p.kind,!p.approved)}>{p.approved?'Withdraw':'Approve'}</Button></div>)}{!visibleMembers.length&&<p className="text-sm">No matching eligible members in this snapshot.</p>}</div>
   </details>}
   {(manager||role==='lecturer')&&<details className="rounded-lg border p-3"><summary className="cursor-pointer font-semibold">Publish tutorial availability</summary><fieldset disabled={busy||uncertain} className="mt-3 min-w-0 grid gap-3 sm:grid-cols-2">
    {manager&&<label className="text-sm">Approved tutor<select className={field} value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Choose tutor</option>{tutors.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>}
    <label className="text-sm">Start (Pakistan time)<Input className="mt-1" type="datetime-local" value={start} onChange={e=>setStart(e.target.value)}/></label><label className="text-sm">Skill or topic<select className={field} value={topic} onChange={e=>setTopic(e.target.value as TutorialTopic)}>{tutorialTopics.map(t=><option key={t} value={t}>{t}</option>)}</select></label>
    <label className="text-sm">Delivery<select className={field} value={mode} onChange={e=>setMode(e.target.value as TutorialMode)}><option value="in_class">In class</option><option value="online">Online — meeting arranged separately</option></select></label>{mode==='in_class'&&<label className="text-sm">Confirmed room label<Input className="mt-1" value={room} maxLength={120} onChange={e=>setRoom(e.target.value)}/></label>}
    <div className="sm:col-span-2"><p className="mb-2 text-xs text-muted-foreground">Duration is 25 minutes. Publish within the next 60 days. Existing classroom clashes are checked on publication and booking.</p><Button type="button" disabled={!publishReady||busy||uncertain} onClick={publish}>Publish 25-minute slot</Button></div>
   </fieldset></details>}
   <div className="space-y-2"><h4 className="font-semibold">{role==='student'?'Available tutorials and my reservations':'Tutorial timetable'}</h4>
    {!data.slots.length?<p className="rounded-lg border p-3 text-sm">No matching tutorial slots are recorded.</p>:<div className="grid gap-2 lg:grid-cols-2">{data.slots.map(slot=>{
     const future=Date.parse(slot.starts_at)>Date.now(),finished=Date.parse(slot.ends_at)<=Date.now(),staff=manager||role==='lecturer'&&slot.tutor_id===actor;
     return <article className="min-w-0 rounded-lg border p-3 space-y-2" key={slot.id}><div className="flex flex-wrap justify-between gap-2"><h5 className="font-semibold capitalize">{slot.topic} tutorial</h5><span className="text-xs font-medium capitalize">{slot.status}</span></div><p className="text-sm break-words">{slot.tutor_name} · {pakistanClassTime(slot.starts_at)} PKT · 25 min</p><p className="text-sm break-words">{slot.mode==='online'?'Online — meeting arranged separately':'In class · '+slot.room}</p>{slot.student_name&&<p className="text-sm break-words">Learner: {slot.student_name}</p>}
     <div className="flex flex-wrap gap-2">{role==='student'&&slot.status==='open'&&future&&<Button type="button" disabled={busy||uncertain} onClick={()=>command('book',slot)}>Reserve tutorial</Button>}{(staff&&['open','booked'].includes(slot.status)||role==='student'&&slot.status==='booked'&&slot.student_id===actor&&future)&&<Button type="button" variant="outline" disabled={busy||uncertain} onClick={()=>command('cancel',slot)}>Cancel</Button>}{staff&&slot.status==='booked'&&finished&&<Button type="button" variant="outline" disabled={busy||uncertain} onClick={()=>command('complete',slot)}>Record completion</Button>}</div></article>;
    })}</div>}
   </div>
   <p className="text-xs text-muted-foreground">Appointments are separate from Teams invitations and formal lesson attendance. A later change to the main class timetable needs coordinator review; this pilot does not modify the existing classroom scheduler.</p>
  </>}
 </section>;
}
