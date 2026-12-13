import {db} from '@/lib/db';
import {canUseActiveRole} from '@/lib/roleMembership';
import type {LearningActor} from '@/lib/learning/cohortLearning';
import {januaryTarget} from './januaryTeachingPack';

type PackModule={id:string;tenant_id:string;programme_id:string;title:string;code:string;lecturer_id:string|null};
type PackProgramme={id:string;tenant_id:string;title:string;awarding_body:string;course_number:string|null};
const text=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
export function verifiedJanuaryModule(rawModule:unknown,rawProgramme:unknown,actor:LearningActor,moduleId:string,packId:string){
 const target=januaryTarget(packId);
 if(!target||!actor.id||!actor.tenantId||!moduleId||!canUseActiveRole(actor,['lecturer','programme_leader','centre_director','superadmin']))throw Error('Authorised teaching role and centre required');
 if(!Array.isArray(rawModule)||rawModule.length!==1||!Array.isArray(rawProgramme)||rawProgramme.length!==1)throw Error('The destination module or programme could not be verified');
 const m=rawModule[0] as PackModule,p=rawProgramme[0] as PackProgramme;
 if(!m||!p||m.id!==moduleId||m.tenant_id!==actor.tenantId||p.tenant_id!==actor.tenantId||!text(m.programme_id)||m.programme_id!==p.id||!text(m.title)||!text(p.title)||!text(p.awarding_body)||(actor.role==='lecturer'&&m.lecturer_id!==actor.id))throw Error('The destination module or programme is outside the authorised teaching scope');
 if(target.moduleCodes.length){
  if(!target.moduleCodes.includes(m.code)||p.awarding_body!=='INDEPENDENT_PREPARATION'||p.course_number!==m.code.slice(0,-4))throw Error('This IELTS starter requires its exact independent-preparation track and week module.');
 }else if((typeof m.code==='string'&&m.code.startsWith('UP-IELTS-'))||(typeof p.course_number==='string'&&p.course_number.startsWith('UP-IELTS-'))){
  throw Error('Choose a non-IELTS destination for this teaching starter.');
 }
 return {module:m,programme:p,target};
}
export async function confirmJanuaryModule(actor:LearningActor,moduleId:string,packId:string,current:()=>boolean){
 if(!current()||!actor.tenantId||!actor.id||!moduleId||!januaryTarget(packId)||!canUseActiveRole(actor,['lecturer','programme_leader','centre_director','superadmin']))throw Error('Authorised teaching role and centre required');
 let q=db.from('modules').select('id,tenant_id,programme_id,title,code,lecturer_id').eq('id',moduleId).eq('tenant_id',actor.tenantId);
 if(actor.role==='lecturer')q=q.eq('lecturer_id',actor.id);
 const m=await q.limit(2);
 if(!current()||m.error||!Array.isArray(m.data)||m.data.length!==1||m.data[0]?.id!==moduleId||m.data[0]?.tenant_id!==actor.tenantId||!text(m.data[0]?.programme_id)||(actor.role==='lecturer'&&m.data[0]?.lecturer_id!==actor.id))throw Error('The destination teaching assignment could not be verified');
 const p=await db.from('programmes').select('id,tenant_id,title,awarding_body,course_number').eq('id',m.data[0].programme_id).eq('tenant_id',actor.tenantId).limit(2);
 if(!current()||p.error)throw Error('The destination programme could not be verified');
 return verifiedJanuaryModule(m.data,p.data,actor,moduleId,packId);
}
