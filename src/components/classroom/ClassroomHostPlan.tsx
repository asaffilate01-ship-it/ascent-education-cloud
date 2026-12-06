import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import {db} from '@/lib/db';
import {readHostPlan,checkLabels,type HostPlan,type Check} from '@/lib/classroomHost';
export default function ClassroomHostPlan({lessonId}:{lessonId:string}){
 const [data,setData]=useState<HostPlan|null>(null),[host,setHost]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const lock=useRef(false),requestVersion=useRef(0);
 useEffect(()=>{let active=true;const version=++requestVersion.current;setBusy(true);setData(null);setError('');setNotice('');
  void (async()=>{try{const r=await db.rpc('get_uni_room_host_plan',{p_lesson:lessonId});if(r.error)throw Error();const next=readHostPlan(r.data);if(active&&version===requestVersion.current){setData(next);setHost(next.assignment?.state!=='withdrawn'?next.assignment?.host_id||'':'');}}catch{if(active&&version===requestVersion.current)setError('Host assignment could not be verified. Check classroom database activation and refresh.');}finally{if(active&&version===requestVersion.current)setBusy(false);}})();
  return()=>{active=false;requestVersion.current++;};
 },[lessonId]);
 async function run(action?:'assign'|'withdraw'){
  if(lock.current||busy)return;lock.current=true;const version=++requestVersion.current;setBusy(true);setError('');setNotice('');
  const old=data;setData(null);
  try{
   let expected:number|null=null;
   if(action){
    if(!old?.editable)throw Error();
    const r=await db.rpc('assign_uni_room_host',{p_lesson:lessonId,p_host:action==='withdraw'?null:host,p_revision:old.assignment?.revision||0});
    if(r.error||r.data!==(old.assignment?.revision||0)+1)throw Error();
    expected=r.data;
   }
   const r=await db.rpc('get_uni_room_host_plan',{p_lesson:lessonId});if(r.error)throw Error();
   const next=readHostPlan(r.data);
   if(expected!==null&&(next.assignment?.revision!==expected||(action==='withdraw'?next.assignment.state!=='withdrawn':next.assignment.host_id!==host)))throw Error();
   if(version!==requestVersion.current)return;
   setData(next);setHost(next.assignment?.state!=='withdrawn'?next.assignment?.host_id||'':'');
   if(action)setNotice('Host assignment confirmed.');
  }catch{if(version===requestVersion.current)setError('Host assignment could not be verified. Refresh to reconcile before retrying.');}
  finally{lock.current=false;if(version===requestVersion.current)setBusy(false);}
 }
 return <section className="rounded-xl border bg-card p-4 sm:p-5 space-y-3" aria-labelledby="host-plan-heading">
  <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 id="host-plan-heading" className="font-semibold">Classroom host and tutor handoff</h2><p className="text-sm text-muted-foreground">Assign a centre staff member to prepare the room for the lecturer.</p></div><Button variant="outline" disabled={busy} onClick={()=>void run()}>Check host readiness</Button></div>
  {busy&&<p role="status" className="text-sm">Checking the recorded host assignment…</p>}
  {notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}
  {data&&!data.applicable&&<p>Online-only lessons do not need a physical classroom host.</p>}
  {data?.applicable&&<>
   {data.assignment?<div className="rounded-lg border p-3 space-y-2"><p className="font-medium">Host: {data.candidates.find(c=>c.id===data.assignment?.host_id)?.name||'Former or unavailable staff member'}</p><p className="text-sm capitalize">Reported status: {data.assignment.current?data.assignment.state:'Needs reconfirmation after schedule or staff change'}</p><div className="grid gap-1 sm:grid-cols-2">{(Object.keys(checkLabels) as Check[]).map(k=><p key={k} className="text-sm">{data.assignment?.checks[k]?'✓':'○'} {checkLabels[k]}</p>)}</div>{data.assignment.note&&<p className="text-sm break-words">{data.assignment.note}</p>}</div>:<p className="text-sm">No host assigned yet.</p>}
   <label className="block text-sm font-medium">Room host<select className="mt-1 block min-h-11 w-full rounded-lg border bg-background p-2" value={host} onChange={e=>setHost(e.target.value)} disabled={!data.editable||busy}><option value="">Choose centre staff</option>{data.candidates.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
   <div className="flex flex-wrap gap-2"><Button disabled={!data.editable||busy||!data.candidates.some(c=>c.id===host)} onClick={()=>{if(!data.assignment||window.confirm('Assign or reconfirm host and reset previous checks?'))void run('assign');}}>Assign / reconfirm host</Button>{data.assignment&&data.assignment.state!=='withdrawn'&&<Button variant="outline" disabled={!data.editable||busy} onClick={()=>{if(window.confirm('Withdraw this room assignment?'))void run('withdraw');}}>Withdraw host</Button>}</div>
  </>}
  <p className="text-xs text-muted-foreground">Host readiness is a staff declaration, not a device health check or Teams admission. Host assignment does not give access to student work or recordings.</p><Link className="inline-flex min-h-11 items-center text-sm font-semibold underline" to="/classroom/host">Open my classroom host assignments</Link>
 </section>;
}
