import {parseZonedAcademicTimestamp} from '@/lib/academicTime';
import {tutorialTopics,type TutorialTopic,type TutorialMode} from '@/lib/ieltsTutorials';
export type WaitRole='student'|'centre_director'|'programme_leader';
export type WaitRequest={id:string;tenant_id:string;student_id:string;student_name:string|null;topic:TutorialTopic;mode:TutorialMode;status:'waiting'|'withdrawn'|'fulfilled';revision:number;requested_at:string;expires_at:string;fulfilled_slot:string|null;matching_count:number};
export type WaitWorkspace={tenant_id:string;actor_id:string;role:WaitRole;enabled:boolean;eligible:boolean;requests:WaitRequest[]};
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v);
export function waitRole(v:string):v is WaitRole{return ['student','centre_director','programme_leader'].includes(v);}
export function readWaitWorkspace(value:unknown,tenant:string,actor:string,role:WaitRole):WaitWorkspace{
 const w=value as WaitWorkspace;
 if(!w||w.tenant_id!==tenant||w.actor_id!==actor||w.role!==role||typeof w.enabled!=='boolean'||typeof w.eligible!=='boolean'||!Array.isArray(w.requests)||w.requests.length>200||(!w.enabled&&w.eligible)||((!w.enabled||!w.eligible)&&w.requests.length))throw Error('Unverified waiting list');
 const ids=new Set<string>(),keys=new Set<string>();
 for(const q of w.requests){
  const requested=parseZonedAcademicTimestamp(q?.requested_at),expires=parseZonedAcademicTimestamp(q?.expires_at);
  if(!q||!uuid(q.id)||ids.has(q.id)||q.tenant_id!==tenant||!uuid(q.student_id)||!tutorialTopics.includes(q.topic)||!['online','in_class'].includes(q.mode)||!['waiting','withdrawn','fulfilled'].includes(q.status)||!Number.isSafeInteger(q.revision)||q.revision<1||requested===null||expires===null||expires<=requested||!Number.isSafeInteger(q.matching_count)||q.matching_count<0||(q.status!=='waiting'&&q.matching_count!==0)||(q.status==='fulfilled'?!uuid(q.fulfilled_slot):q.fulfilled_slot!==null)||(role==='student'?(q.student_id!==actor||q.student_name!==null):(typeof q.student_name!=='string'||q.status!=='waiting')))throw Error('Unexpected waiting-list scope');
  const key=q.student_id+':'+q.topic+':'+q.mode;if(keys.has(key))throw Error('Duplicate request');ids.add(q.id);keys.add(key);
 }
 return w;
}
export function waitingStatus(row:WaitRequest,now=Date.now()):string{
 return row.status==='waiting'&&Date.parse(row.expires_at)<=now?'expired':row.status;
}
export function waitReceipt(value:unknown,tenant:string,student:string,id:string,revision:number,topic:TutorialTopic,mode:TutorialMode,status:'waiting'|'withdrawn'){
 const r=value as Record<string,unknown>|null;
 return !!r&&r.id===id&&r.tenant_id===tenant&&r.student_id===student&&r.revision===revision&&r.topic===topic&&r.mode===mode&&r.status===status;
}
