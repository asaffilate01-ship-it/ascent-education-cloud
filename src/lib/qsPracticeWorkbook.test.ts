import {describe,it,expect} from 'vitest';
import {freshQSScenario,qsWorkbook,qsPracticeSummary,formatQSMoney} from '@/lib/qsPracticeWorkbook';
describe('fictional multi-line QS practice workbook',()=>{
 it('sums rounded line extensions and compares the fictional PKR budget',()=>{
  const r=qsWorkbook(freshQSScenario())!;
  expect(r.rows).toHaveLength(5);
  expect(r.baseMinor).toBe(31858000);
  expect(r.allowanceMinor).toBe(1414340);
  expect(r.totalMinor).toBe(33272340);
  expect(r.varianceMinor).toBe(1727660);
  expect(formatQSMoney(r.totalMinor)).toBe('PKR 332,723.40');
 });
 it('rejects duplicate or missing lines and invalid fixed decimal fields',()=>{
  const draft=freshQSScenario();
  expect(qsWorkbook({...draft,lines:draft.lines.slice(1)})).toBeNull();
  expect(qsWorkbook({...draft,lines:[draft.lines[0],draft.lines[0],...draft.lines.slice(2)]})).toBeNull();
  expect(qsWorkbook({...draft,budget:'1e6'})).toBeNull();
  expect(qsWorkbook({...draft,lines:draft.lines.map((line,i)=>i===0?{...line,quantity:'0'}:line)})).toBeNull();
  expect(qsWorkbook({...draft,lines:draft.lines.map(line=>({...line,quantity:'999999.999',rate:'9999999.99',allowance:'100'}))})).toBeNull();
 });
 it('reports deficits instead of making them disappear and keeps exports synthetic',()=>{
  const draft={...freshQSScenario(),budget:'0'};
  expect(qsWorkbook(draft)?.varianceMinor).toBe(-33272340);
  expect(qsPracticeSummary(draft)).toContain('Budget less estimate: -PKR 332,723.40');
  expect(qsPracticeSummary(draft)).toContain('not a tender');
  expect(formatQSMoney(9007199254740991)).toBe('PKR 90,071,992,547,409.91');
  expect(()=>formatQSMoney(Number.MAX_SAFE_INTEGER+1)).toThrow();
 });
});
