import {describe,expect,it} from 'vitest';
import {calculateDcf,calculateStockDeal,sampleDcf,sampleDeal,islamicCaseStudies} from '@/lib/financeEducationModels';
describe('original finance education worksheets',()=>{
 it('discounts each of five annual cash flows and terminal value, then deducts net debt',()=>{
  const result=calculateDcf(sampleDcf)!;expect(result.forecasts).toHaveLength(5);
  expect(result.forecasts[0].fcf).toBe(21);
  expect(result.forecasts[0].pv).toBeCloseTo(21/1.1);
  expect(result.terminal).toBeCloseTo((20*1.05**5*1.02)/.08);
  expect(result.enterprise).toBeCloseTo(result.forecasts.reduce((sum,row)=>sum+row.pv,result.terminalPv));
  expect(result.equity).toBeCloseTo(result.enterprise-30);expect(result.perShare).toBeCloseTo(result.equity/10);
  expect(calculateDcf({...sampleDcf,wacc:12})!.enterprise).toBeLessThan(result.enterprise);
 });
 it('rejects invalid denominator and non-finite inputs instead of showing an infinite valuation',()=>{
  for(const patch of [{wacc:2},{wacc:2.5},{shares:0},{baseFcf:NaN},{annualGrowth:Infinity}])expect(calculateDcf({...sampleDcf,...patch})).toBeNull();
 });
 it('calculates all-stock dilution with explicit new shares and combined income',()=>{
  const d=calculateStockDeal(sampleDeal)!;expect(d.issued).toBe(10);expect(d.combinedIncome).toBe(117);expect(d.combinedShares).toBe(60);expect(d.buyerEps).toBe(2);expect(d.combinedEps).toBe(1.95);expect(d.changePct).toBeCloseTo(-2.5);
  expect(calculateStockDeal({...sampleDeal,afterTaxSynergies:10})!.changePct).toBeGreaterThan(0);
  expect(calculateStockDeal({...sampleDeal,buyerPrice:0})).toBeNull();
 });
 it('contains distinct original concept questions with bounded answers',()=>{
  expect(new Set(islamicCaseStudies.map(c=>c.id)).size).toBe(islamicCaseStudies.length);
  for(const c of islamicCaseStudies)expect(c.answer).toBeLessThan(c.options.length);
 });
});
