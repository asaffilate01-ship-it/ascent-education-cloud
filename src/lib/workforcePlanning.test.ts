import {describe,it,expect} from 'vitest';
import {workforcePlan,workforceBrief,workforceSectors,fundingRoutes} from '@/lib/workforcePlanning';
const base={organisation:'Employer',sector:workforceSectors[0],funding:fundingRoutes[4],learners:'25',weeks:'8',hours:'3',completion:'80'};
describe('workforce planning',()=>{
 it('calculates indicative learner-hours and whole-person target, not delivered outcomes',()=>{
  const plan=workforcePlan(base)!;
  expect(plan.contactHoursPerLearner).toBe(24);expect(plan.plannedLearnerHours).toBe(600);expect(plan.targetCompletions).toBe(20);
  expect(workforceBrief(plan)).toContain('Completion target (not actual outcomes): 20 / 25');
  expect(workforceBrief(plan)).toContain('no funding, contract');
  expect(workforcePlan({...base,learners:'3',completion:'50'})?.targetCompletions).toBe(2);
 });
 it('rejects unapproved choices, invalid values and oversized counts',()=>{
  for(const v of [{...base,organisation:'private@example.invalid'},{...base,funding:'secured'},{...base,learners:'10001'},{...base,learners:'1.5'},{...base,hours:'0'},{...base,weeks:'53'},{...base,completion:'101'}])expect(workforcePlan(v)).toBeNull();
 });
});
