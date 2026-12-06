import {db} from '@/lib/db';
import {readDeliveryRows,readDeliveryBatches} from '@/lib/learning/moduleDeliveryInventory';
import {verifyLearningModules,scopedTeachingRoster,type LearningActor,type LearningModule} from '@/lib/learning/cohortLearning';
import {canPrepareSharedObjective,readReviewedObjectives} from '@/lib/learning/reviewedObjectiveQueries';
import {verifyEvidencePlans,verifyEvidenceTasks,verifyEvidenceAttempts,objectiveEvidenceIndex,type EvidencePlan,type EvidenceTask,type EvidenceAttempt} from '@/lib/learning/objectivePracticeEvidence';

/** Read just the metadata needed for the selected module's evidence desk.
 * Do not fetch learner answers, tutor feedback, diagnostic notes or plan goals. */
export async function readObjectivePracticeEvidence(user:LearningActor,module:string,current:()=>boolean){
 if(!current()||!canPrepareSharedObjective(user,module))throw Error('Assigned lecturer access required');
 const m=await readDeliveryRows<LearningModule>(()=>db.from('modules').select('id,title,tenant_id,lecturer_id').eq('tenant_id',user.tenantId).eq('lecturer_id',user.id).eq('id',module),current);
 const modules=verifyLearningModules(m,user,true,module);
 if(modules.length!==1)throw Error('Assigned teaching module could not be verified');
 const objectives=await readReviewedObjectives(user,module,current);
 if(!current())throw Error('Superseded curriculum read');
 const rosterReply=await db.rpc('get_unipathway_tuition_roster');
 if(!current()||rosterReply.error||!Array.isArray(rosterReply.data))throw Error('Teaching roster could not be verified');
 const roster=scopedTeachingRoster(rosterReply.data,modules,user.id);
 const plans=verifyEvidencePlans(await readDeliveryRows<EvidencePlan>(()=>db.from('unipathway_learning_plans').select('id,module_id,student_id').eq('module_id',module),current),roster,module);
 const tasks=verifyEvidenceTasks(await readDeliveryBatches<EvidenceTask>(plans.map(p=>p.id),ids=>db.from('unipathway_learning_tasks').select('id,plan_id,position,instruction').in('plan_id',ids),current),plans);
 const attempts=verifyEvidenceAttempts(await readDeliveryBatches<EvidenceAttempt>(tasks.map(t=>t.id),ids=>db.from('unipathway_learning_attempts').select('id,task_id,submitted_at,reviewed_at,outcome,help_requested').in('task_id',ids),current),tasks);
 if(!current())throw Error('Superseded practice evidence');
 const index=objectiveEvidenceIndex(objectives,{roster,plans,tasks,attempts},module,Date.now());
 return {module:modules[0],objectives,rosterCount:roster.length,index};
}
