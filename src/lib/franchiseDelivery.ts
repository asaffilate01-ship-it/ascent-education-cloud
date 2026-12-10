import {parseServiceHistory,serviceQuote,opaqueReference,type ServiceRequest,type ServiceReview,type ServiceKind} from './franchiseServices';
import {MAX_MINOR} from './franchisePlanning';
type Scope={tenant_id:string;plan_id:string;request_id:string};
export type AcceptanceInput=Scope & {quote_id:string;decision:'accepted'|'declined';evidence_ref:string};
export type Acceptance=AcceptanceInput & {id:string;created_by:string;created_at:string};
export type DeliveryInput=Scope & {acceptance_id:string;service_kind:ServiceKind;actual_students:number;actual_minutes:number;rate_minor:number;evidence_ref:string};
export type Delivery=DeliveryInput & {id:string;charge_minor:number;created_by:string;created_at:string};
export type DeliveryReviewInput=Scope & {delivery_id:string;decision:'ready_for_billing_review'|'changes_requested';review_ref:string};
export type DeliveryReview=DeliveryReviewInput & {id:string;reviewed_by:string;reviewed_at:string};
export type DeliveryCase={request:ServiceRequest;quote:ServiceReview;acceptance?:Acceptance;delivery?:Delivery;review?:DeliveryReview};
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const integer=(v:unknown,max:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=max;
const stamp=(v:unknown):v is string=>typeof v==='string'&&/(Z|[+-]\d\d:\d\d)$/.test(v)&&Number.isFinite(Date.parse(v));
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const ref=(v:unknown):v is string=>typeof v==='string'&&opaqueReference(v);
const scopeKeys=['tenant_id','plan_id','request_id'];
function records(v:unknown):Record<string,unknown>[]{
 if(!Array.isArray(v)||v.length>10000||v.some(r=>!r||typeof r!=='object'||Array.isArray(r)))throw Error('Unverified service delivery records');
 return v;
}
export function deliveredCharge(kind:ServiceKind,students:number,minutes:number,rate:number){
 if(!integer(students,100000)||!integer(minutes,60000)||!integer(rate,MAX_MINOR)||rate===0||(kind==='lecturer'?minutes!==0:kind==='hr'?students!==0:true))throw Error('Invalid delivered quantity or rate');
 if(students===0&&minutes===0)return 0;
 // A small positive HR interval may round to zero; retain exact paisa arithmetic.
 if(kind==='hr'){const amount=Math.floor((rate*minutes+30)/60);if(!integer(amount,MAX_MINOR))throw Error('Charge outside bounds');return amount;}
 return serviceQuote(kind,students,minutes,rate);
}
export function parseDeliveryCases(requests:unknown,reviews:unknown,acceptances:unknown,deliveries:unknown,decisions:unknown,tenant:string){
 const rr=records(requests),qq=records(reviews),aa=records(acceptances),dd=records(deliveries),vv=records(decisions);
 const all=[...rr,...qq,...aa,...dd,...vv];
 if(all.some(r=>r.tenant_id!==tenant||!uuid(r.plan_id)))throw Error('Unverified tenant or plan scope');
 const plans=new Set(rr.map(r=>r.plan_id as string));
 if(all.some(r=>!plans.has(r.plan_id as string)))throw Error('Unknown service plan');
 const cases=new Map<string,DeliveryCase>(),knownRequests=new Set<string>();
 for(const p of plans){
  const h=parseServiceHistory(rr.filter(r=>r.plan_id===p),qq.filter(r=>r.plan_id===p),tenant,p);
  for(const request of h.requests){
   if(knownRequests.has(request.id))throw Error('Duplicate request');knownRequests.add(request.id);
   const quote=h.reviews.get(request.id);
   if(quote?.decision==='quoted_for_planning')cases.set(request.id,{request,quote});
  }
 }
 const ids=new Set<string>();
 function get(r:Record<string,unknown>){
  if(!uuid(r.id)||ids.has(r.id)||!uuid(r.request_id))throw Error('Invalid record identity');
  const c=cases.get(r.request_id);
  if(!c||r.plan_id!==c.request.plan_id||r.tenant_id!==c.request.tenant_id)throw Error('Invalid request scope');
  ids.add(r.id);return c;
 }
 for(const r of aa){
  if(!exact(r,[...scopeKeys,'id','quote_id','decision','evidence_ref','created_by','created_at'])||!uuid(r.created_by)||!stamp(r.created_at)||!ref(r.evidence_ref))throw Error('Unverified quote acceptance');
  const c=get(r);
  if(c.acceptance||r.quote_id!==c.quote.id||r.created_by===c.quote.reviewed_by||Date.parse(r.created_at)<Date.parse(c.quote.reviewed_at)||!['accepted','declined'].includes(String(r.decision)))throw Error('Invalid quote acceptance');
  c.acceptance=r as unknown as Acceptance;
 }
 for(const r of dd){
  if(!exact(r,[...scopeKeys,'id','acceptance_id','service_kind','actual_students','actual_minutes','rate_minor','charge_minor','evidence_ref','created_by','created_at'])||!uuid(r.created_by)||!stamp(r.created_at)||!ref(r.evidence_ref)||!integer(r.actual_students,100000)||!integer(r.actual_minutes,60000)||!integer(r.rate_minor,MAX_MINOR)||!integer(r.charge_minor,MAX_MINOR))throw Error('Unverified delivery');
  const c=get(r);
  if(c.delivery||!c.acceptance||c.acceptance.decision!=='accepted'||r.acceptance_id!==c.acceptance.id||Date.parse(r.created_at)<Date.parse(c.acceptance.created_at)||r.service_kind!==c.request.service_kind||r.rate_minor!==c.quote.rate_minor||r.actual_students>c.request.requested_students||r.actual_minutes>c.request.requested_minutes||r.charge_minor>c.quote.quoted_minor||deliveredCharge(c.request.service_kind,r.actual_students,r.actual_minutes,r.rate_minor)!==r.charge_minor)throw Error('Invalid delivery calculation');
  c.delivery=r as unknown as Delivery;
 }
 for(const r of vv){
  if(!exact(r,[...scopeKeys,'id','delivery_id','decision','review_ref','reviewed_by','reviewed_at'])||!uuid(r.reviewed_by)||!stamp(r.reviewed_at)||!ref(r.review_ref))throw Error('Unverified billing review');
  const c=get(r);
  if(c.review||!c.delivery||!c.acceptance||r.delivery_id!==c.delivery.id||r.reviewed_by===c.delivery.created_by||r.reviewed_by===c.acceptance.created_by||Date.parse(r.reviewed_at)<Date.parse(c.delivery.created_at)||!['ready_for_billing_review','changes_requested'].includes(String(r.decision)))throw Error('Invalid independent billing review');
  c.review=r as unknown as DeliveryReview;
 }
 return [...cases.values()].sort((a,b)=>b.request.period_start.localeCompare(a.request.period_start)||a.request.id.localeCompare(b.request.id));
}
export function deliveryStage(c:DeliveryCase){
 return c.review?c.review.decision:c.delivery?'awaiting_billing_review':c.acceptance?c.acceptance.decision:'awaiting_acceptance';
}
