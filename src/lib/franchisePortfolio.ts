import type { FranchisePlan } from '@/integrations/supabase/franchise-types';
import { franchiseForecast } from './franchisePlanning';

export function franchisePortfolio(plans:FranchisePlan[],asOf:string){
 const now=Date.parse(asOf+'T00:00:00Z');
 if(!Number.isFinite(now))throw Error('Invalid portfolio date.');
 const map=new Map<string,FranchisePlan>();
 for(const p of plans)if(!map.has(p.tenant_id)||map.get(p.tenant_id)!.revision<p.revision)map.set(p.tenant_id,p);
 const rows=[...map.values()].map(p=>{
   const f=franchiseForecast({centreGross:p.centre_gross_minor,consultancyGross:p.consultancy_minor,refunds:p.refunds_minor,taxes:p.taxes_minor,passThrough:p.pass_through_minor,
   onlineReferralRevenue:p.online_referrals_minor,rent:p.rent_minor,localStaff:p.staff_minor,lecturerCharge:p.lecturer_minor,hrCharge:p.hr_minor,otherCosts:p.other_minor});
   const endDates=[p.head_end,p.sub_end].filter((d):d is string=>!!d).sort();
   const days=endDates.length?Math.floor((Date.parse(endDates[0]+'T00:00:00Z')-now)/86400000):null;
   const leaseReview=days===null?'unrecorded':days<0?'expired':days<=90?'due_within_90_days':'later';
   return {plan:p,forecast:f,days,leaseReview};
 });
 return {rows,monthlyHqRoyalty:rows.reduce((s,r)=>s+r.forecast.royalty,0),
 monthlyBranchOperatingResult:rows.reduce((s,r)=>s+r.forecast.branchOperatingResult,0),
 recordedRent:rows.reduce((s,r)=>s+r.plan.rent_minor,0),
 potentialHqRentExposure:rows.filter(r=>r.plan.property_model==='hq_head_lease').reduce((s,r)=>s+r.plan.rent_minor,0),
 renewalReview:rows.filter(r=>r.leaseReview!=='later').length};
}
