import type {UserRole} from '@/types/platform';
import {canUseActiveRole} from '@/lib/roleMembership';
import {learningLabels,type LearningPlan,type LearningTask,type LearningAttempt} from '@/lib/tuitionLearning';
import {parseZonedAcademicTimestamp} from '@/lib/academicTime';

export type TeachingRosterRow={module_id:string;module_title:string;student_id:string;student_name:string};
export type LearningModule={id:string;title:string;tenant_id:string;lecturer_id:string|null};
export type LearningActor={id:string;tenantId?:string;role:UserRole;roles:readonly UserRole[]};
const text=(value:unknown):value is string=>typeof value==='string'&&value.trim().length>0;
export function learningWorkspaceAllowed(user:LearningActor|null|undefined,teacher:boolean,loading=false){
 return !loading&&!!user?.id&&!!user.tenantId&&canUseActiveRole(user,teacher?['lecturer']:['student']);
}
export const learnerModuleKey=(student:string,module:string)=>JSON.stringify([student,module]);
function records<T>(raw:unknown,key:(row:T)=>string):T[]{
 if(!Array.isArray(raw)||raw.length>10000)throw Error('Learning record limit or shape could not be verified');
 const seen=new Set<string>();
 return raw.map(row=>{
  if(!row||typeof row!=='object')throw Error('Invalid learning record');
  const id=key(row as T);
  if(!text(id)||seen.has(id))throw Error('Duplicate or invalid learning record');
  seen.add(id);return row as T;
 });
}
export function verifyLearningModules(raw:unknown,actor:LearningActor,teacher:boolean,filter:string){
 const rows=records<LearningModule>(raw,row=>row.id);
 if(rows.some(row=>!text(row.title)||row.tenant_id!==actor.tenantId||(teacher&&row.lecturer_id!==actor.id)||(filter&&row.id!==filter)))throw Error('Unverified learning modules');
 return rows;
}
/** The roster RPC can return wider management entitlements for multi-role accounts.
 * Keep only the explicitly assigned teaching modules for this active lecturer.
 * Deduplicate identical enrolment pairs; conflicting names are not accepted. */
export function scopedTeachingRoster(raw:unknown,modules:readonly LearningModule[],actorId:string){
 if(!Array.isArray(raw)||raw.length>10000)throw Error('Unverified teaching roster');
 const byModule=new Map(modules.map(row=>[row.id,row]));
 const byPair=new Map<string,TeachingRosterRow>();
 for(const value of raw){
  if(!value||typeof value!=='object'||!text(value.module_id)||!text(value.student_id)||!text(value.student_name))throw Error('Unverified learner reference');
  const module=byModule.get(value.module_id);
  if(!module||value.student_id===actorId)continue;
  const key=learnerModuleKey(value.student_id,value.module_id);
  const row={module_id:module.id,module_title:module.title,student_id:value.student_id,student_name:value.student_name};
  if(byPair.has(key)&&byPair.get(key)!.student_name!==row.student_name)throw Error('Conflicting learner reference');
  byPair.set(key,row);
 }
 return [...byPair.values()].sort((a,b)=>a.module_title.localeCompare(b.module_title)||a.student_name.localeCompare(b.student_name)||a.student_id.localeCompare(b.student_id));
}
export function verifyIndividualPlans(raw:unknown,modules:readonly LearningModule[],roster:readonly TeachingRosterRow[],actor:LearningActor,teacher:boolean){
 const moduleIds=new Set(modules.map(row=>row.id));
 const permittedPairs=new Set(roster.map(row=>learnerModuleKey(row.student_id,row.module_id)));
 const plans=records<LearningPlan>(raw,row=>row.id),pairs=new Set<string>();
 // Management memberships may expose historical or unassigned records through RLS.
 // Do not expose those records within this active teaching/student workspace.
 return plans.filter(plan=>{
  if(!text(plan.module_id)||!text(plan.student_id)||!text(plan.goal)||plan.goal.length>2000)throw Error('Unverified learning plan');
  const pair=learnerModuleKey(plan.student_id,plan.module_id);
  if(!moduleIds.has(plan.module_id)||(teacher?!permittedPairs.has(pair):plan.student_id!==actor.id))return false;
  if(pairs.has(pair))throw Error('Conflicting individual plans');
  pairs.add(pair);return true;
 });
}
export function verifyLearningTasks(raw:unknown,plans:readonly LearningPlan[]){
 const ids=new Set(plans.map(row=>row.id)),positions=new Set<string>();
 const tasks=records<LearningTask>(raw,row=>row.id);
 for(const task of tasks){
  const key=JSON.stringify([task.plan_id,task.position]);
  if(!ids.has(task.plan_id)||!Number.isSafeInteger(task.position)||task.position<1||positions.has(key)||!text(task.skill)||!Object.prototype.hasOwnProperty.call(learningLabels,task.baseline)||!text(task.diagnostic_evidence)||!text(task.instruction))throw Error('Unverified learning activity');
  positions.add(key);
 }
 return tasks;
}
export function verifyLearningAttempts(raw:unknown,tasks:readonly LearningTask[]){
 const ids=new Set(tasks.map(row=>row.id)),pending=new Set<string>();
 const attempts=records<LearningAttempt>(raw,row=>row.id);
 for(const a of attempts){
  if(!ids.has(a.task_id)||typeof a.response!=='string'||typeof a.help_requested!=='boolean'||parseZonedAcademicTimestamp(a.submitted_at)===null)throw Error('Unverified practice attempt');
  if(a.outcome===null){
   if(pending.has(a.task_id)||a.feedback!==null||a.reviewed_at!==null)throw Error('Unverified pending practice');
   pending.add(a.task_id);
  }else if(!['needs_support','with_hints','independent'].includes(a.outcome)||!text(a.feedback)||parseZonedAcademicTimestamp(a.reviewed_at)===null)throw Error('Unverified tutor review');
 }
 return attempts;
}
export type LearningSummary={activities:number;independent:number;withHints:number;needsSupport:number;unattempted:number;awaitingReview:number;helpRequests:number;next:LearningTask|null};
export function individualLearningSummaries(plans:readonly LearningPlan[],tasks:readonly LearningTask[],attempts:readonly LearningAttempt[]){
 const byTask=new Map<string,LearningAttempt>();
 for(const a of attempts){
  const previous=byTask.get(a.task_id);
  const time=Date.parse(a.submitted_at),old=previous?Date.parse(previous.submitted_at):-Infinity;
  if(!previous||time>old||(time===old&&a.id>previous.id))byTask.set(a.task_id,a);
 }
 const result=new Map<string,LearningSummary>();
 const taskMap=new Map<string,LearningTask[]>();
 for(const task of tasks){const group=taskMap.get(task.plan_id)||[];group.push(task);taskMap.set(task.plan_id,group);}
 for(const plan of plans){
  const list=(taskMap.get(plan.id)||[]).sort((a,b)=>a.position-b.position||a.id.localeCompare(b.id));
  const summary:LearningSummary={activities:list.length,independent:0,withHints:0,needsSupport:0,unattempted:0,awaitingReview:0,helpRequests:0,next:null};
  let retry:LearningTask|null=null,first:LearningTask|null=null;
  for(const t of list){
   const latest=byTask.get(t.id);
   if(!latest){summary.unattempted++;first??=t;}
   else if(latest.outcome===null){summary.awaitingReview++;if(latest.help_requested)summary.helpRequests++;}
   else if(latest.outcome==='independent')summary.independent++;
   else if(latest.outcome==='with_hints'){summary.withHints++;retry??=t;}
   else if(latest.outcome==='needs_support'){summary.needsSupport++;retry??=t;}
  }
  summary.next=retry||first;
  result.set(plan.id,summary);
 }
 return result;
}
export function cohortLearningRows(roster:readonly TeachingRosterRow[],plans:readonly LearningPlan[],summaries:ReadonlyMap<string,LearningSummary>){
 const byPair=new Map(plans.map(plan=>[learnerModuleKey(plan.student_id,plan.module_id),plan]));
 return roster.map(row=>{const plan=byPair.get(learnerModuleKey(row.student_id,row.module_id));return {...row,plan:plan||null,summary:plan?summaries.get(plan.id)||null:null};});
}
