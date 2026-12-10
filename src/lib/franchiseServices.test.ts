import {describe,it,expect} from 'vitest';
import {pakistanDay,servicePeriod,serviceQuote,parseServiceProgrammes,parseServiceHistory,validServiceReceipt,validServiceReviewReceipt,type ServiceRequest,type ServiceReview,type ServiceRequestInput} from './franchiseServices';
const id=(n:number)=>'aa000000-0000-4000-8000-'+String(n).padStart(12,'0');
const tenant=id(1),plan=id(2),programme=id(3),request=id(4),creator=id(5),reviewer=id(6),other=id(7);
const req:ServiceRequest={id:request,tenant_id:tenant,plan_id:plan,service_kind:'lecturer',programme_id:programme,programme_title:'Computing',period_start:'2026-12-11',period_end:'2027-01-11',request_ref:'cohort-1',requested_students:2,active_students:3,requested_minutes:0,created_by:creator,created_at:'2026-12-10T10:00:00Z'};
const review:ServiceReview={id:id(8),tenant_id:tenant,plan_id:plan,request_id:request,decision:'quoted_for_planning',rate_minor:125000,quoted_minor:250000,review_ref:'quote-1',reviewed_by:reviewer,reviewed_at:'2026-12-10T11:00:00Z'};
describe('franchise central service workflow',()=>{
 it('uses Pakistan calendar dates and rejects invalid or excessive planning periods',()=>{
  expect(pakistanDay(new Date('2026-12-10T19:30:00Z'))).toBe('2026-12-11');
  expect(servicePeriod('2026-12-11','2027-01-11','2026-12-10')).toBe(true);
  expect(servicePeriod('2026-12-09','2026-12-11','2026-12-10')).toBe(false);
  expect(servicePeriod('2026-12-11','2028-01-01','2026-12-10')).toBe(false);
  expect(servicePeriod('2027-02-30','2027-03-01','2026-12-10')).toBe(false);
 });
 it('calculates separate minor-unit charges by student or HR minute, with one rounding',()=>{
  expect(serviceQuote('lecturer',2,0,125000)).toBe(250000);
  expect(serviceQuote('hr',0,90,100001)).toBe(150002);
  for(const fn of [()=>serviceQuote('lecturer',0,0,100),()=>serviceQuote('hr',1,60,100),()=>serviceQuote('hr',0,1,1),()=>serviceQuote('lecturer',100000,0,10000000000),()=>serviceQuote('hr',0,60,-1)])expect(fn).toThrow();
 });
 it('accepts only unique centre/plan-bound programme metadata without learner identifiers',()=>{
  const v={version:'uni-franchise-service-programmes-v1',tenant_id:tenant,plan_id:plan,programmes:[{id:programme,title:'Computing',active_students:3}]};
  expect(parseServiceProgrammes(v,tenant,plan)).toEqual(v.programmes);
  for(const bad of [{...v,tenant_id:other},{...v,plan_id:other},{...v,programmes:[...v.programmes,...v.programmes]},{...v,programmes:[{...v.programmes[0],student_id:id(9)}]},{...v,programmes:[{...v.programmes[0],active_students:-1}]}])expect(parseServiceProgrammes(bad,tenant,plan)).toBeNull();
 });
 it('rejects foreign, duplicate, forged, self-approved or mispriced history',()=>{
  expect(parseServiceHistory([req],[review],tenant,plan).reviews.get(request)).toEqual(review);
  for(const bad of [[{...req,tenant_id:other}],[req,req],[{...req,requested_students:4}],[{...req,requested_minutes:60}]])expect(()=>parseServiceHistory(bad,[],tenant,plan)).toThrow();
  for(const bad of [[{...review,reviewed_by:creator}],[{...review,quoted_minor:1}],[{...review,request_id:other}],[review,review],[{...review,decision:'changes_requested'}]])expect(()=>parseServiceHistory([req],bad,tenant,plan)).toThrow();
 });
 it('confirms exact command receipts before treating writes as recorded',()=>{
  const input:ServiceRequestInput={p_tenant:tenant,p_plan:plan,p_request:request,p_kind:'lecturer',p_programme:programme,p_start:req.period_start,p_end:req.period_end,p_students:2,p_minutes:0,p_ref:'cohort-1'};
  expect(validServiceReceipt({id:request,tenant_id:tenant,plan_id:plan,active_students:3},input)).toBe(true);
  expect(validServiceReceipt({id:request,tenant_id:tenant,plan_id:plan,active_students:1},input)).toBe(false);
  expect(validServiceReceipt({id:other,tenant_id:tenant,plan_id:plan,active_students:3},input)).toBe(false);
  const reviewInput={p_tenant:tenant,p_plan:plan,p_request:request,p_decision:'quoted_for_planning' as const,p_rate:125000,p_ref:'quote-1'};
  const receipt={id:review.id,request_id:request,decision:'quoted_for_planning',quoted_minor:250000};
  expect(validServiceReviewReceipt(receipt,reviewInput,250000)).toBe(true);
  expect(validServiceReviewReceipt({...receipt,quoted_minor:1},reviewInput,250000)).toBe(false);
 });
});
