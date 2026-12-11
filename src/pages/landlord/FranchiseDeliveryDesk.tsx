import {useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {useAuth} from '@/contexts/AuthContext';
import {franchiseClient,type FranchisePlan} from '@/integrations/supabase/franchise-types';
import {pagedRows} from '@/lib/pagedRows';
import {formatPkr} from '@/lib/franchisePlanning';
import {pakistanDay,opaqueReference,type ServiceRequest,type ServiceReview} from '@/lib/franchiseServices';
import {deliveredCharge,deliveryStage,parseDeliveryCases,type DeliveryCase,type Acceptance,type Delivery,type DeliveryReview,type AcceptanceInput,type DeliveryInput,type DeliveryReviewInput} from '@/lib/franchiseDelivery';
const field='mt-1 min-h-11 w-full rounded-md border bg-background px-3 py-2';
const quantity=(v:string,max:number)=>/^\d{1,6}$/.test(v)&&Number(v)<=max;
const labels={awaiting_acceptance:'Awaiting centre acceptance',accepted:'Accepted terms · delivery not recorded',declined:'Declined terms',awaiting_billing_review:'Awaiting independent billing review',ready_for_billing_review:'Evidence accepted for billing review',changes_requested:'Changes requested'};
export default function FranchiseDeliveryDesk({plan,hq}:{plan:FranchisePlan;hq:boolean}){
 const {user}=useAuth();
 const allowed=!!user&&(hq?user.role==='superadmin'&&user.roles?.includes('superadmin'):user.role==='centre_director'&&user.roles?.includes('centre_director')&&user.tenantId===plan.tenant_id);
 const [cases,setCases]=useState<DeliveryCase[]|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState(''),[refresh,setRefresh]=useState(0),[busy,setBusy]=useState(false);
 const [chosen,setChosen]=useState(''),[reference,setReference]=useState(''),[count,setCount]=useState(''),[accept,setAccept]=useState<AcceptanceInput['decision']>('accepted'),[decision,setDecision]=useState<DeliveryReviewInput['decision']>('ready_for_billing_review');
 const lock=useRef(false),alive=useRef(true),generation=useRef(0);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;generation.current++;lock.current=false}},[]);
 useEffect(()=>{
  const ticket=++generation.current,current=()=>alive.current&&generation.current===ticket;
  setCases(null);setLoading(true);setError('');
  if(!allowed){setLoading(false);return;}
  void(async()=>{try{
   const tenant=plan.tenant_id;
   const [requests,quotes,acceptances,deliveries,reviews]=await Promise.all([
    pagedRows<ServiceRequest>(()=>franchiseClient.from('uni_franchise_service_requests').select('*').eq('tenant_id',tenant),current),
    pagedRows<ServiceReview>(()=>franchiseClient.from('uni_franchise_service_reviews').select('*').eq('tenant_id',tenant),current),
    pagedRows<Acceptance>(()=>franchiseClient.from('uni_franchise_service_acceptances').select('*').eq('tenant_id',tenant),current),
    pagedRows<Delivery>(()=>franchiseClient.from('uni_franchise_service_deliveries').select('*').eq('tenant_id',tenant),current),
    pagedRows<DeliveryReview>(()=>franchiseClient.from('uni_franchise_delivery_reviews').select('*').eq('tenant_id',tenant),current)]);
   if(!current())return;
   setCases(parseDeliveryCases(requests,quotes,acceptances,deliveries,reviews,tenant));
  }catch{if(current())setError('Service delivery history could not be verified. Confirm the managed delivery patch and approved session. No charge or write is available.');}
  finally{if(current())setLoading(false)}})();
  return()=>{generation.current++};
 },[allowed,plan.tenant_id,plan.id,user?.id,refresh]);
 const current=cases?.find(c=>c.request.id===chosen),today=pakistanDay();
 const stage=current?deliveryStage(current):null;
 const canAccept=!!current&&!hq&&stage==='awaiting_acceptance'&&current.request.plan_id===plan.id&&current.request.period_start>=today&&current.quote.reviewed_by!==user?.id;
 const canDeliver=!!current&&!hq&&stage==='accepted'&&current.request.period_end<today;
 const canReview=!!current&&hq&&stage==='awaiting_billing_review'&&current.delivery?.created_by!==user?.id&&current.acceptance?.created_by!==user?.id;
 const ready=allowed&&!loading&&!error&&!busy&&!!cases;
 const max=current?.request.service_kind==='lecturer'?current.request.requested_students:current?.request.requested_minutes||0;
 let amount:number|null=null;
 if(current&&canDeliver&&quantity(count,max)){try{amount=deliveredCharge(current.request.service_kind,current.request.service_kind==='lecturer'?Number(count):0,current.request.service_kind==='hr'?Number(count):0,current.quote.rate_minor)}catch{/* invalid quantity */}}
 async function save(e:React.FormEvent){
  e.preventDefault();if(!ready||!current||!opaqueReference(reference.trim())||lock.current)return;
  const scope={tenant_id:plan.tenant_id,plan_id:current.request.plan_id,request_id:current.request.id};
  if(!canAccept&&!(canDeliver&&amount!==null)&&!canReview)return;
  lock.current=true;setBusy(true);setNotice('');
  try{
   if(canAccept){
    const input:AcceptanceInput={...scope,quote_id:current.quote.id,decision:accept,evidence_ref:reference.trim()};
    const {data,error}=await franchiseClient.from('uni_franchise_service_acceptances').insert(input).select('*').single();
    if(error||!data||data.tenant_id!==scope.tenant_id||data.plan_id!==scope.plan_id||data.request_id!==scope.request_id||data.quote_id!==input.quote_id||data.decision!==input.decision||data.evidence_ref!==input.evidence_ref||data.created_by!==user?.id)throw Error();
   }else if(canDeliver&&amount!==null&&current.acceptance){
    const input:DeliveryInput={...scope,acceptance_id:current.acceptance.id,service_kind:current.request.service_kind,actual_students:current.request.service_kind==='lecturer'?Number(count):0,actual_minutes:current.request.service_kind==='hr'?Number(count):0,rate_minor:current.quote.rate_minor,evidence_ref:reference.trim()};
    const {data,error}=await franchiseClient.from('uni_franchise_service_deliveries').insert(input).select('*').single();
    if(error||!data||data.tenant_id!==scope.tenant_id||data.plan_id!==scope.plan_id||data.request_id!==scope.request_id||data.acceptance_id!==input.acceptance_id||data.actual_students!==input.actual_students||data.actual_minutes!==input.actual_minutes||data.rate_minor!==input.rate_minor||data.charge_minor!==amount||data.evidence_ref!==input.evidence_ref||data.created_by!==user?.id)throw Error();
   }else if(canReview&&current.delivery){
    const input:DeliveryReviewInput={...scope,delivery_id:current.delivery.id,decision,review_ref:reference.trim()};
    const {data,error}=await franchiseClient.from('uni_franchise_delivery_reviews').insert(input).select('*').single();
    if(error||!data||data.tenant_id!==scope.tenant_id||data.plan_id!==scope.plan_id||data.request_id!==scope.request_id||data.delivery_id!==input.delivery_id||data.decision!==decision||data.review_ref!==input.review_ref||data.reviewed_by!==user?.id)throw Error();
   }else throw Error();
   if(alive.current){setReference('');setCount('');setNotice('Record confirmed. No invoice, payment, booking or payroll action was created.');}
  }catch{if(alive.current)setNotice('Write not confirmed. Refresh and review the immutable history before retrying; duplicate stages are rejected.');}
  finally{lock.current=false;if(alive.current){setBusy(false);setRefresh(v=>v+1)}}
 }
 if(!allowed)return null;
 return <section className="rounded-xl border bg-card p-4 sm:p-6 space-y-4" aria-labelledby="franchise-delivery-title">
  <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="franchise-delivery-title" className="text-lg font-semibold">Service acceptance and delivery review</h2><p className="text-sm text-muted-foreground">Centre consent, completed service evidence and separate charges · includes historical accepted plans</p></div><Button variant="outline" disabled={loading||busy} onClick={()=>setRefresh(v=>v+1)}>Refresh delivery history</Button></div>
  <p className="rounded-lg border p-3 text-sm">The receiving centre records acceptance of quoted terms and declares eligible delivered students or HR minutes after the period has ended. HQ must independently check attendance or approved timesheets and evidence. A billing-review amount is not an invoice, legally binding signature, verified attendance, staff payment or settlement. No automatic charges.</p>
  {loading&&<p role="status">Verifying linked service records…</p>}{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  {!loading&&!error&&cases&&<>
   <label className="block text-sm font-medium">Quoted service<select className={field} value={chosen} disabled={busy} onChange={e=>{setChosen(e.target.value);setReference('');setCount('');setAccept('accepted');setDecision('ready_for_billing_review')}}><option value="">Choose a quoted request</option>{cases.map(c=><option key={c.request.id} value={c.request.id}>{c.request.service_kind==='lecturer'?c.request.programme_title:'HR support'} · {c.request.request_ref} · {labels[deliveryStage(c)]}</option>)}</select></label>
   {!cases.length&&<p className="text-sm text-muted-foreground">No independently quoted services are available yet.</p>}
   {current&&<>
    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
     <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Service period</p><p className="font-medium">{current.request.period_start} – {current.request.period_end}</p></div>
     <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Quoted separate charge</p><p className="text-xl font-semibold tabular-nums">{formatPkr(current.quote.quoted_minor)}</p><p className="text-sm">{formatPkr(current.quote.rate_minor)} / {current.request.service_kind==='lecturer'?'student':'hour'}</p></div>
     <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Current stage</p><p className="font-medium">{labels[deliveryStage(current)]}</p>{current.request.plan_id!==plan.id&&<p className="text-xs text-muted-foreground">Historical plan</p>}</div>
    </div>
    {current.acceptance&&<p className="text-sm break-words">Centre decision: {current.acceptance.decision} · evidence {current.acceptance.evidence_ref}</p>}
    {current.delivery&&<p className="text-sm break-words">Declared delivered: {current.request.service_kind==='lecturer'?current.delivery.actual_students+' students':current.delivery.actual_minutes+' minutes'} · proposed charge {formatPkr(current.delivery.charge_minor)} · evidence {current.delivery.evidence_ref}</p>}
    {current.review&&<p className="text-sm break-words">HQ review: {labels[current.review.decision]} · reference {current.review.review_ref}</p>}
    {canAccept||canDeliver||canReview?<form className="space-y-3 rounded-lg border p-4" onSubmit={save}>
     <h3 className="font-semibold">{canAccept?'Record centre decision':canDeliver?'Declare completed delivery':'Record independent billing review'}</h3>
     <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
      {canAccept&&<label className="text-sm font-medium">Decision<select className={field} value={accept} onChange={e=>setAccept(e.target.value as AcceptanceInput['decision'])}><option value="accepted">Accept quoted terms for recorded delivery</option><option value="declined">Decline quoted terms</option></select></label>}
      {canDeliver&&<label className="text-sm font-medium">{current.request.service_kind==='lecturer'?'Actual eligible students':'Actual HR minutes'} (maximum {max})<Input className="mt-1" required inputMode="numeric" value={count} onChange={e=>setCount(e.target.value)}/></label>}
      {canReview&&<label className="text-sm font-medium">Decision<select className={field} value={decision} onChange={e=>setDecision(e.target.value as DeliveryReviewInput['decision'])}><option value="ready_for_billing_review">Accept evidence for billing review</option><option value="changes_requested">Request changes; no charge approval</option></select></label>}
      <label className="text-sm font-medium">Opaque evidence / review reference<Input className="mt-1" required maxLength={100} value={reference} onChange={e=>setReference(e.target.value)}/></label>
     </fieldset>
     {amount!==null&&canDeliver&&<p className="font-semibold">Expected separate charge: {formatPkr(amount)}</p>}
     <Button type="submit" disabled={!ready||!opaqueReference(reference.trim())||(canDeliver&&amount===null)}>{canAccept?'Record acceptance decision':canDeliver?'Record delivered quantity':'Record HQ review'}</Button>
    </form>:<p className="text-sm text-muted-foreground">No action available in the current role or stage. Terms must be accepted before delivery starts; accepted services can be reviewed after completion. Changes require a separately reviewed replacement request, not an edit of this history.</p>}
   </>}
  </>}
 </section>;
}
