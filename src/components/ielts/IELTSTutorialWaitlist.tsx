import {useCallback,useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {db} from '@/lib/db';
import {useAuth} from '@/contexts/AuthContext';
import {pakistanClassTime} from '@/lib/classroomExperience';
import {tutorialTopics,type TutorialTopic,type TutorialMode} from '@/lib/ieltsTutorials';
import {readWaitWorkspace,waitReceipt,waitingStatus,waitRole,type WaitRole,type WaitWorkspace,type WaitRequest} from '@/lib/ieltsWaitlist';
type Attempt={id:string;request:string;action:'join'|'withdraw';revision:number;topic:TutorialTopic;mode:TutorialMode};
export default function IELTSTutorialWaitlist(){
 const {user}=useAuth();
 if(!user?.id||!user.tenantId||!user.roles?.includes(user.role)||!waitRole(user.role))return null;
 return <Panel key={JSON.stringify([user.id,user.tenantId,user.role,user.roles])} tenant={user.tenantId} actor={user.id} role={user.role}/>;
}
function Panel({tenant,actor,role}:{tenant:string;actor:string;role:WaitRole}){
 const [data,setData]=useState<WaitWorkspace|null>(null),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [topic,setTopic]=useState<TutorialTopic>('speaking'),[mode,setMode]=useState<TutorialMode>('in_class'),[uncertain,setUncertain]=useState(false);
 const pending=useRef<Attempt|null>(null),active=useRef(true),lock=useRef(false);
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 const refresh=useCallback(async()=>{
  setLoading(true);setData(null);setError('');
  try{const q=await db.rpc('get_ielts_tutorial_waitlist',{p_tenant:tenant,p_role:role});if(q.error)throw Error();const w=readWaitWorkspace(q.data,tenant,actor,role);if(active.current)setData(w);}
  catch{if(active.current)setError('The waiting list could not be verified. No availability notice or request is assumed.');}
  finally{if(active.current){setLoading(false);setLoaded(true);}}
 },[tenant,actor,role]);
 async function save(attempt:Attempt){
  if(lock.current||role!=='student')return;lock.current=true;pending.current=attempt;setBusy(true);setNotice('');setError('');
  try{
   const q=await db.rpc('manage_ielts_tutorial_waitlist',{p_tenant:tenant,p_request:attempt.request,p_action:attempt.action,p_entry:attempt.id,p_revision:attempt.revision,p_topic:attempt.topic,p_mode:attempt.mode});
   if(q.error||!waitReceipt(q.data,tenant,actor,attempt.id,attempt.revision+1,attempt.topic,attempt.mode,attempt.action==='join'?'waiting':'withdrawn'))throw Error();
   pending.current=null;if(active.current){setUncertain(false);setNotice(attempt.action==='join'?'Waiting-list request recorded. This is not a reservation.':'Waiting-list withdrawal recorded.');await refresh();}
  }catch{if(active.current){setData(null);setUncertain(true);setError('Action not confirmed. Retry this exact request or refresh and reconcile the recorded request before continuing.');}}
  finally{lock.current=false;if(active.current)setBusy(false);}
 }
 const existing=data?.requests.find(r=>r.topic===topic&&r.mode===mode);
 function join(){if(!data?.eligible||busy||uncertain||existing&&waitingStatus(existing)==='waiting')return;void save({id:existing?.id||crypto.randomUUID(),request:crypto.randomUUID(),revision:existing?.revision||0,topic,mode,action:'join'});}
 function withdraw(row:WaitRequest){if(!data?.eligible||busy||uncertain||!window.confirm('Withdraw this tutorial waiting-list request?'))return;void save({id:row.id,request:crypto.randomUUID(),revision:row.revision,topic:row.topic,mode:row.mode,action:'withdraw'});}
 return <section id="ielts-tutorial-waitlist" className="surface-card p-4 sm:p-5 space-y-3" aria-labelledby="ielts-waitlist-heading">
  <div className="flex flex-wrap justify-between gap-3"><div><h3 id="ielts-waitlist-heading" className="text-lg font-semibold">Tutorial waiting list</h3><p className="mt-1 text-sm text-muted-foreground">Request a topic and delivery mode for 30 days. Refresh for matching open slots. A request does not reserve a slot, guarantee priority or send an email.</p></div><Button variant="outline" type="button" disabled={loading||busy} onClick={()=>void refresh()}>{loading?'Checking…':loaded?'Refresh waiting list':'Check waiting list'}</Button></div>
  {notice&&<p role="status" className="text-sm">{notice}</p>}{error&&<p role="alert" className="text-sm rounded-lg border p-3">{error}</p>}
  {uncertain&&<div className="flex flex-wrap gap-2"><Button type="button" disabled={busy} onClick={()=>{if(pending.current)void save(pending.current);}}>Retry exact request</Button><Button type="button" variant="outline" disabled={busy||loading||!data} onClick={()=>{if(window.confirm('Have you reconciled the refreshed waiting-list records?')){pending.current=null;setUncertain(false);setError('');}}}>I reconciled the records</Button></div>}
  {data&&!data.enabled&&<p className="text-sm">Tutorial waiting lists are not activated for this centre.</p>}
  {data?.enabled&&!data.eligible&&<p className="text-sm">Tutorial participation must be approved before joining the waiting list.</p>}
  {data?.enabled&&data.eligible&&<>
   {role==='student'&&<fieldset className="grid gap-3 sm:grid-cols-2 rounded-lg border p-3" disabled={busy||uncertain}><legend className="text-sm font-semibold">New or renewed request</legend>
    <label className="text-sm">Topic<select className="mt-1 block w-full min-h-11 rounded-lg border bg-background p-2" value={topic} onChange={e=>setTopic(e.target.value as TutorialTopic)}>{tutorialTopics.map(t=><option key={t} value={t}>{t}</option>)}</select></label>
    <label className="text-sm">Delivery<select className="mt-1 block w-full min-h-11 rounded-lg border bg-background p-2" value={mode} onChange={e=>setMode(e.target.value as TutorialMode)}><option value="in_class">In class</option><option value="online">Online</option></select></label>
    <div className="sm:col-span-2"><Button type="button" disabled={!!existing&&waitingStatus(existing)==='waiting'} onClick={join}>{existing?'Renew request':'Join waiting list'}</Button>{existing&&waitingStatus(existing)==='waiting'&&<p className="mt-2 text-sm">A request for this topic and delivery mode is already active.</p>}</div>
   </fieldset>}
   {!data.requests.length?<p className="rounded-lg border p-3 text-sm">No waiting-list requests in this verified view.</p>:<div className="grid gap-2 lg:grid-cols-2">{data.requests.map(row=>{const status=waitingStatus(row);return <article key={row.id} className="rounded-lg border p-3 min-w-0 space-y-2"><div className="flex justify-between gap-2 flex-wrap"><h4 className="capitalize font-semibold">{row.topic} · {row.mode==='in_class'?'In class':'Online'}</h4><span className="text-xs capitalize">{status}</span></div>{row.student_name&&<p className="text-sm break-words">{row.student_name}</p>}<p className="text-xs">Requested {pakistanClassTime(row.requested_at)} PKT · expires {pakistanClassTime(row.expires_at)} PKT</p>{status==='waiting'&&<p className="text-sm font-medium">{row.matching_count>0?row.matching_count+' matching open '+(row.matching_count===1?'slot':'slots')+' at last refresh.':'No matching open slots at last refresh.'}</p>}
    {status==='waiting'&&row.matching_count>0&&role==='student'&&<Button asChild variant="outline"><a href="#ielts-tutorial-heading">Check availability and reserve</a></Button>}
    {role==='student'&&row.status==='waiting'&&<Button variant="outline" type="button" disabled={busy||uncertain} onClick={()=>withdraw(row)}>Withdraw request</Button>}{status==='fulfilled'&&<p className="text-xs">A matching reservation was recorded. Check the tutorial timetable for its current status.</p>}</article>;})}</div>}
   {role!=='student'&&<p className="text-xs text-muted-foreground">Requests are ordered by request time. Publish suitable slots using the tutorial workspace above; bookings remain first-confirmed, not guaranteed by queue position.</p>}
  </>}
 </section>;
}
