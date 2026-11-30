import {db} from '@/lib/db';
import {labReceiptId} from '@/lib/practicalLabScope';
import {learningLabels,type LearningPlan} from '@/lib/tuitionLearning';
import {learningWorkspaceAllowed,learnerModuleKey,scopedTeachingRoster,verifyIndividualPlans,verifyLearningModules,type LearningActor,type LearningModule,type TeachingRosterRow} from '@/lib/learning/cohortLearning';
import {readDeliveryBatches,readDeliveryRows} from '@/lib/learning/moduleDeliveryInventory';
import {isCompleteStructuredDiagnostic} from '@/lib/learning/structuredDiagnostic';
import {confirmReviewedObjective} from '@/lib/learning/reviewedObjectiveQueries';
import {individualPracticeDraft,practiceApproaches,reviewedPracticeInstruction,verifiedTeachingObjectives,type PracticeApproach,type TeachingObjective} from '@/lib/learning/sharedTeachingObjectives';

export type CohortPracticeInput={
 actor:LearningActor;
 modules:readonly LearningModule[];
 roster:readonly TeachingRosterRow[];
 plans:readonly LearningPlan[];
 moduleId:string;
 objective:TeachingObjective;
 activities:Record<PracticeApproach,string>;
 learners:readonly {planId:string;approach:PracticeApproach;baseline:string;diagnostic:string}[];
};
export type CohortPracticeAssignment=Readonly<{
 requestId:string;planId:string;studentId:string;studentName:string;approach:PracticeApproach;
 skill:string;baseline:string;diagnostic:string;instruction:string;
}>;
export type CohortPracticeBatch=Readonly<{
 actorId:string;tenantId:string;moduleId:string;moduleTitle:string;
 objective:TeachingObjective;
 assignments:readonly CohortPracticeAssignment[];
}>;
export type CohortPracticeProgress=Readonly<{
 requestId:string;status:'pending'|'confirmed'|'uncertain';message?:string;
 /** Emitted before the RPC. A failed read alone does not mean a write was sent. */
 writeAttempted?:boolean;
}>;

export const maxCohortPracticeLearners=50;
const validId=(value:unknown):value is string=>typeof value==='string'&&!!value.trim()&&value.length<=128;
const owns=(value:object,key:string)=>Object.prototype.hasOwnProperty.call(value,key);
const safeText=(value:unknown,min:number,max:number):value is string=>typeof value==='string'&&value.trim().length>=min&&value.trim().length<=max;
const authoredMarker='\n\nTutor-assigned activity:\n';
const scopeMessage='Your teaching assignment, enrolled learners or selected plans could not be verified. Refresh and review the class before continuing.';
const sourceMessage='The reviewed curriculum objective changed or could not be verified. Refresh and review it before assigning further practice.';
const readMessage='The saved activity could not be checked. No further activities were sent. Retry this same reviewed batch to check its records.';
const mismatchMessage='An existing activity does not match this reviewed request. No further activities were sent. Ask your centre to check the activity reference.';
const saveMessage='This activity could not be confirmed. No further activities were sent. Retry this same reviewed batch to check its original request.';
class CohortPracticeIssue extends Error {}

function freeze<T>(value:T):T{
 if(value&&typeof value==='object'){
  for(const child of Object.values(value))freeze(child);
  Object.freeze(value);
 }
 return value;
}
function copyObjective(entry:TeachingObjective):TeachingObjective{
 const s=entry.syllabus,o=entry.objective;
 return {
  syllabus:{id:s.id,tenant_id:s.tenant_id,module_id:s.module_id,awarding_body:s.awarding_body,examination:s.examination,subject:s.subject,specification_version:s.specification_version,course_delivery_status:s.course_delivery_status,curriculum_reviewed_by:s.curriculum_reviewed_by,curriculum_reviewed_at:s.curriculum_reviewed_at},
  objective:{id:o.id,tenant_id:o.tenant_id,syllabus_id:o.syllabus_id,objective_code:o.objective_code,objective_text:o.objective_text,topic:o.topic,display_order:o.display_order,requires_supervised_practical:o.requires_supervised_practical},
 };
}

/** Prepare an immutable human-review payload. This function performs no reads or writes. */
export function prepareCohortPracticeBatch(input:CohortPracticeInput,makeId:()=>string=()=>crypto.randomUUID()):CohortPracticeBatch{
 if(!input||!learningWorkspaceAllowed(input.actor,true)||!validId(input.moduleId))throw new CohortPracticeIssue('An active lecturer account and assigned module are required.');
 if(!Array.isArray(input.learners)||!input.learners.length||input.learners.length>maxCohortPracticeLearners)throw new CohortPracticeIssue(`Select between 1 and ${maxCohortPracticeLearners} existing individual plans.`);
 let modules:LearningModule[],roster:TeachingRosterRow[],plans:LearningPlan[],entry:TeachingObjective;
 try{
  modules=verifyLearningModules(input.modules,input.actor,true,'');
  roster=scopedTeachingRoster(input.roster,modules,input.actor.id);
  plans=verifyIndividualPlans(input.plans,modules,roster,input.actor,true);
  entry=verifiedTeachingObjectives([input.objective?.syllabus],[input.objective?.objective],input.actor.tenantId!,input.moduleId)[0];
 }catch{throw new CohortPracticeIssue('The assigned class, individual plans or reviewed curriculum objective could not be verified.');}
 const module=modules.find(row=>row.id===input.moduleId);
 if(!module||!entry)throw new CohortPracticeIssue('Choose a reviewed objective for your assigned teaching module.');
 const byPlan=new Map(plans.map(plan=>[plan.id,plan]));
 const byLearner=new Map(roster.map(row=>[learnerModuleKey(row.student_id,row.module_id),row]));
 const seenPlans=new Set<string>(),seenStudents=new Set<string>(),seenRequests=new Set<string>();
 const assignments=input.learners.map(selection=>{
  const plan=byPlan.get(selection?.planId),learner=plan&&byLearner.get(learnerModuleKey(plan.student_id,plan.module_id));
  if(!plan||!learner||plan.module_id!==module.id||seenPlans.has(plan.id)||seenStudents.has(plan.student_id))throw new CohortPracticeIssue('Each selected learner must have one verified existing plan in this module.');
  seenPlans.add(plan.id);seenStudents.add(plan.student_id);
  if(!owns(practiceApproaches,selection.approach)||!owns(learningLabels,selection.baseline))throw new CohortPracticeIssue('Choose a practice approach and observed starting point for every selected learner.');
  if(!safeText(selection.diagnostic,15,4000)||!isCompleteStructuredDiagnostic(selection.diagnostic))throw new CohortPracticeIssue('Record diagnostic evidence: the task presented and the learner response for every selected learner; keep the complete diagnostic within 4,000 characters.');
  const activity=input.activities?.[selection.approach];
  if(!safeText(activity,15,6000))throw new CohortPracticeIssue('Write a concrete activity of at least 15 characters for every selected practice approach.');
  let instruction:string;
  try{instruction=reviewedPracticeInstruction(entry,selection.approach,activity);}catch{throw new CohortPracticeIssue('Each activity and its curriculum reference must fit within 6,000 characters.');}
  const skill=individualPracticeDraft(entry,selection.approach).skill;
  if(!safeText(skill,3,160))throw new CohortPracticeIssue('The reviewed objective needs a usable skill label.');
  const generated=makeId();
  if(!labReceiptId(generated)||seenRequests.has(generated.toLowerCase()))throw new CohortPracticeIssue('Unique activity references could not be prepared. Please review the class again.');
  const requestId=generated.toLowerCase();seenRequests.add(requestId);
  return {requestId,planId:plan.id,studentId:plan.student_id,studentName:learner.student_name,approach:selection.approach,skill,baseline:selection.baseline,diagnostic:selection.diagnostic.trim(),instruction};
 });
 return freeze({actorId:input.actor.id,tenantId:input.actor.tenantId!,moduleId:module.id,moduleTitle:module.title,objective:copyObjective(entry),assignments});
}

function validateBatch(batch:CohortPracticeBatch){
 if(!batch||!validId(batch.actorId)||!validId(batch.tenantId)||!validId(batch.moduleId)||!safeText(batch.moduleTitle,1,1000)||!Array.isArray(batch.assignments)||!batch.assignments.length||batch.assignments.length>maxCohortPracticeLearners)throw new CohortPracticeIssue('The reviewed class could not be verified. Prepare and review it again.');
 try{verifiedTeachingObjectives([batch.objective?.syllabus],[batch.objective?.objective],batch.tenantId,batch.moduleId);}catch{throw new CohortPracticeIssue(sourceMessage);}
 const requests=new Set<string>(),plans=new Set<string>(),students=new Set<string>();
 for(const row of batch.assignments){
  if(!row||!labReceiptId(row.requestId)||requests.has(row.requestId)||!validId(row.planId)||plans.has(row.planId)||!validId(row.studentId)||students.has(row.studentId)||!safeText(row.studentName,1,1000)||!owns(practiceApproaches,row.approach)||!owns(learningLabels,row.baseline)||!safeText(row.diagnostic,15,4000)||!isCompleteStructuredDiagnostic(row.diagnostic)||row.diagnostic!==row.diagnostic.trim()||!safeText(row.instruction,15,6000))throw new CohortPracticeIssue('The reviewed learner activities could not be verified. Prepare and review them again.');
  const marker=row.instruction.indexOf(authoredMarker);
  if(marker<0||row.skill!==individualPracticeDraft(batch.objective,row.approach).skill||reviewedPracticeInstruction(batch.objective,row.approach,row.instruction.slice(marker+authoredMarker.length))!==row.instruction)throw new CohortPracticeIssue('An activity no longer matches its reviewed curriculum reference. Prepare and review it again.');
  requests.add(row.requestId);plans.add(row.planId);students.add(row.studentId);
 }
}
function requireCurrent(batch:CohortPracticeBatch,actor:LearningActor,current:()=>boolean){
 if(!current()||!learningWorkspaceAllowed(actor,true)||actor.id!==batch.actorId||actor.tenantId!==batch.tenantId)throw new CohortPracticeIssue('The active lecturer account or class workspace changed. No further activities were sent.');
}

/**
 * A saved activity belongs to the original plan, even after a display-name
 * change or enrolment withdrawal. Reconcile only this batch's exact IDs while
 * the original lecturer still has the same assigned module and plan identities.
 * Current enrolment and reviewed labels remain mandatory for every new write.
 */
async function verifyReceiptContext(batch:CohortPracticeBatch,actor:LearningActor,current:()=>boolean){
 const scoped=()=>current()&&learningWorkspaceAllowed(actor,true)&&actor.id===batch.actorId&&actor.tenantId===batch.tenantId;
 requireCurrent(batch,actor,current);
 try{
  const modules=verifyLearningModules(await readDeliveryRows<LearningModule>(()=>db.from('modules').select('id,title,tenant_id,lecturer_id').eq('id',batch.moduleId).eq('tenant_id',batch.tenantId).eq('lecturer_id',batch.actorId),scoped),actor,true,batch.moduleId);
  if(modules.length!==1)throw new CohortPracticeIssue(scopeMessage);
  requireCurrent(batch,actor,current);
  const expected=new Map(batch.assignments.map(row=>[row.planId,row.studentId]));
  const plans=await readDeliveryBatches<Pick<LearningPlan,'id'|'module_id'|'student_id'>>([...expected.keys()],ids=>db.from('unipathway_learning_plans').select('id,module_id,student_id').eq('module_id',batch.moduleId).in('id',ids),scoped);
  requireCurrent(batch,actor,current);
  if(plans.length!==expected.size)throw new CohortPracticeIssue(scopeMessage);
  const seen=new Set<string>();
  for(const plan of plans){
   if(!plan||!expected.has(plan.id)||seen.has(plan.id)||plan.module_id!==batch.moduleId||plan.student_id!==expected.get(plan.id))throw new CohortPracticeIssue(scopeMessage);
   seen.add(plan.id);
  }
 }catch(cause){if(cause instanceof CohortPracticeIssue)throw cause;throw new CohortPracticeIssue(scopeMessage);}
}

/** Recheck the full active roster, reviewed labels and exact plans before writing. */
async function verifyLiveClass(batch:CohortPracticeBatch,actor:LearningActor,current:()=>boolean){
 const scoped=()=>current()&&learningWorkspaceAllowed(actor,true)&&actor.id===batch.actorId&&actor.tenantId===batch.tenantId;
 requireCurrent(batch,actor,current);
 try{
  const modules=verifyLearningModules(await readDeliveryRows<LearningModule>(()=>db.from('modules').select('id,title,tenant_id,lecturer_id').eq('id',batch.moduleId).eq('tenant_id',batch.tenantId).eq('lecturer_id',batch.actorId),scoped),actor,true,batch.moduleId);
  if(modules.length!==1||modules[0].title!==batch.moduleTitle)throw new CohortPracticeIssue(scopeMessage);
  requireCurrent(batch,actor,current);
  const response=await db.rpc('get_unipathway_tuition_roster');
  requireCurrent(batch,actor,current);
  if(response?.error||!Array.isArray(response?.data))throw new CohortPracticeIssue(scopeMessage);
  const roster=scopedTeachingRoster(response.data,modules,actor.id);
  const raw=await readDeliveryBatches<LearningPlan>(batch.assignments.map(row=>row.planId),ids=>db.from('unipathway_learning_plans').select('id,module_id,student_id,goal').eq('module_id',batch.moduleId).in('id',ids),scoped);
  requireCurrent(batch,actor,current);
  const plans=verifyIndividualPlans(raw,modules,roster,actor,true);
  const byPlan=new Map(plans.map(plan=>[plan.id,plan])),byStudent=new Map(roster.map(row=>[row.student_id,row]));
  if(plans.length!==batch.assignments.length||batch.assignments.some(row=>{
   const plan=byPlan.get(row.planId),learner=byStudent.get(row.studentId);
   return !plan||plan.module_id!==batch.moduleId||plan.student_id!==row.studentId||!learner||learner.student_name!==row.studentName;
  }))throw new CohortPracticeIssue(scopeMessage);
 }catch(cause){if(cause instanceof CohortPracticeIssue)throw cause;throw new CohortPracticeIssue(scopeMessage);}
}

async function readReceipt(batch:CohortPracticeBatch,row:CohortPracticeAssignment,actor:LearningActor,current:()=>boolean){
 requireCurrent(batch,actor,current);
 let result:{data:unknown;error:unknown};
 try{result=await db.from('unipathway_learning_tasks').select('id,plan_id,created_by,skill,baseline,diagnostic_evidence,instruction').eq('id',row.requestId).limit(2);}catch{throw new CohortPracticeIssue(readMessage);}
 requireCurrent(batch,actor,current);
 if(result?.error||!Array.isArray(result?.data)||result.data.length>1)throw new CohortPracticeIssue(readMessage);
 if(!result.data.length)return false;
 const record=result.data[0];
 if(!record||record.id!==row.requestId||record.plan_id!==row.planId||record.created_by!==batch.actorId||record.skill!==row.skill||record.baseline!==row.baseline||record.diagnostic_evidence!==row.diagnostic||record.instruction!==row.instruction)throw new CohortPracticeIssue(mismatchMessage);
 return true;
}

const previousProgress=new WeakMap<CohortPracticeBatch,CohortPracticeProgress[]>();
const activeRuns=new WeakMap<CohortPracticeBatch,Promise<CohortPracticeProgress[]>>();
const snapshot=(rows:readonly CohortPracticeProgress[])=>freeze(rows.map(row=>({...row})));

/**
 * Every invocation checks all original UUIDs before sending another task. A
 * matching stored row is the receipt even when the RPC response was lost.
 * Assignment is sequential and intentionally not atomic: confirmed learners
 * stay confirmed, the first uncertainty stops further writes, and the caller
 * retains this exact batch for recovery. Server RLS remains authoritative.
 */
export function runCohortPracticeBatch(batch:CohortPracticeBatch,actor:LearningActor,current:()=>boolean,onProgress:(rows:CohortPracticeProgress[])=>void=()=>{}):Promise<CohortPracticeProgress[]>{
 const existing=activeRuns.get(batch);if(existing)return existing;
 const run=executeBatch(batch,actor,current,onProgress);
 activeRuns.set(batch,run);
 void run.finally(()=>{if(activeRuns.get(batch)===run)activeRuns.delete(batch);}).catch(()=>{});
 return run;
}
async function executeBatch(batch:CohortPracticeBatch,actor:LearningActor,current:()=>boolean,onProgress:(rows:CohortPracticeProgress[])=>void){
 validateBatch(batch);
 const previous=previousProgress.get(batch);
 let progress:CohortPracticeProgress[]=batch.assignments.map(row=>previous?.find(p=>p.requestId===row.requestId)||{requestId:row.requestId,status:'pending',writeAttempted:false});
 let index=0;
 const publish=()=>{
  const rows=snapshot(progress);previousProgress.set(batch,rows);
  if(current())onProgress(rows);
 };
 const update=(at:number,status:CohortPracticeProgress['status'],message?:string,writeAttempted=progress[at].writeAttempted)=>{
  progress=progress.map((row,i)=>i===at?{requestId:row.requestId,status,writeAttempted,...(message?{message}:{})}:row);publish();
 };
 try{
  requireCurrent(batch,actor,current);
  publish();
  await verifyReceiptContext(batch,actor,current);
  // Finish recovery checks for the entire reviewed batch before new writes.
  for(index=0;index<batch.assignments.length;index++){
   const found=await readReceipt(batch,batch.assignments[index],actor,current);
   if(!found&&progress[index].status==='confirmed')throw new CohortPracticeIssue('A previously confirmed activity could no longer be verified. No further activities were sent. Ask your centre to check the activity reference.');
   update(index,found?'confirmed':'pending');
  }
  for(index=0;index<batch.assignments.length;index++){
   if(progress[index].status==='confirmed')continue;
   const row=batch.assignments[index];
   await verifyLiveClass(batch,actor,current);
   try{await confirmReviewedObjective(actor,batch.moduleId,batch.objective,()=>current()&&learningWorkspaceAllowed(actor,true)&&actor.id===batch.actorId&&actor.tenantId===batch.tenantId);}catch{throw new CohortPracticeIssue(sourceMessage);}
   requireCurrent(batch,actor,current);
   // Another completed request can become visible during preflight. Recheck
   // the immutable UUID immediately before deciding to send a new RPC.
   if(await readReceipt(batch,row,actor,current)){update(index,'confirmed');continue;}
   requireCurrent(batch,actor,current);
   update(index,'pending','Sending the reviewed activity…',true);
   requireCurrent(batch,actor,current);
   try{
    await db.rpc('add_unipathway_learning_task',{p_plan:row.planId,p_id:row.requestId,p_skill:row.skill,p_baseline:row.baseline,p_diagnostic:row.diagnostic,p_instruction:row.instruction});
   }catch{
    // A rejected request can still have committed. Read its exact identity.
   }
   requireCurrent(batch,actor,current);
   if(!await readReceipt(batch,row,actor,current))throw new CohortPracticeIssue(saveMessage);
   update(index,'confirmed');
  }
 }catch(cause){
  const at=Math.min(index,progress.length-1);
  const message=cause instanceof CohortPracticeIssue?cause.message:'The class activities could not be verified. No further activities were sent. Retry the same reviewed batch.';
  update(at,'uncertain',message);
 }
 return snapshot(progress);
}
