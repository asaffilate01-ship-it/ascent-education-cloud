import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {useAuth} from '@/contexts/AuthContext';
import {franchiseClient,type FranchisePlan} from '@/integrations/supabase/franchise-types';
import {pagedRows} from '@/lib/pagedRows';
import {formatPkr,minor} from '@/lib/franchisePlanning';
import {pakistanDay,servicePeriod,opaqueReference,parseServiceProgrammes,parseServiceHistory,serviceQuote,validServiceReceipt,validServiceReviewReceipt,type ServiceProgramme,type ServiceKind,type ServiceDecision,type ServiceRequest,type ServiceReview,type ServiceRequestInput,type ServiceReviewInput} from '@/lib/franchiseServices';
const field='mt-1 min-h-11 w-full rounded-md border bg-background px-3 py-2';
const whole=(s:string,max:number)=>/^\d{1,6}$/.test(s)&&Number(s)>=1&&Number(s)<=max;
type History=ReturnType<typeof parseServiceHistory>;
export default function FranchiseServiceDesk({plan,hq}:{plan:FranchisePlan;hq:boolean}){
 const {user}=useAuth();
 const allowed=Boolean(user&&(hq?user.role==='superadmin'&&user.roles.includes('superadmin'):user.role==='centre_director'&&user.roles.includes('centre_director')&&user.tenantId===plan.tenant_id));
 const [programmes,setProgrammes]=useState<ServiceProgramme[]>([]),[history,setHistory]=useState<History|null>(null);
 const [loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState(''),[refresh,setRefresh]=useState(0),[busy,setBusy]=useState(false);
 const [kind,setKind]=useState<ServiceKind>('lecturer'),[programme,setProgramme]=useState(''),[students,setStudents]=useState(''),[minutes,setMinutes]=useState(''),[start,setStart]=useState(pakistanDay),[end,setEnd]=useState(pakistanDay),[reference,setReference]=useState('');
 const [pending,setPending]=useState<ServiceRequestInput|null>(null);
 const [reviewId,setReviewId]=useState(''),[decision,setDecision]=useState<ServiceDecision>('quoted_for_planning'),[rate,setRate]=useState(''),[reviewRef,setReviewRef]=useState('');
 const lock=useRef(false),generation=useRef(0),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;generation.current++;lock.current=false}},[]);
 useEffect(()=>{
  const ticket=++generation.current;
  const current=()=>alive.current&&ticket===generation.current;
  setLoading(true);setError('');setProgrammes([]);setHistory(null);
  if(!allowed){setLoading(false);return;}
  void(async()=>{try{
   const [catalogue,requests,reviews]=await Promise.all([
    franchiseClient.rpc('get_uni_franchise_service_programmes',{p_tenant:plan.tenant_id,p_plan:plan.id}),
    pagedRows<ServiceRequest>(()=>franchiseClient.from('uni_franchise_service_requests').select('*').eq('tenant_id',plan.tenant_id).eq('plan_id',plan.id),current),
    pagedRows<ServiceReview>(()=>franchiseClient.from('uni_franchise_service_reviews').select('*').eq('tenant_id',plan.tenant_id).eq('plan_id',plan.id),current)]);
   if(!current())return;
   const list=catalogue.error?null:parseServiceProgrammes(catalogue.data,plan.tenant_id,plan.id);
   if(!list)throw Error('Catalogue unavailable');
   const verified=parseServiceHistory(requests,reviews,plan.tenant_id,plan.id);
   setProgrammes(list);setHistory(verified);
   setPending(prior=>{
    if(prior&&verified.requests.some(r=>r.id===prior.p_request&&r.created_by===user?.id&&r.request_ref===prior.p_ref&&r.service_kind===prior.p_kind&&r.programme_id===prior.p_programme&&r.period_start===prior.p_start&&r.period_end===prior.p_end&&r.requested_students===prior.p_students&&r.requested_minutes===prior.p_minutes))return null;
    return prior;
   });
  }catch{if(current())setError('Service records or academic programme counts could not be verified. Check the managed service patch and approved centre session. No quote or request is available.');}
  finally{if(current())setLoading(false);}})();
  return()=>{generation.current++};
 },[allowed,plan.tenant_id,plan.id,user?.id,refresh]);
 const selected=programmes.find(p=>p.id===programme);
 const candidate=history?.requests.find(r=>r.id===reviewId&&r.created_by!==user?.id&&!history.reviews.has(r.id));
 const ready=allowed&&!loading&&!error&&!busy&&!!history;
 const valid=servicePeriod(start,end,pakistanDay())&&opaqueReference(reference.trim())&&(kind==='lecturer'?!!selected&&whole(students,selected.active_students):whole(minutes,60000));
 let quote:number|null=null,rateMinor:number|null=null;
 if(candidate&&decision==='changes_requested'){quote=0;rateMinor=0;}
 else if(candidate){try{rateMinor=minor(rate);quote=serviceQuote(candidate.service_kind,candidate.requested_students,candidate.requested_minutes,rateMinor)}catch{/* Invalid quote remains unavailable. */}}
 async function send(input:ServiceRequestInput){
  if(!ready||lock.current)return;
  lock.current=true;setBusy(true);setPending(input);setNotice('');
  try{
   const {data,error}=await franchiseClient.rpc('submit_uni_franchise_service_request',input);
   if(!alive.current)return;
   if(error||!validServiceReceipt(data,input))throw Error();
   setPending(null);setReference('');setStudents('');setMinutes('');setNotice('Service request recorded. No booking or payment has been authorised.');
  }catch{if(alive.current)setNotice('Request was not confirmed. Refresh records or retry the exact same request; do not create a duplicate.')}
  finally{lock.current=false;if(alive.current){setBusy(false);setRefresh(v=>v+1)}}
 }
 function submit(e:React.FormEvent){
  e.preventDefault();if(!ready)return;
  if(pending){void send(pending);return;}
  if(!valid){setNotice('Check the dates, reference and quantity against the current programme.');return;}
  try{void send({p_tenant:plan.tenant_id,p_plan:plan.id,p_request:crypto.randomUUID(),p_kind:kind,p_programme:kind==='lecturer'?programme:null,p_start:start,p_end:end,p_students:kind==='lecturer'?Number(students):0,p_minutes:kind==='hr'?Number(minutes):0,p_ref:reference.trim()});}
  catch{setNotice('The device could not create a secure request identifier.');}
 }
 async function review(e:React.FormEvent){
  e.preventDefault();if(!ready||!hq||!candidate||quote===null||rateMinor===null||!opaqueReference(reviewRef.trim())||lock.current)return;
  const input:ServiceReviewInput={p_tenant:plan.tenant_id,p_plan:plan.id,p_request:candidate.id,p_decision:decision,p_rate:rateMinor,p_ref:reviewRef.trim()};
  const expected=quote;lock.current=true;setBusy(true);setNotice('');
  try{
   const {data,error}=await franchiseClient.rpc('review_uni_franchise_service_request',input);
   if(!alive.current)return;
   if(error||!validServiceReviewReceipt(data,input,expected))throw Error();
   setReviewId('');setRate('');setReviewRef('');setNotice('Independent planning decision recorded. It is not an invoice or staff allocation.');
  }catch{if(alive.current)setNotice('Review not confirmed. Refresh before retrying; a changed programme count requires a new request.')}
  finally{lock.current=false;if(alive.current){setBusy(false);setRefresh(v=>v+1)}}
 }
 if(!allowed)return null;
 const unreviewed=history?.requests.filter(r=>r.created_by!==user?.id&&!history.reviews.has(r.id))||[];
 return <section className="rounded-xl border bg-card p-4 sm:p-6 space-y-4" aria-labelledby="franchise-service-title">
  <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="franchise-service-title" className="text-lg font-semibold">Central lecturer and HR service requests</h2><p className="text-sm text-muted-foreground">Separate chargeable services · current plan revision {plan.revision}</p></div><Button variant="outline" disabled={loading||busy} onClick={()=>setRefresh(v=>v+1)}>Refresh service records</Button></div>
  <p className="rounded-lg border p-3 text-sm">Recorded active programme enrolments are an upper bound, not proof that students attend this physical centre. Confirm the eligible in-centre/hybrid cohort and actual delivery separately. Requests and quotes do not book a lecturer, approve a timesheet, post an invoice or pay staff.</p>
  <div className="flex flex-wrap gap-2">{hq?<Button asChild variant="outline"><Link to="/landlord/finance">Existing finance workspace</Link></Button>:<><Button asChild variant="outline"><Link to="/director/programmes">Academic programmes</Link></Button><Button asChild variant="outline"><Link to="/director/finance">Teaching rates and finance</Link></Button></>}</div>
  {loading&&<p role="status">Verifying current programme and service records…</p>}{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {!loading&&!error&&history&&<>
   <form onSubmit={submit} className="rounded-lg border p-4 space-y-3"><h3 className="font-semibold">Request central support</h3>
    <fieldset disabled={busy||!!pending} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
     <label className="text-sm font-medium">Service<select className={field} value={kind} onChange={e=>setKind(e.target.value as ServiceKind)}><option value="lecturer">Central lecturer</option><option value="hr">Additional HR</option></select></label>
     {kind==='lecturer'?<><label className="text-sm font-medium">Active centre programme<select className={field} value={programme} required onChange={e=>{setProgramme(e.target.value);setStudents('')}}><option value="">Choose programme</option>{programmes.map(p=><option key={p.id} value={p.id}>{p.title} · {p.active_students} recorded active</option>)}</select></label><label className="text-sm font-medium">Eligible students requested<Input required inputMode="numeric" className="mt-1" value={students} onChange={e=>setStudents(e.target.value)}/></label></>:<label className="text-sm font-medium">Requested HR minutes<Input required inputMode="numeric" className="mt-1" value={minutes} onChange={e=>setMinutes(e.target.value)}/></label>}
     <label className="text-sm font-medium">Service starts<Input required type="date" className="mt-1" value={start} min={pakistanDay()} onChange={e=>setStart(e.target.value)}/></label><label className="text-sm font-medium">Service ends<Input required type="date" className="mt-1" value={end} min={start} onChange={e=>setEnd(e.target.value)}/></label>
     <label className="text-sm font-medium">Agreement / request reference<Input required maxLength={100} className="mt-1" value={reference} onChange={e=>setReference(e.target.value)}/></label>
    </fieldset>
    {kind==='lecturer'&&selected&&<p className="text-sm">Current enrolment upper bound: {selected.active_students}. The submitted count is rechecked at HQ review.</p>}
    {pending&&<p className="text-sm">An exact request retry is retained in this session. Refresh to check whether it was recorded before starting another request.</p>}
    <div className="flex flex-wrap gap-2"><Button type="submit" disabled={!ready||(!pending&&!valid)}>{pending?'Retry identical request':'Submit service request'}</Button>{pending&&<Button type="button" variant="outline" disabled={!ready||history.requests.some(r=>r.id===pending.p_request||r.request_ref===pending.p_ref)} onClick={()=>{setPending(null);setNotice('No matching record in the refreshed snapshot. Review before using a new reference; duplicate references are rejected by the server.');}}>Edit after checking records</Button>}</div>
   </form>
   <h3 className="font-semibold">Service request history</h3><div className="grid gap-3 sm:grid-cols-2">{history.requests.map(r=>{const v=history.reviews.get(r.id);return <article key={r.id} className="min-w-0 rounded-lg border p-4 space-y-2"><h4 className="font-semibold break-words">{r.service_kind==='lecturer'?r.programme_title:'Additional HR support'}</h4><p className="text-sm">{r.period_start} – {r.period_end}</p><p className="text-sm">{r.service_kind==='lecturer'?r.requested_students+' requested students / '+r.active_students+' recorded at submission':r.requested_minutes+' requested minutes'}</p><p className="text-sm break-all">Ref: {r.request_ref}</p><p className="text-sm">{v?v.decision==='quoted_for_planning'?'Planning quote: '+formatPkr(v.quoted_minor)+' ('+formatPkr(v.rate_minor)+(r.service_kind==='lecturer'?' per student)':' per hour)'):'Changes requested':'Awaiting independent HQ review'}</p></article>})}</div>
   {!history.requests.length&&<p className="text-sm text-muted-foreground">No requests recorded for this plan revision.</p>}
   {hq&&<form onSubmit={review} className="rounded-lg border p-4 space-y-3"><h3 className="font-semibold">Independent HQ service quote</h3><fieldset className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" disabled={busy}>
    <label className="text-sm font-medium">Request<select required className={field} value={reviewId} onChange={e=>{setReviewId(e.target.value);setRate('')}}><option value="">Choose independent request</option>{unreviewed.map(r=><option key={r.id} value={r.id}>{r.service_kind} · {r.request_ref}</option>)}</select></label>
    <label className="text-sm font-medium">Decision<select className={field} value={decision} onChange={e=>setDecision(e.target.value as ServiceDecision)}><option value="quoted_for_planning">Quote for planning</option><option value="changes_requested">Request changes</option></select></label>
    {decision==='quoted_for_planning'&&<label className="text-sm font-medium">Indicative rate (PKR {candidate?.service_kind==='hr'?'per hour':'per student'})<Input required inputMode="decimal" className="mt-1" value={rate} onChange={e=>setRate(e.target.value)}/></label>}
    <label className="text-sm font-medium">Review reference<Input required maxLength={100} className="mt-1" value={reviewRef} onChange={e=>setReviewRef(e.target.value)}/></label>
   </fieldset>{quote!==null&&candidate&&<p className="font-semibold">Proposed separate charge: {formatPkr(quote)}</p>}
   <p className="text-sm text-muted-foreground">For a shared lecturer, determine the per-student rate from the agreed group cost and verified participating cohorts using the pro-rata planner. This quote is separate from the 20% fee.</p><Button type="submit" disabled={!ready||!candidate||quote===null||!opaqueReference(reviewRef.trim())}>Record independent decision</Button></form>}
  </>}
 </section>;
}
