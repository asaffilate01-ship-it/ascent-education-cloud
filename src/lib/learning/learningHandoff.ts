import {learnerModuleKey, type TeachingRosterRow} from '@/lib/learning/cohortLearning';
import type {LearningPlan, LearningTask} from '@/lib/tuitionLearning';

export type LearningHandoffRequest = {
  moduleId: string;
  planId: string;
  taskId: string;
  studentId: string;
  invalid?: boolean;
};

export type LearningHandoff = {planId: string; taskId: string; prepareLearner: string};

/** Resolve navigation against the already verified workspace. An explicit
 * missing or conflicting record never falls back to another learner's plan. */
export function resolveLearningHandoff(
  request: LearningHandoffRequest,
  plans: readonly LearningPlan[],
  tasks: readonly LearningTask[],
  roster: readonly TeachingRosterRow[],
  teacher: boolean,
): LearningHandoff | null {
  if (request.invalid) throw Error('The requested learning reference is ambiguous.');
  if (!request.planId && !request.taskId && !request.studentId) return null;
  if (!request.moduleId || (request.taskId && !request.planId)) {
    throw Error('The requested practice needs its module and individual plan.');
  }

  if (request.planId) {
    const matching = plans.filter(plan => plan.id === request.planId && plan.module_id === request.moduleId);
    if (matching.length !== 1 || (request.studentId && matching[0].student_id !== request.studentId)) {
      throw Error('The requested individual plan is unavailable in this workspace.');
    }
    if (request.taskId && tasks.filter(task => task.id === request.taskId && task.plan_id === request.planId).length !== 1) {
      throw Error('The requested practice activity is unavailable in this individual plan.');
    }
    return {planId: request.planId, taskId: request.taskId, prepareLearner: ''};
  }

  const learners = roster.filter(row => row.module_id === request.moduleId && row.student_id === request.studentId);
  if (!teacher || learners.length !== 1) {
    throw Error('The requested learner is unavailable in the current teaching roster.');
  }
  const existing = plans.filter(plan => plan.module_id === request.moduleId && plan.student_id === request.studentId);
  if (existing.length > 1) throw Error('The requested learner has conflicting individual plans.');
  return existing.length
    ? {planId: existing[0].id, taskId: '', prepareLearner: ''}
    : {planId: '', taskId: '', prepareLearner: learnerModuleKey(request.studentId, request.moduleId)};
}
