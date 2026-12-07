import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import {Textarea} from '@/components/ui/textarea';
import {useAuth} from '@/contexts/AuthContext';
import {db} from '@/lib/db';
import {readProgrammeSetup,setupReceipt,trackTitle,type SetupRole,type SetupTrack,type SetupWorkspace} from '@/lib/ieltsProgrammeSetup';
type Attempt={request:string;track:SetupTrack;action:'provision'|'activate';revision:number;note:string;programme?:string};
export default function IELTSProgrammeProvisioning(){
 const {user}=useAuth();
 if(!user?.id||!user.tenantId||!user.roles?.includes(user.role)||!['centre_director','programme_leader'].includes(user.role))return null;
 return <Panel key={JSON.stringify([user.id,user.tenantId,user.role,user.roles])} tenant={user.tenantId} actor={user.id} role={user.role as SetupRole}/>;
}
function Panel({tenant,actor,role}:{tenant:string;actor:string;role:SetupRole}){
 const [data,setData]=useState<SetupWorkspace|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[loaded,setLoaded]=useState(false);
 const [selected,setSelected]=useState<SetupTrack|null>(null),[note,setNote]=useState(''),[uncertain,setUncertain]=useState(false);
 const active=useRef(true),lock=useRef(false),pending=useRef<Attempt|null>(null);
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 async function refresh(){
  if(lock.current)return;lock.current=true;setBusy(true);setData(null);setError('');
  try{const q=await db.rpc('get_ielts_programme_setup',{p_tenant:tenant,p_role:role});if(q.error)throw Error();const checked=readProgrammeSetup(q.data,tenant,actor,role);if(active.current)setData(checked);}
  catch{if(active.current)setError('Independent programme provisioning is unavailable or its hosted migration could not be verified. No programme has been assumed or created.');}
  finally{lock.current=false;if(active.current){setBusy(false);setLoaded(true);}}
 }
 async function execute(attempt:Attempt){
  if(lock.current||role!=='centre_director')return;lock.current=true;pending.current=attempt;setBusy(true);setError('');setNotice('');
  try{
   const q=await db.rpc('manage_ielts_programme_setup',{p_tenant:tenant,p_request:attempt.request,p_track:attempt.track,p_action:attempt.action,p_revision:attempt.revision,p_note:attempt.note});
   if(q.error||!setupReceipt(q.data,tenant,attempt.track,attempt.revision+1,attempt.action==='provision'?'draft':'active',attempt.programme))throw Error();
   pending.current=null;if(active.current){setUncertain(false);setSelected(null);setNote('');setNotice(attempt.action==='provision'?'Eight draft teaching modules created. Allocate and review lecturers before activation.':'Independent preparation programme activated. Admissions must separately verify and enroll each learner.');}
  }catch{if(active.current){setUncertain(true);setData(null);setError('Operation not confirmed. Retry the exact recorded request or refresh and reconcile before starting another operation.');}lock.current=false;if(active.current)setBusy(false);return;}
  lock.current=false;if(active.current)await refresh();
 }
 function start(track:SetupTrack,action:'provision'|'activate'){
  if(!data?.enabled||role!=='centre_director'||uncertain||busy||note.trim().length<10)return;
  const p=data.tracks.find(x=>x.track===track);
  if(action==='provision'&&p||action==='activate'&&(!data.activation_enabled||!p||p.status!=='draft'||!p.modules.every(m=>m.reviewed)))return;
  if(!window.confirm(action==='provision'?'Create this independent IELTS draft and eight unassigned weekly modules? No learner, class, fee or qualification will be created.':'Activate this reviewed independent preparation programme? Confirm all allocation, curriculum and centre readiness evidence. This does not enroll learners or register them for an IELTS examination.'))return;
  void execute({request:crypto.randomUUID(),track,action,revision:p?.revision||0,note:note.trim(),programme:p?.programme_id});
 }
 return <section className="rounded-xl border bg-card p-4 sm:p-5 space-y-4" aria-labelledby="ielts-provision-heading">
  <div className="flex flex-wrap justify-between items-start gap-3"><div className="min-w-0"><h3 id="ielts-provision-heading" className="text-lg font-semibold">Independent IELTS programme setup</h3><p className="mt-1 text-sm text-muted-foreground">Two separate eight-week preparation tracks. Each includes eight weekly modules and a planned 24 lessons (36 guided hours). No awarding-body affiliation or qualification credit.</p></div><Button type="button" variant="outline" disabled={busy} onClick={()=>void refresh()}>{busy?'Checking…':loaded?'Refresh programme setup':'Check programme setup'}</Button></div>
  {notice&&<p role="status" className="text-sm">{notice}</p>}{error&&<p role="alert" className="rounded-lg border p-3 text-sm">{error}</p>}
  {uncertain&&<div className="flex flex-wrap gap-2"><Button type="button" disabled={busy} onClick={()=>{if(pending.current)void execute(pending.current);}}>Retry exact operation</Button><Button type="button" variant="outline" disabled={busy||!data} onClick={()=>{if(window.confirm('Have you reconciled the refreshed programme records?')){pending.current=null;setUncertain(false);setError('');}}}>I reconciled the records</Button></div>}
  {data&&!data.enabled&&<p className="rounded-lg border p-3 text-sm">Independent programme provisioning is disabled for this centre. The approved hosted migration and centre gate are required.</p>}
  {data?.enabled&&<div className="grid gap-3 lg:grid-cols-2">{(['academic','general'] as const).map(track=>{
   const p=data.tracks.find(x=>x.track===track),reviewed=p?.modules.filter(m=>m.reviewed).length||0,action=p?'activate':'provision';
   return <article className="rounded-lg border p-3 space-y-3 min-w-0" key={track}><div className="flex justify-between gap-2 flex-wrap"><h4 className="font-semibold">{trackTitle(track)}</h4><span className="text-xs capitalize">{p?.status||'Not provisioned'}</span></div>
    {p?<><p className="text-sm">Reviewed lecturer allocations: {reviewed}/8. {p.status==='active'?'Existing learner admission and class scheduling remain separate.':'Draft modules cannot be scheduled or enrolled into.'}</p><details className="rounded-lg border p-3"><summary className="cursor-pointer text-sm font-medium">Weekly modules</summary><div className="mt-2 divide-y">{p.modules.map(m=><div key={m.module_id} className="py-2 text-sm"><p className="font-medium break-words">{m.title}</p><p className="text-xs text-muted-foreground">{m.reviewed?'Current reviewed lecturer allocation':m.lecturer_id?'Assigned — review missing or stale':'Unassigned'}</p>{p.status==='active'&&m.reviewed&&<Link className="text-xs underline inline-flex min-h-11 items-center" to={'/lecturer/class-scheduler?'+new URLSearchParams({module:m.module_id})}>Open scheduling workspace</Link>}</div>)}</div></details><Button asChild variant="outline"><Link to={role==='centre_director'?'/director/programmes':'/programme/modules'}>Review and allocate lecturers</Link></Button></>:<p className="text-sm">No track record. Provisioning creates only a draft programme and the eight original weekly module records.</p>}
    {role==='centre_director'&&(!p||p.status==='draft')&&<>{p&&!data.activation_enabled&&<p className="text-xs text-muted-foreground">Separate programme activation gate is off.</p>}
     {selected===track?<fieldset disabled={busy||uncertain} className="space-y-2"><legend className="sr-only">Reviewed programme decision</legend><label className="block text-sm">Reviewed decision and evidence reference<Textarea className="mt-1" rows={3} maxLength={500} value={note} onChange={e=>setNote(e.target.value)}/></label><Button type="button" disabled={note.trim().length<10||!!p&&(!data.activation_enabled||reviewed!==8)} onClick={()=>start(track,action)}>{p?'Activate reviewed track':'Create draft programme'}</Button><Button type="button" variant="ghost" onClick={()=>{setSelected(null);setNote('');}}>Cancel</Button></fieldset>:<Button type="button" disabled={busy||uncertain||!!p&&(!data.activation_enabled||reviewed!==8)} onClick={()=>{setSelected(track);setNote('');}}>{p?'Review activation':'Prepare draft track'}</Button>}</>}
   </article>;
  })}</div>}
  <p className="text-xs text-muted-foreground">Existing diploma awards, prices, official test registration, learner accounts and course enrolments remain unchanged. Activation requires current reviewed lecturer evidence, not just a lecturer ID.</p>
 </section>;
}
