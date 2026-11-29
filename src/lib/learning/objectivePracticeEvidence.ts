import {parseZonedAcademicTimestamp} from '@/lib/academicTime';
import {learnerModuleKey,type TeachingRosterRow} from '@/lib/learning/cohortLearning';
import {objectiveSource,reviewedPracticeInstruction,practiceApproaches,type PracticeApproach,type TeachingObjective} from '@/lib/learning/sharedTeachingObjectives';

export type EvidencePlan={id:string;module_id:string;student_id:string};
export type EvidenceTask={id:string;plan_id:string;position:number;instruction:string};
export type EvidenceAttempt={id:string;task_id:string;submitted_at:string;reviewed_at:string|null;outcome:string|null;help_requested:boolean};
export type ObjectiveEvidenceKind='help_requested'|'awaiting_review'|'check_evidence'|'needs_support'|'with_hints'|'not_attempted'|'practical_check'|'independent_practice'|'no_matching_practice'|'no_plan';
export const objectiveEvidenceLabels:Record<ObjectiveEvidenceKind,string>={
 help_requested:'Tutor help requested',awaiting_review:'Awaiting tutor review',check_evidence:'Check recorded evidence',
 needs_support:'Reinforcement needed',with_hints:'Demonstrated with hints',not_attempted:'Practice not attempted',
 practical_check:'Independent practice recorded; supervised check required',independent_practice:'All matching practice independently demonstrated',
 no_matching_practice:'No matching current practice',no_plan:'No individual plan',
};
const rank:Record<ObjectiveEvidenceKind,number>={help_requested:0,awaiting_review:1,check_evidence:2,needs_support:3,with_hints:4,not_attempted:5,practical_check:6,independent_practice:7,no_matching_practice:8,no_plan:9};
export type ObjectiveEvidenceRow={learner:TeachingRosterRow;planId:string|null;taskId:string|null;kind:ObjectiveEvidenceKind;matching:number;independent:number;unmatchedReferences:number};
type Snapshot={roster:readonly TeachingRosterRow[];plans:readonly EvidencePlan[];tasks:readonly EvidenceTask[];attempts:readonly EvidenceAttempt[]};
const id=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=128;
function unique<T extends {id:string}>(rows:readonly T[]){
 if(!Array.isArray(rows)||rows.length>10000)throw Error('Incomplete practice evidence');
 const ids=new Set<string>();
 for(const row of rows){if(!row||!id(row.id)||ids.has(row.id))throw Error('Duplicate or invalid practice evidence');ids.add(row.id);}
 return ids;
}
export function verifyEvidencePlans(raw:EvidencePlan[],roster:readonly TeachingRosterRow[],module:string){
 unique(raw);
 const learners=new Set(roster.filter(row=>row.module_id===module).map(row=>row.student_id)),seen=new Set<string>();
 const permitted:EvidencePlan[]=[];
 for(const p of raw){
  if(p.module_id!==module||!id(p.student_id))throw Error('Invalid evidence plan scope');
  // Server management permissions may expose older plans; only active roster rows count.
  if(!learners.has(p.student_id))continue;
  if(seen.has(p.student_id))throw Error('Conflicting learner plans');
  seen.add(p.student_id);permitted.push({...p});
 }
 return permitted;
}
export function verifyEvidenceTasks(raw:EvidenceTask[],plans:readonly EvidencePlan[]){
 unique(raw);const ids=new Set(plans.map(p=>p.id)),positions=new Set<string>();
 for(const t of raw){
  const key=JSON.stringify([t.plan_id,t.position]);
  if(!ids.has(t.plan_id)||!Number.isSafeInteger(t.position)||t.position<1||positions.has(key)||typeof t.instruction!=='string'||!t.instruction.trim()||t.instruction.length>6000)throw Error('Invalid scoped practice task');
  positions.add(key);
 }
 return raw.map(t=>({...t}));
}
export function verifyEvidenceAttempts(raw:EvidenceAttempt[],tasks:readonly EvidenceTask[]){
 unique(raw);const ids=new Set(tasks.map(t=>t.id));
 for(const a of raw){
  if(!ids.has(a.task_id)||typeof a.help_requested!=='boolean'||(a.outcome!==null&&!['needs_support','with_hints','independent'].includes(a.outcome)))throw Error('Invalid practice attempt scope or outcome');
  // Chronology and unresolved imports are classified as needing attention,
  // not silently discarded or treated as independent achievement.
 }
 return raw.map(a=>({...a}));
}
/** Exact canonical reference matching, not a foreign-key relation or
 * verification that the original activity actually measures the objective.
 * Never infer a link from a title, partial ID, or free-text mention. */
export function matchCurrentObjective(task:EvidenceTask,bySource:ReadonlyMap<string,TeachingObjective>):TeachingObjective|undefined{
 const marker='\n\nPractice approach: ';
 const start=task.instruction.indexOf(marker);
 if(start<0)return undefined;
 const entry=bySource.get(task.instruction.slice(0,start));
 if(!entry)return undefined;
 const rest=task.instruction.slice(start+marker.length);
 const end=rest.indexOf('\n\n');if(end<0)return undefined;
 const approach=(Object.entries(practiceApproaches) as [PracticeApproach,{label:string}][]).find(([,value])=>value.label===rest.slice(0,end))?.[0];
 const authoredMarker='\n\nTutor-assigned activity:\n',authoredAt=rest.indexOf(authoredMarker);
 if(!approach||authoredAt<0)return undefined;
 try{return reviewedPracticeInstruction(entry,approach,rest.slice(authoredAt+authoredMarker.length))===task.instruction?entry:undefined;}catch{return undefined;}
}
function taskKind(attempts:readonly EvidenceAttempt[],now:number):ObjectiveEvidenceKind{
 const pending=attempts.filter(a=>a.outcome===null);
 if(pending.some(a=>a.help_requested))return 'help_requested';
 if(pending.length)return 'awaiting_review';
 if(!attempts.length)return 'not_attempted';
 if(!Number.isFinite(now)||attempts.some(a=>{
  const submitted=parseZonedAcademicTimestamp(a.submitted_at),reviewed=parseZonedAcademicTimestamp(a.reviewed_at);
  return submitted===null||reviewed===null||reviewed<submitted||reviewed>now;
 }))return 'check_evidence';
 const latest=[...attempts].sort((a,b)=>Date.parse(b.submitted_at)-Date.parse(a.submitted_at)||b.id.localeCompare(a.id))[0];
 return latest.outcome==='needs_support'?'needs_support':latest.outcome==='with_hints'?'with_hints':'independent_practice';
}
export function objectiveEvidenceIndex(entries:readonly TeachingObjective[],snapshot:Snapshot,module:string,now:number){
 const source=new Map<string,TeachingObjective>(),ids=new Set<string>();
 for(const entry of entries){if(entry.syllabus.module_id!==module||ids.has(entry.objective.id)||source.has(objectiveSource(entry)))throw Error('Unverified curriculum reference');source.set(objectiveSource(entry),entry);ids.add(entry.objective.id);}
 const roster=snapshot.roster.filter(row=>row.module_id===module);
 const plans=verifyEvidencePlans([...snapshot.plans],roster,module);
 const tasks=verifyEvidenceTasks([...snapshot.tasks],plans),attempts=verifyEvidenceAttempts([...snapshot.attempts],tasks);
 const byPair=new Map(plans.map(p=>[learnerModuleKey(p.student_id,module),p]));
 const byTask=new Map<string,EvidenceAttempt[]>();
 for(const a of attempts){const group=byTask.get(a.task_id)||[];group.push(a);byTask.set(a.task_id,group);}
 const byPlan=new Map<string,Map<string,{kind:ObjectiveEvidenceKind;taskId:string;position:number}[]>>(),unmatched=new Map<string,number>();
 for(const task of tasks){
  const entry=matchCurrentObjective(task,source);
  if(!entry){if(task.instruction.startsWith('Shared curriculum reference: '))unmatched.set(task.plan_id,(unmatched.get(task.plan_id)||0)+1);continue;}
  const objectives=byPlan.get(task.plan_id)||new Map<string,{kind:ObjectiveEvidenceKind;taskId:string;position:number}[]>();
  const list=objectives.get(entry.objective.id)||[];
  list.push({kind:taskKind(byTask.get(task.id)||[],now),taskId:task.id,position:task.position});
  objectives.set(entry.objective.id,list);byPlan.set(task.plan_id,objectives);
 }
 return {rowsFor:(objectiveId:string):ObjectiveEvidenceRow[]=>{
  const entry=entries.find(e=>e.objective.id===objectiveId);if(!entry)return [];
  return roster.map(learner=>{
   const plan=byPair.get(learnerModuleKey(learner.student_id,module));
   const list=plan?byPlan.get(plan.id)?.get(objectiveId)||[]:[];
   let kind:ObjectiveEvidenceKind=!plan?'no_plan':!list.length?'no_matching_practice':list.reduce((worst,item)=>rank[item.kind]<rank[worst]?item.kind:worst,'independent_practice' as ObjectiveEvidenceKind);
   if(kind==='independent_practice'&&entry.objective.requires_supervised_practical)kind='practical_check';
   const next=[...list].sort((a,b)=>rank[a.kind]-rank[b.kind]||a.position-b.position||a.taskId.localeCompare(b.taskId))[0];
   return {learner,planId:plan?.id||null,taskId:next?.taskId||null,kind,matching:list.length,independent:list.filter(item=>item.kind==='independent_practice').length,unmatchedReferences:plan?unmatched.get(plan.id)||0:0};
  }).sort((a,b)=>rank[a.kind]-rank[b.kind]||a.learner.student_name.localeCompare(b.learner.student_name)||a.learner.student_id.localeCompare(b.learner.student_id));
 },unmatchedReferences:[...unmatched.values()].reduce((sum,n)=>sum+n,0)};
}
