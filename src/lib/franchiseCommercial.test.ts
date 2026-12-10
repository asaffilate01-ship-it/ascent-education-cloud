import {describe,it,expect} from 'vitest';
import {monthlyFields,monthlyTotals,monthlyCsv,latestReturns,isClosedMonth,type MonthlyAmounts} from './franchiseCommercial';
const amounts=Object.fromEntries(monthlyFields.map(([k])=>[k,0])) as MonthlyAmounts;
const sample={...amounts,classroom_minor:100000000,hybrid_minor:20000000,consultancy_minor:10000000,physical_refunds_minor:10000000,physical_excluded_minor:5000000,online_minor:10000000,online_refunds_minor:1000000,rent_minor:21000000,staff_minor:25000000,lecturer_minor:9000000,hr_minor:1000000,utilities_minor:1000000,other_minor:4000000};
describe('franchise monthly manual returns',()=>{
 it('charges 20% on net eligible centre receipts and 5% on separate online receipts, excluding operating costs from royalty',()=>{
 const t=monthlyTotals(sample);expect(t.physical).toBe(115000000);expect(t.royalty).toBe(23000000);expect(t.agent).toBe(450000);expect(t.separateHqCharges).toBe(10000000);
 expect(t.branchRevenue+t.hqRevenue).toBe(t.physical+t.online);expect(t.branchResult).toBe(31450000);
 expect(monthlyTotals({...sample,rent_minor:0}).royalty).toBe(t.royalty);
 });
 it('does not allow online refunds to offset physical revenue',()=>{
 expect(()=>monthlyTotals({...sample,online_refunds_minor:10000001})).toThrow();
 expect(()=>monthlyTotals({...sample,staff_minor:-1})).toThrow();
 });
 it('uses only the latest monthly revision',()=>{
 expect(latestReturns([{month_start:'2026-10-01',revision:1},{month_start:'2026-11-01',revision:1},{month_start:'2026-10-01',revision:2}])).toEqual([{month_start:'2026-11-01',revision:1},{month_start:'2026-10-01',revision:2}]);
 expect(isClosedMonth('2026-11-01','2026-12-10')).toBe(true);expect(isClosedMonth('2026-12-01','2026-12-10')).toBe(false);expect(isClosedMonth('2026-13-01','2027-01-10')).toBe(false);
 });
 it('labels CSV as a draft and excludes arbitrary reference strings',()=>{
 const csv=monthlyCsv('2026-11-01',2,sample);expect(csv).toContain('UNVERIFIED MANUAL RETURN - NOT A SETTLEMENT');expect(csv).toContain('HQ franchise fee 20%,230000.00');expect(()=>monthlyCsv('=bad',2,sample)).toThrow();
 });
});
