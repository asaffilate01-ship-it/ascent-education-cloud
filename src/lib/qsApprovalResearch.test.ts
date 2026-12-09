import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {QS_AWARD_RESEARCH,QS_ENGLAND_COMPARATORS,QS_APPROVAL_ACTIONS} from '@/lib/qsApprovalResearch';
describe('Pakistan QS award research boundary',()=>{
 it('uses current internationally listed Pearson codes rather than England comparators or expired 2020 awards',()=>{
  expect(QS_AWARD_RESEARCH.map(q=>q.code)).toEqual(['610/2941/5','610/2942/7','610/0938/6','610/0939/8']);
  expect(QS_ENGLAND_COMPARATORS.map(q=>q.code)).toEqual(['603/7861/X','603/7863/3']);
  expect(QS_APPROVAL_ACTIONS.length).toBe(6);
 });
 it('keeps regulated research separate from public course discovery and enrolment',()=>{
  for(const path of ['src/lib/quantitySurveying.ts','src/components/construction/QuantitySurveyingCatalogue.tsx','src/pages/promo/QuantitySurveying.tsx','src/lib/courseInterest.ts']){
   const file=readFileSync(path,'utf8');
   expect(file).not.toContain('qsApprovalResearch');
   for(const q of QS_AWARD_RESEARCH)expect(file).not.toContain(q.code);
  }
 });
});
