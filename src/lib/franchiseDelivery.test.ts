import {describe,it,expect} from 'vitest';
import {deliveredCharge,parseDeliveryCases,deliveryStage,type Acceptance,type Delivery,type DeliveryReview} from './franchiseDelivery';
import type {ServiceRequest,ServiceReview} from './franchiseServices';
const id=(n:number)=>'bb000000-0000-4000-8000-'+String(n).padStart(12,'0');
const tenant=id(1),plan=id(2),request=id(3),branch=id(4),hq=id(5);
const req:ServiceRequest={id:request,tenant_id:tenant,plan_id:plan,service_kind:'lecturer',programme_id:id(6),programme_title:'Computing',period_start:'2026-12-11',period_end:'2026-12-20',request_ref:'cohort-ref',requested_students:2,active_students:3,requested_minutes:0,created_by:branch,created_at:'2026-12-10T10:00:00Z'};
const quote:ServiceReview={id:id(7),tenant_id:tenant,plan_id:plan,request_id:request,decision:'quoted_for_planning',rate_minor:125000,quoted_minor:250000,review_ref:'quote-ref',reviewed_by:hq,reviewed_at:'2026-12-10T11:00:00Z'};
const accept:Acceptance={id:id(8),tenant_id:tenant,plan_id:plan,request_id:request,quote_id:quote.id,decision:'accepted',evidence_ref:'consent-ref',created_by:branch,created_at:'2026-12-10T12:00:00Z'};
const delivered:Delivery={id:id(9),tenant_id:tenant,plan_id:plan,request_id:request,acceptance_id:accept.id,service_kind:'lecturer',actual_students:1,actual_minutes:0,rate_minor:125000,charge_minor:125000,evidence_ref:'attendance-ref',created_by:branch,created_at:'2026-12-21T10:00:00Z'};
const review:DeliveryReview={id:id(10),tenant_id:tenant,plan_id:plan,request_id:request,delivery_id:delivered.id,decision:'ready_for_billing_review',review_ref:'review-ref',reviewed_by:hq,reviewed_at:'2026-12-21T11:00:00Z'};
const parse=(a:unknown=[accept],d:unknown=[delivered],v:unknown=[review])=>parseDeliveryCases([req],[quote],a,d,v,tenant);
describe('franchise service delivery records',()=>{
 it('calculates exact bounded actual quantities, including zero cancellation charges',()=>{
  expect(deliveredCharge('lecturer',1,0,125000)).toBe(125000);
  expect(deliveredCharge('hr',0,30,100001)).toBe(50001);
  expect(deliveredCharge('hr',0,1,1)).toBe(0);
  expect(deliveredCharge('lecturer',0,0,125000)).toBe(0);
  expect(()=>deliveredCharge('lecturer',2,1,125000)).toThrow();
  expect(()=>deliveredCharge('hr',0,60001,100)).toThrow();
 });
 it('preserves independent stages without claiming an invoice',()=>{
  expect(deliveryStage(parse([],[],[])[0])).toBe('awaiting_acceptance');
  expect(deliveryStage(parse([accept],[],[])[0])).toBe('accepted');
  expect(deliveryStage(parse([accept],[delivered],[])[0])).toBe('awaiting_billing_review');
  expect(deliveryStage(parse()[0])).toBe('ready_for_billing_review');
 });
 it('rejects foreign or declined quotes, excessive quantities, rate overrides, and self-review',()=>{
  for(const a of [[{...accept,tenant_id:id(99)}],[{...accept,quote_id:id(99)}],[{...accept,created_by:hq}],[{...accept,decision:['accepted']}],[{...accept,decision:'declined'}],[accept,accept]])expect(()=>parse(a)).toThrow();
  for(const d of [[{...delivered,actual_students:3,charge_minor:375000}],[{...delivered,rate_minor:1,charge_minor:1}],[{...delivered,charge_minor:1}],[{...delivered,acceptance_id:id(99)}]])expect(()=>parse([accept],d)).toThrow();
  expect(()=>parse([accept],[delivered],[{...review,reviewed_by:branch}])).toThrow();
  expect(()=>parse([accept],[delivered],[{...review,delivery_id:id(99)}])).toThrow();
 });
});
