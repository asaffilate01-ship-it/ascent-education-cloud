import {useCallback,useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {Cloud,ShieldCheck,Clock,Wallet} from 'lucide-react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {Button} from '@/components/ui/button';
import {useAuth} from '@/contexts/AuthContext';
import {db} from '@/lib/db';
import {supabase} from '@/integrations/supabase/client';
import {readCloudOperations,cloudProviderCatalogue,cloudOperationsReview,type CloudOperations} from '@/lib/cloudLabOperations';
import {pakistanClassTime} from '@/lib/classroomExperience';
export default function LabProviderAdmin(){
 const {user}=useAuth();
 if(!user?.id||!user.tenantId||user.role!=='centre_director'||!user.roles?.includes('centre_director'))return <DashboardLayout title="Cloud laboratory operations"><p role="alert">Verified active centre director required.</p></DashboardLayout>;
 return <Workspace key={JSON.stringify([user.id,user.tenantId,user.roles])} tenant={user.tenantId}/>;
}
function Workspace({tenant}:{tenant:string}){
 const [snapshot,setSnapshot]=useState<CloudOperations|null>(null),[loading,setLoading]=useState(false),[error,setError]=useState(''),[gateway,setGateway]=useState<'configured'|'blocked'|'unavailable'|null>(null);
 const generation=useRef(0),lock=useRef(false);
 const [clock,setClock]=useState(()=>Date.now());
 useEffect(()=>{const timer=window.setInterval(()=>setClock(Date.now()),15_000);return()=>window.clearInterval(timer);},[]);
 const load=useCallback(async()=>{
  if(lock.current)return;lock.current=true;const token=++generation.current;
  setLoading(true);setError('');setSnapshot(null);setGateway(null);
  try{
   const [r,g]=await Promise.all([db.rpc('get_uni_cloud_lab_operations'),supabase.functions.invoke('unipathway-aws-lab-gateway',{body:{action:'readiness'}}).catch(()=>({data:null,error:true}))]);
   if(generation.current!==token)return;
   if(r.error)throw Error();
   setSnapshot(readCloudOperations(r.data,tenant));setClock(Date.now());
   setGateway(g.error||typeof g.data?.aws_managed_configured!=='boolean'?'unavailable':g.data.aws_managed_configured?'configured':'blocked');
  }catch{if(generation.current===token)setError('Cloud operations records could not be verified. Check centre permissions and migration activation.');}
  finally{lock.current=false;if(generation.current===token)setLoading(false);}
 },[tenant]);
 useEffect(()=>{void load();return()=>{generation.current++;lock.current=false;};},[load]);
 const review=snapshot?cloudOperationsReview(snapshot,gateway,clock):null;
 const known=new Set<string>(cloudProviderCatalogue.map(p=>p.key));
 return <DashboardLayout title="Cloud laboratory operations" subtitle="Centre provider configuration, worker evidence and recorded closure status">
  <div className="space-y-5">
   <section className="rounded-2xl border bg-card p-4 sm:p-6 space-y-3"><div className="flex flex-wrap justify-between gap-3"><div><h2 className="text-lg font-semibold">Provider operations overview</h2><p className="text-sm text-muted-foreground">Review the recorded evidence before enabling paid learning environments. No provider credential or learner identity is displayed.</p></div><Button variant="outline" disabled={loading} onClick={()=>void load()}>Refresh operations</Button></div><div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link to="/director/managed-labs">Manage course labs</Link></Button><Button asChild variant="outline"><Link to="/director/tech-lab-access">Review learner entitlements</Link></Button></div></section>
   {loading&&<p role="status">Checking centre configuration and operational records…</p>}{error&&<p role="alert" className="rounded-xl border border-destructive/40 p-4">{error}</p>}
   {snapshot&&review&&<>
    <section className="rounded-xl border bg-card p-4 sm:p-5 space-y-3" aria-label="Operational review queue">
      <div><h2 className="font-semibold">Operational review queue</h2><p className="text-sm text-muted-foreground">Review recorded exceptions before enabling paid labs. This is a read-only review, not a provider health or billing certificate.</p></div>
      {review.freshness!=='fresh'?<p role="status" className="rounded-lg border p-3 text-sm">The operations snapshot is {review.freshness==='stale'?'older than five minutes':'outside the accepted observation time'}. Refresh before using it for a decision. Counts below are historical.</p>:review.items.length?<ul className="grid gap-2 sm:grid-cols-2">{review.items.map(item=><li key={item.key} className="rounded-lg border p-3"><h3 className="text-sm font-semibold">{item.title}</h3><p className="text-sm text-muted-foreground mt-1">{item.detail}</p></li>)}</ul>:<p role="status" className="text-sm">No review items in this snapshot. Live capacity, resource termination, expenditure and launch readiness are not established.</p>}
    </section>
    <section className="rounded-xl border bg-card p-4 sm:p-5 space-y-3"><h2 className="font-semibold flex items-center gap-2"><ShieldCheck className="size-5"/>AWS lifecycle evidence</h2><p className="text-sm">Snapshot checked {pakistanClassTime(snapshot.as_of)} PKT. AWS gateway: {gateway==='configured'?'configuration checks passed — live streaming unverified':gateway==='blocked'?'configuration or worker gate blocked':'unavailable'}</p>
     <div className="grid gap-2 grid-cols-2 lg:grid-cols-3">{([['Tracked attempts',snapshot.broker.tracked],['Verified absent',snapshot.broker.verified_absent],['Closure pending',snapshot.broker.pending_closure],['Worker processing',snapshot.broker.processing],['Recorded retry errors',snapshot.broker.retry_errors],['Overdue closure checks',snapshot.broker.overdue_checks]] as const).map(([label,n])=><div key={label} className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="text-2xl font-bold tabular-nums">{n}</p></div>)}</div>
     <p className="text-sm flex gap-2 items-start"><Clock className="size-4 shrink-0 mt-1"/>{snapshot.worker_health===null?'Worker heartbeat schema unavailable; no health assertion.':snapshot.worker_health.recorded_scopes===0?'No worker observations recorded.':snapshot.worker_health.recent_healthy_scopes+' of '+snapshot.worker_health.recorded_scopes+' recorded scopes had a healthy check in the three minutes before the snapshot. This is not proof the configured scope or all provider resources are healthy.'}</p><p className="text-xs text-muted-foreground">Counts cover brokered LMS attempts, not live provider capacity or charges. Pending closure counts use explicit stop, expiry and terminal status; access revocation may not yet have been claimed.</p>
    </section>
    <section className="space-y-3"><h2 className="font-semibold">Cloud provider coverage</h2><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{cloudProviderCatalogue.map(item=>{const record=snapshot.providers.find(p=>p.provider===item.key);return <article key={item.key} className="rounded-xl border bg-card p-4 space-y-2"><Cloud className="size-5 text-primary"/><h3 className="font-semibold">{item.title}</h3><p className="text-xs font-medium">{item.type}</p><p className="text-sm text-muted-foreground">{item.boundary}</p><p className="text-sm">Configuration record: {record?record.enabled?'Enabled in records':'Disabled in records':'Not recorded'}</p>{record&&<><p className="text-xs break-words">Credential record: {record.credential_status}</p><p className="text-xs flex gap-1 items-center"><Wallet className="size-4"/>Recorded monthly budget: {record.budget_monthly===null?'not recorded':record.budget_monthly} (currency not independently verified)</p></>}</article>;})}</div>{snapshot.providers.some(p=>!known.has(p.provider))&&<p className="text-sm">Other provider records require a separate connector review; no launch capability inferred.</p>}{snapshot.providers.length>100&&<p className="text-sm">Provider record limit reached. Review the complete inventory separately.</p>}</section>
   </>}
   <p className="text-xs text-muted-foreground">This workspace is read-only. It does not start, stop or configure providers, certify billing, or activate Azure or Google Cloud.</p>
  </div>
 </DashboardLayout>;
}
