import type {LearningPlan,LearningTask,LearningAttempt} from '@/lib/tuitionLearning';
import {parseZonedAcademicTimestamp} from '@/lib/academicTime';

export const retentionIntervalDays=7;
export type RevisionKind='help_requested'|'awaiting_review'|'verify_evidence'|'reinforcement'|'guided_practice'|'retention_due'|'new_practice'|'retention_upcoming';
export type RevisionPriority={plan:LearningPlan;task:LearningTask;kind:RevisionKind;latest:LearningAttempt|null;revisitAt:number|null};
const priority:Record<RevisionKind,number>={help_requested:0,awaiting_review:1,verify_evidence:2,reinforcement:3,guided_practice:4,retention_due:5,new_practice:6,retention_upcoming:7};
export const revisionLabels:Record<RevisionKind,string>={
 help_requested:'Tutor help requested',awaiting_review:'Awaiting tutor review',verify_evidence:'Review evidence needs checking',
 reinforcement:'Reinforcement practice',guided_practice:'Guided practice',retention_due:'Suggested retention check now',
 new_practice:'New assigned practice',retention_upcoming:'Upcoming suggested retention check',
};
export function revisionCategory(kind:RevisionKind){
 return kind==='help_requested'||kind==='awaiting_review'||kind==='verify_evidence'?'tutor':
  kind==='retention_due'||kind==='retention_upcoming'?'revision':'practice';
}
/** A simple local planning interval, not an exam deadline, mastery score or
 * scientifically optimised schedule. Only a tutor-reviewed independent
 * attempt can start a retention suggestion. Pending work always takes priority.
 * Call this with the already verified, role-scoped learning snapshot. */
export function buildRevisionPriorities(plans:readonly LearningPlan[],tasks:readonly LearningTask[],attempts:readonly LearningAttempt[],now:number):RevisionPriority[]{
 const byPlan=new Map(plans.map(p=>[p.id,p]));
 const knownTasks=new Set(tasks.filter(t=>byPlan.has(t.plan_id)).map(t=>t.id));
 const history=new Map<string,LearningAttempt[]>();
 for(const attempt of attempts){
  if(!knownTasks.has(attempt.task_id))continue;
  const list=history.get(attempt.task_id)||[];list.push(attempt);history.set(attempt.task_id,list);
 }
 const result:RevisionPriority[]=[];
 for(const task of tasks){
  const plan=byPlan.get(task.plan_id);if(!plan)continue;
  const list=history.get(task.id)||[];
  const pending=list.filter(a=>a.outcome===null);
  const timestamp=(a:LearningAttempt)=>parseZonedAcademicTimestamp(a.submitted_at);
  const sorted=[...list].sort((a,b)=>(timestamp(b)??-Infinity)-(timestamp(a)??-Infinity)||b.id.localeCompare(a.id));
  const latest=sorted[0]||null;
  const row:RevisionPriority={plan,task,kind:'new_practice',latest,revisitAt:null};
  // Even an older pending record must block another attempt.
  if(pending.length===1){row.latest=pending[0];row.kind=pending[0].help_requested?'help_requested':'awaiting_review';}
  else if(pending.length>1||!Number.isFinite(now)||list.some(a=>{
   const submitted=timestamp(a),reviewed=parseZonedAcademicTimestamp(a.reviewed_at);
   return submitted===null||submitted>now||(a.outcome!==null&&(reviewed===null||reviewed<submitted||reviewed>now||!['needs_support','with_hints','independent'].includes(a.outcome)));
  })){row.kind='verify_evidence';}
  else if(latest?.outcome==='needs_support')row.kind='reinforcement';
  else if(latest?.outcome==='with_hints')row.kind='guided_practice';
  else if(latest?.outcome==='independent'){
   row.revisitAt=parseZonedAcademicTimestamp(latest.reviewed_at)!+retentionIntervalDays*86400000;
   row.kind=row.revisitAt<=now?'retention_due':'retention_upcoming';
  }
  result.push(row);
 }
 return result.sort((a,b)=>priority[a.kind]-priority[b.kind]||
  (a.revisitAt??0)-(b.revisitAt??0)||a.plan.module_id.localeCompare(b.plan.module_id)||a.task.position-b.task.position||a.task.id.localeCompare(b.task.id));
}
export function revisionPriorityTotals(rows:readonly RevisionPriority[]){
 return rows.reduce((totals,row)=>{
  totals.total++;
  const category=revisionCategory(row.kind);totals[category]++;
  if(row.kind==='retention_due')totals.revisitNow++;
  if(row.kind==='help_requested')totals.help++;
  return totals;
 },{total:0,tutor:0,practice:0,revision:0,revisitNow:0,help:0});
}
