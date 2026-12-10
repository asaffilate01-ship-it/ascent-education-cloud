import {describe,it,expect} from 'vitest';
import type {FranchisePlan} from '@/integrations/supabase/franchise-types';
import {franchisePortfolio} from './franchisePortfolio';
const base:FranchisePlan={id:'a1',tenant_id:'a',revision:1,city:'Mirpur',jurisdiction:'AJK',package:'standard',operator_name:'Fictional',property_model:'hq_head_lease',head_start:'2026-01-01',head_end:'2027-01-01',sub_start:null,sub_end:null,legal_ref:'',landlord_ref:'',compliance_ref:'',rent_minor:1000,deposit_minor:0,setup_minor:0,centre_gross_minor:10000,consultancy_minor:0,refunds_minor:0,taxes_minor:0,pass_through_minor:0,online_referrals_minor:0,staff_minor:1000,lecturer_minor:0,hr_minor:0,other_minor:0,review_status:'draft',created_at:'2026-12-01',created_by:'hq'};
describe('franchise portfolio',()=>{
 it('uses only latest revisions, and separates projected HQ rent exposure from all rent',()=>{
 const p=franchisePortfolio([base,{...base,id:'a2',revision:2,rent_minor:2000},{...base,id:'b1',tenant_id:'b',property_model:'tripartite',head_end:null}], '2026-12-10');
 expect(p.rows.length).toBe(2);expect(p.monthlyHqRoyalty).toBe(4000);expect(p.recordedRent).toBe(3000);expect(p.potentialHqRentExposure).toBe(2000);expect(p.renewalReview).toBe(2);
 });
 it('flags expired and approaching lease dates without marking a contract as legally effective',()=>{
 const p=franchisePortfolio([{...base,head_end:'2026-12-01'},{...base,tenant_id:'b',id:'b1',head_end:'2027-01-01'}],'2026-12-10');
 expect(p.rows.map(x=>x.leaseReview)).toEqual(['expired','due_within_90_days']);
 });
});
