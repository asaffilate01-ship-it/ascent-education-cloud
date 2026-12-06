import {db} from '@/lib/db';
import {readDeliveryRows,readDeliveryBatches} from '@/lib/learning/moduleDeliveryInventory';
import {canUseActiveRole} from '@/lib/roleMembership';
import type {LearningActor} from '@/lib/learning/cohortLearning';
import {verifiedTeachingObjectives,objectiveFingerprint,type ReviewedSyllabus,type ReviewedObjective,type TeachingObjective} from '@/lib/learning/sharedTeachingObjectives';
const syllabusColumns='id,tenant_id,module_id,awarding_body,examination,subject,specification_version,course_delivery_status,curriculum_reviewed_by,curriculum_reviewed_at';
const objectiveColumns='id,tenant_id,syllabus_id,objective_code,objective_text,topic,display_order,requires_supervised_practical';
export function canPrepareSharedObjective(user:LearningActor|null|undefined,module:string){
 return !!user?.id&&!!user.tenantId&&!!module&&canUseActiveRole(user,['lecturer']);
}
async function verifyAssignedModule(user:LearningActor,module:string,current:()=>boolean){
 if(!canPrepareSharedObjective(user,module)||!current())throw Error('Assigned lecturer access required');
 const result=await db.from('modules').select('id,tenant_id,lecturer_id').eq('id',module).eq('tenant_id',user.tenantId).eq('lecturer_id',user.id).limit(2);
 if(!current()||result.error||!Array.isArray(result.data)||result.data.length!==1||result.data[0]?.id!==module||result.data[0]?.tenant_id!==user.tenantId||result.data[0]?.lecturer_id!==user.id)throw Error('Teaching assignment could not be verified');
}
export async function readReviewedObjectives(user:LearningActor,module:string,current:()=>boolean){
 await verifyAssignedModule(user,module,current);
 const tenant=user.tenantId!;
 const syllabuses=await readDeliveryRows<ReviewedSyllabus>(()=>db.from('unipathway_exam_syllabuses').select(syllabusColumns).eq('tenant_id',tenant).eq('module_id',module).eq('course_delivery_status','approved_for_tuition'),current);
 // Validate parent scope before querying any objectives.
 verifiedTeachingObjectives(syllabuses,[],tenant,module);
 const objectives=await readDeliveryBatches<ReviewedObjective>(syllabuses.map(s=>s.id),ids=>db.from('unipathway_syllabus_objectives').select(objectiveColumns).eq('tenant_id',tenant).in('syllabus_id',ids),current);
 return verifiedTeachingObjectives(syllabuses,objectives,tenant,module);
}
export async function confirmReviewedObjective(user:LearningActor,module:string,selected:TeachingObjective,current:()=>boolean){
 await verifyAssignedModule(user,module,current);
 const tenant=user.tenantId!;
 const s=await db.from('unipathway_exam_syllabuses').select(syllabusColumns).eq('id',selected.syllabus.id).eq('tenant_id',tenant).eq('module_id',module).eq('course_delivery_status','approved_for_tuition').limit(2);
 if(!current()||s.error||!Array.isArray(s.data)||s.data.length!==1||s.data[0]?.id!==selected.syllabus.id)throw Error('The selected syllabus is no longer verified');
 verifiedTeachingObjectives(s.data,[],tenant,module);
 const o=await db.from('unipathway_syllabus_objectives').select(objectiveColumns).eq('id',selected.objective.id).eq('tenant_id',tenant).eq('syllabus_id',selected.syllabus.id).limit(2);
 if(!current()||o.error||!Array.isArray(o.data)||o.data.length!==1||o.data[0]?.id!==selected.objective.id)throw Error('The selected objective is no longer verified');
 const rows=verifiedTeachingObjectives(s.data,o.data,tenant,module);
 if(rows.length!==1||objectiveFingerprint(rows[0])!==objectiveFingerprint(selected))throw Error('The curriculum objective changed; refresh and review before saving');
}
