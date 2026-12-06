import {parseZonedAcademicTimestamp} from '@/lib/academicTime';
export type StudyRole='student'|'lecturer'|'centre_director'|'programme_leader';
export type StudyKind='class'|'tutorial';
export type StudyStatus='pending'|'approved'|'rejected'|'revoked';
export type StudyClass={id:string;tenant_id:string;title:string;starts_at:string;classified:boolean;revision:number};
export type StudyCandidate={tenant_id:string;source_kind:StudyKind;source_id:string;student_id:string;student_name:string;title:string;starts_at:string;ends_at:string;max_minutes:number;source_hash:string;record_id:string|null;revision:number;record_status:StudyStatus|null};
export type StudyRecord={id:string;tenant_id:string;student_id:string;student_name:string|null;source_kind:StudyKind;source_id:string;title:string;starts_at:string;ends_at:string;minutes:number;status:StudyStatus;revision:number;source_current:boolean;evidence_note:string|null;review_note:string|null;can_review:boolean};
export type StudyWorkspace={tenant_id:string;actor_id:string;role:StudyRole;enabled:boolean;classes:StudyClass[];candidates:StudyCandidate[];records:StudyRecord[];verified_minutes:number|null};
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v);
export const studyRole=(r:string):r is StudyRole=>['student','lecturer','centre_director','programme_leader'].includes(r);
export const studyManager=(r:StudyRole)=>r==='centre_director'||r==='programme_leader';
const statuses:StudyStatus[]=['pending','approved','rejected','revoked'];
const key=(v:{source_kind:StudyKind;source_id:string;student_id:string})=>v.source_kind+':'+v.source_id+':'+v.student_id;
export const studySourceKey=key;
function validSource(v:StudyCandidate|StudyRecord,tenant:string){
 const a=parseZonedAcademicTimestamp(v?.starts_at),b=parseZonedAcademicTimestamp(v?.ends_at);
 return !!v&&v.tenant_id===tenant&&uuid(v.student_id)&&uuid(v.source_id)&&['class','tutorial'].includes(v.source_kind)&&typeof v.title==='string'&&a!==null&&b!==null&&b>a;
}
export function readStudyWorkspace(value:unknown,tenant:string,actor:string,role:StudyRole):StudyWorkspace{
 const w=value as StudyWorkspace;
 if(!w||w.tenant_id!==tenant||w.actor_id!==actor||w.role!==role||typeof w.enabled!=='boolean'||![w.classes,w.candidates,w.records].every(x=>Array.isArray(x)&&x.length<=200)||(!w.enabled&&(w.classes.length||w.candidates.length||w.records.length||w.verified_minutes!==null))||(!studyManager(role)&&w.classes.length)||(role==='student'&&w.candidates.length))throw Error('Unverified study workspace');
 const classIds=new Set<string>(),candidateKeys=new Set<string>(),recordKeys=new Set<string>(),recordIds=new Set<string>();
 for(const c of w.classes){
  if(!c||!uuid(c.id)||classIds.has(c.id)||c.tenant_id!==tenant||typeof c.title!=='string'||parseZonedAcademicTimestamp(c.starts_at)===null||typeof c.classified!=='boolean'||!Number.isSafeInteger(c.revision)||c.revision<0||(c.classified&&c.revision<1))throw Error('Unverified classification');classIds.add(c.id);
 }
 for(const c of w.candidates){
  if(!validSource(c,tenant)||candidateKeys.has(key(c))||typeof c.student_name!=='string'||!Number.isInteger(c.max_minutes)||c.max_minutes<1||c.max_minutes>(c.source_kind==='tutorial'?25:720)||c.max_minutes*60000>Date.parse(c.ends_at)-Date.parse(c.starts_at)||!/^[a-f0-9]{64}$/.test(c.source_hash)||!Number.isSafeInteger(c.revision)||c.revision<0||(c.record_id===null?(c.revision!==0||c.record_status!==null):(!uuid(c.record_id)||c.revision<1||!statuses.includes(c.record_status!))))throw Error('Unverified evidence candidate');candidateKeys.add(key(c));
 }
 for(const r of w.records){
  if(!validSource(r,tenant)||!uuid(r.id)||recordIds.has(r.id)||recordKeys.has(key(r))||!Number.isInteger(r.minutes)||r.minutes<1||r.minutes>(r.source_kind==='tutorial'?25:720)||r.minutes*60000>Date.parse(r.ends_at)-Date.parse(r.starts_at)||!statuses.includes(r.status)||!Number.isSafeInteger(r.revision)||r.revision<1||typeof r.source_current!=='boolean'||typeof r.can_review!=='boolean'||(r.evidence_note!==null&&typeof r.evidence_note!=='string')||(r.review_note!==null&&typeof r.review_note!=='string')||(!studyManager(role)&&r.can_review))throw Error('Unverified study record');
  if(role==='student'&&(r.student_id!==actor||r.student_name!==null||r.evidence_note!==null||r.review_note!==null||r.can_review)||role!=='student'&&typeof r.student_name!=='string')throw Error('Unexpected learner scope');recordIds.add(r.id);recordKeys.add(key(r));
 }
 const sum=w.records.filter(r=>r.status==='approved'&&r.source_current).reduce((n,r)=>n+r.minutes,0);
 if(w.verified_minutes!==(w.enabled&&role==='student'?sum:null))throw Error('Unverified study total');
 return w;
}
export function studyReceipt(value:unknown,tenant:string,entry:string,source:Pick<StudyCandidate,'source_kind'|'source_id'|'student_id'>,revision:number,status:StudyStatus,minutes:number){
 const r=value as Record<string,unknown>|null;
 return !!r&&r.id===entry&&r.tenant_id===tenant&&r.source_kind===source.source_kind&&r.source_id===source.source_id&&r.student_id===source.student_id&&r.revision===revision&&r.status===status&&r.minutes===minutes;
}
export function studyStatement(w:StudyWorkspace,generatedAt:string):string{
 const verified=readStudyWorkspace(w,w.tenant_id,w.actor_id,'student');
 if(!verified.enabled||parseZonedAcademicTimestamp(generatedAt)===null||!verified.verified_minutes)throw Error('Verified minutes unavailable');
 const rows=verified.records.filter(r=>r.status==='approved'&&r.source_current);
 return ['UNIPATHWAY | Private IELTS verified study-time statement','Generated: '+generatedAt,'Verified staff-attested minutes: '+verified.verified_minutes,'Hours and minutes: '+Math.floor(verified.verified_minutes/60)+' h '+verified.verified_minutes%60+' min','Only independently approved records with current supporting evidence are counted. This statement is an unsigned personal export, not an IELTS result, certificate of course completion or externally authenticated credential. Evidence corrections may change later totals.','',...rows.map(r=>r.starts_at+' | '+r.source_kind+' | '+r.title.replace(/[\r\n]+/g,' ')+' | '+r.minutes+' min')].join('\n');
}
