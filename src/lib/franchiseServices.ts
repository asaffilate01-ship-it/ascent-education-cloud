import {MAX_MINOR} from './franchisePlanning';
export type ServiceKind='lecturer'|'hr';
export type ServiceDecision='quoted_for_planning'|'changes_requested';
export type ServiceProgramme={id:string;title:string;active_students:number};
export type ServiceRequest={id:string;tenant_id:string;plan_id:string;service_kind:ServiceKind;programme_id:string|null;programme_title:string|null;period_start:string;period_end:string;request_ref:string;requested_students:number;active_students:number;requested_minutes:number;created_by:string;created_at:string};
export type ServiceReview={id:string;tenant_id:string;plan_id:string;request_id:string;decision:ServiceDecision;rate_minor:number;quoted_minor:number;review_ref:string;reviewed_by:string;reviewed_at:string};
export type ServiceRequestInput={p_tenant:string;p_plan:string;p_request:string;p_kind:ServiceKind;p_programme:string|null;p_start:string;p_end:string;p_students:number;p_minutes:number;p_ref:string};
export type ServiceReviewInput={p_tenant:string;p_plan:string;p_request:string;p_decision:ServiceDecision;p_rate:number;p_ref:string};
export const opaqueReference=(v:string)=>/^[A-Za-z0-9._:-]{1,100}$/.test(v);
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const bounded=(v:unknown,max:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=max;
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const day=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
const stamp=(v:unknown)=>typeof v==='string'&&/(Z|[+-]\d\d:\d\d)$/.test(v)&&Number.isFinite(Date.parse(v));
export function pakistanDay(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const part=(type:string)=>parts.find(p=>p.type===type)?.value;
 return part('year')+'-'+part('month')+'-'+part('day');
}
export function servicePeriod(start:string,end:string,today:string){
 if(!day(start)||!day(end)||!day(today)||start<today||end<start)return false;
 return Date.parse(end+'T00:00:00Z')-Date.parse(today+'T00:00:00Z')<=366*86400000;
}
export function serviceQuote(kind:ServiceKind,students:number,minutes:number,rate:number):number{
 if(!bounded(rate,MAX_MINOR)||rate===0)throw Error('Positive bounded rate required');
 if(!bounded(students,100000)||!bounded(minutes,60000))throw Error('Invalid service quantity');
 if(kind==='lecturer'?(students===0||minutes!==0):kind==='hr'?(students!==0||minutes===0):true)throw Error('Invalid service quantity');
 const total=kind==='lecturer'?rate*students:Math.floor((rate*minutes+30)/60);
 if(!bounded(total,MAX_MINOR)||total===0)throw Error('Quote outside planning bounds');
 return total;
}
export function parseServiceProgrammes(v:unknown,tenant:string,plan:string):ServiceProgramme[]|null{
 if(!exact(v,['version','tenant_id','plan_id','programmes'])||v.version!=='uni-franchise-service-programmes-v1'||v.tenant_id!==tenant||v.plan_id!==plan||!Array.isArray(v.programmes)||v.programmes.length>500)return null;
 const seen=new Set<string>(),out:ServiceProgramme[]=[];
 for(const r of v.programmes){
  if(!exact(r,['id','title','active_students'])||!uuid(r.id)||seen.has(r.id)||typeof r.title!=='string'||!r.title.trim()||r.title.length>500||!bounded(r.active_students,100000))return null;
  seen.add(r.id);out.push({id:r.id,title:r.title,active_students:r.active_students});
 }
 return out;
}
export function parseServiceHistory(requests:unknown,reviews:unknown,tenant:string,plan:string){
 if(!Array.isArray(requests)||!Array.isArray(reviews)||requests.length>10000||reviews.length>10000)throw Error('Unverified service history');
 const map=new Map<string,ServiceRequest>(),reviewMap=new Map<string,ServiceReview>(),ids=new Set<string>();
 for(const r of requests){
  if(!exact(r,['id','tenant_id','plan_id','service_kind','programme_id','programme_title','period_start','period_end','request_ref','requested_students','active_students','requested_minutes','created_by','created_at'])||
   !uuid(r.id)||map.has(r.id)||r.tenant_id!==tenant||r.plan_id!==plan||!uuid(r.created_by)||!stamp(r.created_at)||
   !day(r.period_start)||!day(r.period_end)||r.period_end<r.period_start||Date.parse(r.period_end)-Date.parse(r.period_start)>366*86400000||
   typeof r.request_ref!=='string'||!opaqueReference(r.request_ref)||!bounded(r.requested_students,100000)||!bounded(r.active_students,100000)||!bounded(r.requested_minutes,60000))throw Error('Unverified service request');
  if(r.service_kind==='lecturer'){
   if(!uuid(r.programme_id)||typeof r.programme_title!=='string'||!r.programme_title.trim()||r.programme_title.length>500||!r.requested_students||r.requested_students>r.active_students||r.requested_minutes!==0)throw Error('Unverified lecturer request');
  }else if(r.service_kind!=='hr'||r.programme_id!==null||r.programme_title!==null||r.requested_students!==0||r.active_students!==0||r.requested_minutes===0)throw Error('Unverified HR request');
  map.set(r.id,r as unknown as ServiceRequest);
 }
 for(const r of reviews){
  if(!exact(r,['id','tenant_id','plan_id','request_id','decision','rate_minor','quoted_minor','review_ref','reviewed_by','reviewed_at'])||
   !uuid(r.id)||ids.has(r.id)||!uuid(r.request_id)||reviewMap.has(r.request_id)||r.tenant_id!==tenant||r.plan_id!==plan||!uuid(r.reviewed_by)||!stamp(r.reviewed_at)||
   typeof r.review_ref!=='string'||!opaqueReference(r.review_ref)||!bounded(r.rate_minor,MAX_MINOR)||!bounded(r.quoted_minor,MAX_MINOR))throw Error('Unverified service review');
  const req=map.get(r.request_id);
  if(!req||req.created_by===r.reviewed_by||Date.parse(r.reviewed_at as string)<Date.parse(req.created_at))throw Error('Unverified service reviewer');
  if(r.decision==='quoted_for_planning'){
   if(serviceQuote(req.service_kind,req.requested_students,req.requested_minutes,r.rate_minor)!==r.quoted_minor)throw Error('Quote mismatch');
  }else if(r.decision!=='changes_requested'||r.rate_minor!==0||r.quoted_minor!==0)throw Error('Invalid decision');
  ids.add(r.id);reviewMap.set(r.request_id,r as unknown as ServiceReview);
 }
 return {requests:[...map.values()].sort((a,b)=>b.created_at.localeCompare(a.created_at)||a.id.localeCompare(b.id)),reviews:reviewMap};
}
export function validServiceReceipt(v:unknown,input:ServiceRequestInput){
 return exact(v,['id','tenant_id','plan_id','active_students'])&&v.id===input.p_request&&v.tenant_id===input.p_tenant&&v.plan_id===input.p_plan&&bounded(v.active_students,100000)&&(input.p_kind==='hr'?v.active_students===0:v.active_students>=input.p_students);
}
export function validServiceReviewReceipt(v:unknown,input:ServiceReviewInput,amount:number){
 return exact(v,['id','request_id','decision','quoted_minor'])&&uuid(v.id)&&v.request_id===input.p_request&&v.decision===input.p_decision&&v.quoted_minor===amount;
}
