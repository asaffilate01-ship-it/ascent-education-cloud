import QSApprovalReadiness from '@/components/progression/QSApprovalReadiness';
import ManagedReleaseHandoff from '@/components/progression/ManagedReleaseHandoff';
import LaunchOperations from '@/components/progression/LaunchOperations';
import CourseOfferEditor from '@/components/assessment/CourseOfferEditor';
import ConnectionCoverage from '@/components/progression/ConnectionCoverage';
import DeliveryPhaseReadiness from '@/components/progression/DeliveryPhaseReadiness';
import PortfolioDeliveryReadiness from '@/components/progression/PortfolioDeliveryReadiness';
import ActivationRegister from '@/components/progression/ActivationRegister';
import InstitutionalLoginAudit from '@/components/security/InstitutionalLoginAudit';
import {useCallback,useEffect,useRef,useState} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {Button} from '@/components/ui/button';
import {supabase} from '@/integrations/supabase/client';
import {useAuth} from '@/contexts/AuthContext';
import type {EducationTables} from '@/integrations/supabase/education-types';
import {workflowRows} from '@/lib/workflowRows';
import {baselineRequiredIntegrations,integrationCurrent,nonWaivableLaunchChecks,readinessCheckCurrent,readinessGaps,verifyReadinessHistory,verifyReadinessSnapshot,type ReadinessCheck} from '@/lib/readiness';
import {localDateTime,supportDueValue} from '@/lib/supportDesk';
const db:SupabaseClient=supabase;
export default function ProductionReadiness(){
 const {user,loading}=useAuth();const allowed=!loading&&!!user?.id&&['superadmin','centre_director'].includes(user.role)&&user.roles?.includes(user.role)===true;
 return <DashboardLayout title="Production Readiness" subtitle="Launch decisions require recorded operational evidence">{loading?<p role="status">Checking your active role and centre…</p>:allowed&&user?.tenantId?<><Workspace key={JSON.stringify([user.tenantId,user.id,user.role,user.roles])} tenant={user.tenantId} role={user.role}/>{user.role==='superadmin'&&<CourseOfferEditor/>}<QSApprovalReadiness/><ActivationRegister/>{user.role==='superadmin'&&<ManagedReleaseHandoff key={JSON.stringify([user.id,user.tenantId,user.role])}/>} {user.role==='superadmin'&&<InstitutionalLoginAudit/>}<ConnectionCoverage/></>:<p role="alert">An active, verified centre leadership role is required. Switch back to an authorised role to review launch evidence.</p>}</DashboardLayout>;
}
function Workspace({tenant,role}:{tenant:string;role:string}){
 const [integrations,setIntegrations]=useState<EducationTables['production_integrations']['Row'][]>([]),[checks,setChecks]=useState<ReadinessCheck[]>([]);
 const [loading,setLoading]=useState(true),[error,setError]=useState(''),[now,setNow]=useState(Date.now());const generation=useRef(0);
 const load=useCallback(async()=>{const token=++generation.current;setLoading(true);setError('');
  setIntegrations([]);setChecks([]);
  const current=()=>token===generation.current;
  try{
   const [i,c]=await Promise.all([
    workflowRows(db,'production_integrations',tenant,current,'*','category'),
    workflowRows(db,'production_readiness_checks',tenant,current,'*','category'),
   ]);
   if(!current())return;
   if(i.error||c.error)throw Error('Source read failed');
   const verified=verifyReadinessSnapshot(i.data,c.data,tenant);
   if(!current())return;
   setIntegrations(verified.integrations);setChecks(verified.checks);setNow(Date.now());
  }catch{
   if(current()){setIntegrations([]);setChecks([]);setError('Readiness evidence could not be verified. Launch status is unknown.');}
  }finally{if(current())setLoading(false);}
 },[tenant]);
 useEffect(()=>{void load();return()=>{generation.current++;};},[load]);
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),30000);return()=>clearInterval(timer);},[]);
 if(loading)return <p role="status">Loading evidence…</p>;
 if(error)return <div role="alert">{error}<Button onClick={load}>Retry</Button></div>;
 const gaps=readinessGaps(checks,integrations,now);
 return <div className="space-y-5"><section className="surface-card p-5"><h2 className="font-semibold">{gaps.checks||gaps.integrations?`${gaps.checks} checks outstanding · ${gaps.integrations} required integrations unverified`:'Recorded launch checks have current evidence — separate live approval still required'}</h2><p className="text-sm text-muted-foreground">Recorded reviews do not establish live provider health. Integration verification is managed separately. Healthy connections require a successful check within the last 24 hours.</p>{gaps.missing.length>0&&<p role="alert">Missing baseline checks: {gaps.missing.join(', ')}. Review the tracked launch-gate migration with the authorised operator. Do not apply it without separate rollout approval.</p>}<Button variant="outline" onClick={load}>Refresh evidence</Button></section>
 <LaunchOperations checks={checks} integrations={integrations} now={now} role={role}/>
 <PortfolioDeliveryReadiness checks={checks} integrations={integrations} now={now}/>
 <DeliveryPhaseReadiness checks={checks} integrations={integrations} now={now}/>
 <section className="surface-card p-3 sm:p-5 space-y-3"><h2 className="font-semibold">External integrations</h2>{integrations.map(i=><div id={'readiness-integration-'+encodeURIComponent(i.id)} className="scroll-mt-24 rounded-lg border p-3" key={i.id}><p>{i.integration_key.replace(/_/g,' ')} · {integrationCurrent(i,now)?'Verified within 24 hours':i.status==='healthy'?'Verification expired / invalid':i.status}</p><p className="text-sm text-muted-foreground">{(i.required_for_launch||baselineRequiredIntegrations.includes(i.integration_key))?'Required':'Optional'} · {i.last_health_at?`Last verified ${new Date(i.last_health_at).toLocaleString()}`:'No live verification recorded'}</p></div>)}</section>
 <section className="space-y-4"><h2 className="font-semibold">Launch checks</h2>{checks.map(c=><article id={'readiness-check-'+encodeURIComponent(c.id)} key={c.id+":"+c.revision} className="surface-card min-w-0 scroll-mt-24 p-3 sm:p-5 space-y-2 [overflow-wrap:anywhere]"><h3 className="font-semibold">{c.check_key.replace(/_/g,' ')}</h3><p>{c.status} · {readinessCheckCurrent(c,now)?'Recorded evidence current':'Outstanding / evidence review required'}</p>{nonWaivableLaunchChecks.includes(c.check_key)&&c.status==='not_applicable'&&<p role="alert" className="text-sm text-destructive">This critical launch check requires a current evidenced pass. An exemption cannot clear it.</p>}<p className="text-sm">{c.evidence_reference||'No evidence recorded'}</p>{c.notes&&<p>{c.notes}</p>}{c.valid_until&&<p>Review deadline: {new Date(c.valid_until).toLocaleString()}</p>}{c.checked_at&&<p className="text-xs text-muted-foreground">Reviewed {new Date(c.checked_at).toLocaleString()} by {c.checked_by} · Revision {c.revision}</p>}<Review check={c} reload={load}/></article>)}</section></div>;
}
function Review({check,reload}:{check:ReadinessCheck;reload:()=>Promise<void>}){
 const [status,setStatus]=useState(check.status),[evidence,setEvidence]=useState(check.evidence_reference||''),[notes,setNotes]=useState(check.notes||''),[expiry,setExpiry]=useState(localDateTime(check.valid_until));
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[history,setHistory]=useState<EducationTables['production_readiness_reviews']['Row'][]|null>(null),[historyError,setHistoryError]=useState('');const lock=useRef(false),active=useRef(true),historyGeneration=useRef(0);
 useEffect(()=>{active.current=true;return()=>{active.current=false;historyGeneration.current++;};},[]);
 const mandatory=nonWaivableLaunchChecks.includes(check.check_key);
 async function save(event:React.FormEvent){event.preventDefault();if(lock.current)return;if(mandatory&&status==='not_applicable'){setError('This critical launch check cannot be waived. Choose another decision.');return;}lock.current=true;setBusy(true);setError('');
  try{const result=await db.rpc('review_production_check',{p_check:check.id,p_revision:check.revision,p_status:status,p_evidence:evidence,p_notes:notes,p_valid_until:status==='pass'?supportDueValue(expiry,check.valid_until):null});if(result.error)throw new Error(result.error.message);if(active.current)await reload();}
  catch(e){if(active.current)setError(e instanceof Error?e.message:'Review could not be saved. Refresh to confirm its status.');}
  finally{lock.current=false;if(active.current)setBusy(false);}
 }
 async function showHistory(){const token=++historyGeneration.current;setHistory(null);setHistoryError('');try{const result=await db.from('production_readiness_reviews').select('*').eq('tenant_id',check.tenant_id).eq('check_id',check.id).order('revision',{ascending:false}).limit(20);if(!active.current||token!==historyGeneration.current)return;if(result.error)throw result.error;const verified=verifyReadinessHistory(result.data,check);if(active.current&&token===historyGeneration.current)setHistory(verified);}catch{if(active.current&&token===historyGeneration.current)setHistoryError('Review history unavailable. Retry.');}}
 return <><details><summary className="cursor-pointer">Record a review</summary><form onSubmit={save} className="space-y-3 mt-3"><label className="block">Decision<select className="block border rounded p-2 bg-background" value={status} onChange={e=>setStatus(e.target.value)}>{['pending','pass','fail','blocked','not_applicable'].filter(s=>!mandatory||s!=='not_applicable'||check.status==='not_applicable').map(s=><option key={s} disabled={mandatory&&s==='not_applicable'}>{s}</option>)}</select></label><label className="block">Evidence reference<input className="block w-full border rounded p-2 bg-background" value={evidence} onChange={e=>setEvidence(e.target.value)} maxLength={500} required={['pass','not_applicable'].includes(status)}/></label><p className="text-xs text-muted-foreground">Use a document reference. Do not enter credentials or secrets.</p><label className="block">Review notes<textarea className="block w-full border rounded p-2 bg-background" value={notes} onChange={e=>setNotes(e.target.value)} maxLength={2000} required={['fail','blocked','not_applicable'].includes(status)}/></label>{mandatory&&<p className="text-xs text-muted-foreground">This mandatory gate cannot be waived. A current evidenced pass is required for launch.</p>}{status==='pass'&&<label className="block">Review deadline (local time)<input className="block border rounded p-2 bg-background" type="datetime-local" required value={expiry} onChange={e=>setExpiry(e.target.value)}/></label>}{error&&<p role="alert">{error} Your entries are retained; refresh evidence before retrying a conflicting review.</p>}<Button disabled={busy||(mandatory&&status==='not_applicable')} type="submit">{busy?'Saving…':'Save review'}</Button></form></details><Button variant="outline" onClick={showHistory}>Load latest 20 reviews</Button>{historyError&&<p role="alert">{historyError}</p>}{history&&<ol className="space-y-2">{history.length===0&&<li>No reviews recorded.</li>}{history.map(r=><li key={r.id} className="text-sm border-t pt-2">Revision {r.revision}: {r.old_status} → {r.new_status} · {new Date(r.created_at).toLocaleString()} · {r.reviewed_by}<p>{r.evidence_reference}</p><p>{r.notes}</p>{r.valid_until&&<p>Valid until {new Date(r.valid_until).toLocaleString()}</p>}</li>)}</ol>}</>;
}
