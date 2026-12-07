import {parseIntroLead} from './introductoryTriage';
import type {StaffTask} from './staffTasks';

export type StaffTaskDraft=Pick<StaffTask,'title'|'detail'>;
type ApplicationReference={id:string;tenant_id:string|null;stage:string;source:string|null;notes:string|null};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Draft only: use the existing authorised staff task editor. Never copy applicant PII or notes. */
export function admissionsTaskDraft(application:ApplicationReference,tenant:string):StaffTaskDraft|null{
 if(!tenant||application.tenant_id!==tenant||!uuid.test(application.id)||!['lead','contacted','qualified'].includes(application.stage))return null;
 if(application.source==='agent_referral')return {title:'Review agent referral and arrange follow-up',detail:'Application reference: '+application.id+'. Confirm recorded adult or guardian contact permission and prior communication. Review course interest, arrange a suitable interview if agreed, and request identity or academic documents through authorised channels. Record the outcome in the admissions record. Do not copy personal details or documents here. This task does not book an appointment.'};
 const request=parseIntroLead(application);
 const title=request?.kind==='trial'?'Review introductory lesson request':request?.kind==='visit'?'Review Jhelum centre visit request':'Review admissions follow-up';
 const action=request?'Confirm the original request, availability and any agreed contact arrangements in the authorised admissions record.':'Check the original enquiry, prior contact and next agreed action in the authorised admissions record.';
 return {title,detail:'Application reference: '+application.id+'. '+action+' Record an outcome after review. Do not copy personal details or documents here. This task does not book an appointment.'};
}
