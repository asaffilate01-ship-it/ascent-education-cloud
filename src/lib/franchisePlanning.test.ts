import { describe, expect, it } from 'vitest';
import { allocateLecturerCost, franchiseForecast, minor } from './franchisePlanning';
const base = { centreGross: 100000000, consultancyGross: 20000000, refunds: 0, taxes: 0, passThrough: 0, onlineReferralRevenue: 10000000, rent: 21000000, localStaff: 25000000, lecturerCharge: 9000000, hrCharge: 0, otherCosts: 10000000 };
describe('franchise draft economics', () => {
  it('keeps branch royalty, online referral commission and HR charges separate', () => {
    const r = franchiseForecast(base);
    expect(r.royalty).toBe(24000000);
    expect(r.agentCommission).toBe(500000);
    expect(r.onlineHq).toBe(9500000);
    expect(r.branchOperatingResult).toBe(31500000);
    expect(r.separateHqCharges).toBe(9000000);
  });
  it('excludes refunds and agreed adjustments, never deducts rent before royalty', () => {
    expect(franchiseForecast({ ...base, refunds: 1000000, taxes: 2000000, passThrough: 3000000 }).royalty).toBe(22800000);
    expect(franchiseForecast({ ...base, rent: 0 }).royalty).toBe(24000000);
  });
  it('rejects invalid or excess adjustments and amounts', () => {
    expect(() => franchiseForecast({ ...base, refunds: 120000001 })).toThrow();
    expect(() => franchiseForecast({ ...base, hrCharge: -1 })).toThrow();
    expect(() => minor('1.001')).toThrow();
    expect(() => minor('1e6')).toThrow();
    expect(minor('1200.05')).toBe(120005);
  });
  it('allocates every minor unit, with deterministic ties and zero headcount protection', () => {
    expect(allocateLecturerCost(12000000, [{centreId:'a',students:30},{centreId:'b',students:25},{centreId:'c',students:25},{centreId:'d',students:20}]).map(x=>x.amount)).toEqual([3600000,3000000,3000000,2400000]);
    expect(allocateLecturerCost(2,[{centreId:'c',students:1},{centreId:'b',students:1},{centreId:'a',students:1}])).toEqual([{centreId:'a',amount:1},{centreId:'b',amount:1},{centreId:'c',amount:0}]);
    expect(() => allocateLecturerCost(1,[{centreId:'a',students:0}])).toThrow();
    expect(() => allocateLecturerCost(1,[{centreId:'a',students:1},{centreId:'a',students:1}])).toThrow();
  });
});
