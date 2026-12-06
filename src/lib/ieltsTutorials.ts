import {parseZonedAcademicTimestamp} from '@/lib/academicTime';
import {calendarInputToIso} from '@/lib/academicCalendar';
export const tutorialTopics=['diagnostic','listening','reading','writing','speaking','grammar','pronunciation'] as const;
export type TutorialTopic=typeof tutorialTopics[number];
export type TutorialMode='online'|'in_class';
export type TutorialRole='student'|'lecturer'|'programme_leader'|'centre_director';
export type TutorialStatus='open'|'booked'|'cancelled'|'completed';
export type TutorialSlot={id:string;tenant_id:string;tutor_id:string;tutor_name:string;student_id:string|null;student_name:string|null;starts_at:string;ends_at:string;mode:TutorialMode;topic:TutorialTopic;room:string|null;status:TutorialStatus;revision:number};
export type TutorialParticipant={id:string;name:string;kind:'student'|'lecturer';approved:boolean};
export type TutorialWorkspace={tenant_id:string;actor_id:string;role:TutorialRole;enabled:boolean;eligible:boolean;slots:TutorialSlot[];participants:TutorialParticipant[]};
export const tutorialManager=(role:TutorialRole)=>role==='centre_director'||role==='programme_leader';
export const tutorialRole=(r:string):r is TutorialRole=>['student','lecturer','programme_leader','centre_director'].includes(r);
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v);
export function readTutorialWorkspace(value:unknown,tenant:string,actor:string,role:TutorialRole):TutorialWorkspace{
 const w=value as TutorialWorkspace;
 if(!w||w.tenant_id!==tenant||w.actor_id!==actor||w.role!==role||typeof w.enabled!=='boolean'||typeof w.eligible!=='boolean'||!Array.isArray(w.slots)||w.slots.length>200||!Array.isArray(w.participants)||w.participants.length>500)throw Error('Unverified tutorial workspace');
 if((!w.enabled||!w.eligible)&&w.slots.length||!tutorialManager(role)&&w.participants.length||!w.enabled&&(w.eligible||w.participants.length))throw Error('Unexpected tutorial scope');
 const seen=new Set<string>();
 for(const s of w.slots){
  const start=parseZonedAcademicTimestamp(s?.starts_at),end=parseZonedAcademicTimestamp(s?.ends_at);
  if(!s||!uuid(s.id)||seen.has(s.id)||s.tenant_id!==tenant||!uuid(s.tutor_id)||typeof s.tutor_name!=='string'||(s.student_id!==null&&!uuid(s.student_id))||(s.student_name!==null&&typeof s.student_name!=='string')||start===null||end===null||end-start!==25*60000||!['online','in_class'].includes(s.mode)||!tutorialTopics.includes(s.topic)||!['open','booked','cancelled','completed'].includes(s.status)||!Number.isSafeInteger(s.revision)||s.revision<1||(s.mode==='online'?s.room!==null:typeof s.room!=='string'||!s.room.trim()))throw Error('Unverified tutorial slot');
  if((s.status==='open'&&s.student_id!==null)||(['booked','completed'].includes(s.status)&&s.student_id===null))throw Error('Unverified booking state');
  if(role==='student'&&(s.student_name!==null||s.student_id!==null&&s.student_id!==actor||s.status!=='open'&&s.student_id!==actor)||role==='lecturer'&&s.tutor_id!==actor)throw Error('Unexpected participant');
  seen.add(s.id);
 }
 const members=new Set<string>();for(const p of w.participants){if(!p||!uuid(p.id)||typeof p.name!=='string'||!['student','lecturer'].includes(p.kind)||typeof p.approved!=='boolean'||members.has(p.id+':'+p.kind))throw Error('Unverified participant');members.add(p.id+':'+p.kind);}
 return w;
}
export function tutorialStart(value:string,now=Date.now()):string|null{
 const start=calendarInputToIso(value,false);if(!start)return null;
 const time=Date.parse(start);return time>now&&time<=now+60*86400000?start:null;
}
export function slotReceipt(value:unknown,tenant:string,slot:string,revision:number,status:TutorialStatus):boolean{
 const r=value as Record<string,unknown>|null;
 return !!r&&r.id===slot&&r.tenant_id===tenant&&r.revision===revision&&r.status===status;
}
