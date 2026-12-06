import {describe, expect, it} from 'vitest';
import {resolveLearningHandoff, type LearningHandoffRequest} from '@/lib/learning/learningHandoff';

const plans = [
  {id: 'plan-a', module_id: 'maths', student_id: 'a', goal: 'Explain equivalent fractions'},
  {id: 'plan-b', module_id: 'maths', student_id: 'b', goal: 'Reason about proportion'},
];
const tasks = [
  {id: 'task-a', plan_id: 'plan-a', position: 1, skill: 'Fractions', baseline: 'not_assessed', diagnostic_evidence: 'Actual tutor observation', instruction: 'Explain your method with an example'},
  {id: 'task-b', plan_id: 'plan-b', position: 1, skill: 'Proportion', baseline: 'needs_support', diagnostic_evidence: 'Actual tutor observation', instruction: 'Explain your method with an example'},
];
const roster = ['a', 'b', 'c'].map(student_id => ({student_id, student_name: `Learner ${student_id}`, module_id: 'maths', module_title: 'Mathematics'}));
const request = (changes: Partial<LearningHandoffRequest> = {}): LearningHandoffRequest => ({moduleId: 'maths', planId: '', taskId: '', studentId: '', ...changes});
const resolve = (changes: Partial<LearningHandoffRequest>, teacher = true) => resolveLearningHandoff(request(changes), plans, tasks, roster, teacher);

describe('verified learning handoffs', () => {
  it('opens the exact plan and task even when a different plan is first', () => {
    expect(resolve({planId: 'plan-b', taskId: 'task-b'})).toEqual({planId: 'plan-b', taskId: 'task-b', prepareLearner: ''});
  });

  it('never substitutes a plan or task when an explicit reference is missing or conflicting', () => {
    for (const change of [
      {planId: 'foreign'}, {planId: 'plan-b', taskId: 'task-a'}, {planId: 'plan-b', studentId: 'a'},
      {planId: 'plan-b', moduleId: 'other'}, {taskId: 'task-b'}, {planId: 'plan-b', invalid: true},
    ]) expect(() => resolve(change)).toThrow();
  });

  it('prepares an enrolled learner with no plan without creating a record', () => {
    expect(resolve({studentId: 'c'})).toEqual({planId: '', taskId: '', prepareLearner: '["c","maths"]'});
    expect(() => resolve({studentId: 'foreign'})).toThrow();
    expect(() => resolve({studentId: 'c'}, false)).toThrow();
  });

  it('reopens a plan created since the original link rather than replacing its goal', () => {
    expect(resolve({studentId: 'b'})).toEqual({planId: 'plan-b', taskId: '', prepareLearner: ''});
    expect(plans[1].goal).toBe('Reason about proportion');
  });

  it('keeps ordinary module navigation independent of explicit learner links', () => {
    expect(resolve({})).toBeNull();
  });
});
