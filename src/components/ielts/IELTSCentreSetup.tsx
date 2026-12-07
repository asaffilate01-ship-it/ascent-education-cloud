import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import {useAuth} from '@/contexts/AuthContext';
import {db} from '@/lib/db';
import IELTSProgrammeProvisioning from '@/components/ielts/IELTSProgrammeProvisioning';
import {readPreparationSetup,mayProbePreparation,readPreparationProbe,type PreparationSetup} from '@/lib/ieltsCentreSetup';
type Role='centre_director'|'programme_leader';
export default function IELTSCentreSetup(){
 const {user}=useAuth();
 if(!user?.id||!user.tenantId||!user.roles?.includes(user.role)||!['centre_director','programme_leader'].includes(user.role))return null;
 return <Panel key={JSON.stringify([user.id,user.tenantId,user.role,user.roles])} tenant={user.tenantId} role={user.role as Role}/>;
}
function Panel({tenant,role}:{tenant:string;role:Role}){
 const [data,setData]=useState<PreparationSetup|null>(null),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false),[error,setError]=useState('');
 const [selected,setSelected]=useState(''),[probe,setProbe]=useState<ReturnType<typeof readPreparationProbe>|null>(null),[probeError,setProbeError]=useState('');
 const active=useRef(true),lock=useRef(false);
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 async function refresh(){
  if(lock.current)return;lock.current=true;setBusy(true);setData(null);setSelected('');setProbe(null);setProbeError('');setError('');
  try{
   const [p,m]=await Promise.all([
    db.from('programmes').select('id,tenant_id,title,course_number,awarding_body,status').eq('tenant_id',tenant).order('id').limit(201),
    db.from('modules').select('id,tenant_id,programme_id,title,code,lecturer_id,status').eq('tenant_id',tenant).order('id').limit(501)
   ]);
   if(p.error||m.error)throw Error();const checked=readPreparationSetup(p.data,m.data,tenant);
   if(active.current)setData(checked);
  }catch{if(active.current)setError('The centre programme and teaching-module snapshot could not be verified. No missing or available module count is assumed.');}
  finally{lock.current=false;if(active.current){setLoaded(true);setBusy(false);}}
 }
 async function check(){
  if(lock.current||!data||!mayProbePreparation(data,selected))return;
  lock.current=true;setBusy(true);setProbe(null);setProbeError('');
  try{const q=await db.rpc('uni_calendar_candidates',{p_module:selected});if(q.error)throw Error();const v=readPreparationProbe(q.data);if(active.current)setProbe(v);}
  catch{if(active.current)setProbeError('Scheduling candidates could not be verified. Refresh before making any scheduling decision.');}
  finally{lock.current=false;if(active.current)setBusy(false);}
 }
 return <section id="ielts-centre-setup" className="surface-card p-4 sm:p-5 space-y-4 scroll-mt-24" aria-labelledby="ielts-centre-setup-heading">
  <div className="flex flex-wrap justify-between items-start gap-3"><div className="min-w-0"><h3 id="ielts-centre-setup-heading" className="text-lg font-semibold">Centre IELTS teaching readiness</h3><p className="mt-1 text-sm text-muted-foreground">Check the existing LMS programme, assigned teaching modules and scheduler prerequisites. This is a read-only discovery check, not an enrolment or launch approval.</p></div><Button type="button" variant="outline" disabled={busy} onClick={()=>void refresh()}>{busy?'Checking…':loaded?'Refresh centre readiness':'Check centre readiness'}</Button></div>
  {error&&<p role="alert" className="rounded-lg border p-3 text-sm">{error}</p>}
  {data&&<>
   <dl className="grid gap-2 sm:grid-cols-3">{[['IELTS-labelled programmes',data.programmes.length],['IELTS-labelled modules',data.labelled.length],['Modules with lecturer ID',data.assigned]].map(([label,n])=><div className="rounded-lg border p-3" key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{n}</dd></div>)}</dl>
   {!data.independent.length&&<div className="rounded-lg border p-3 space-y-2"><p className="font-medium">Independent preparation programme not verified</p><p className="text-sm text-muted-foreground">IELTS preparation must not be listed as an OTHM, QUALIFI or IAB qualification. An approved independent-preparation programme type and genuine LMS modules are required before the readiness check can show candidates.</p></div>}
   {!data.labelled.length?<p className="text-sm">No IELTS-labelled teaching module was returned by the current centre-scoped catalogue.</p>:<div className="space-y-2">{data.labelled.map(m=>{const p=data.programmes.find(x=>x.id===m.programme_id);return <article className="rounded-lg border p-3 space-y-1" key={m.id}><h4 className="font-semibold text-sm break-words">{m.title}</h4><p className="text-xs text-muted-foreground break-words">Programme: {p?.title||'Unverified'} · {m.status} · {m.lecturer_id?'Lecturer assigned':'Lecturer unassigned'}</p><p className="text-xs">{mayProbePreparation(data,m.id)?'Independent active module; roster and delivery still need verification.':'Resolve programme type, active status and lecturer assignment before scheduling.'}</p></article>;})}</div>}
   {data.labelled.some(m=>mayProbePreparation(data,m.id))&&<div className="rounded-lg border p-3 space-y-3"><label className="block text-sm">Check an independent IELTS module<select className="mt-1 block w-full min-h-11 rounded-lg border bg-background p-2" disabled={busy} value={selected} onChange={e=>{setSelected(e.target.value);setProbe(null);setProbeError('');}}><option value="">Choose module</option>{data.labelled.filter(m=>mayProbePreparation(data,m.id)).map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</select></label><Button type="button" variant="outline" disabled={busy||!selected} onClick={()=>void check()}>Verify scheduling candidates</Button>
    {probeError&&<p role="alert" className="text-sm">{probeError}</p>}
    {probe&&<div className="space-y-2" role="status"><p className="text-sm">Eligible learner candidates: {probe.eligibleLearners} · Connected organiser candidates: {probe.connectedOrganisers}</p><p className="text-sm">{probe.deliveryReady?'Delivery-mode scheduler capability returned.':'Hybrid and physical scheduling migration not confirmed.'}</p>{probe.deliveryReady&&probe.eligibleLearners>0&&<Button asChild><Link to={'/lecturer/class-scheduler?'+new URLSearchParams({module:selected})}>Review this module in scheduler</Link></Button>}<p className="text-xs text-muted-foreground">Candidate counts do not confirm current provider health, room equipment, attendance or an actual lesson booking.</p></div>}
   </div>}
  </>}
  <div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link to={role==='centre_director'?'/director/programmes':'/programme/modules'}>Review programme and lecturer assignments</Link></Button>{role==='centre_director'&&<Button asChild variant="outline"><Link to="/director/microsoft-education">Microsoft education setup</Link></Button>}</div>
  <p className="text-xs text-muted-foreground">The catalogue checks above are read-only. Use the separately gated programme setup below for explicit reviewed director decisions. Existing RLS and calendar commands remain authoritative.</p>
  <IELTSProgrammeProvisioning/>
 </section>;
}
