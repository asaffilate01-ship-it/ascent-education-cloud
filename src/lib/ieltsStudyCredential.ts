import {parseZonedAcademicTimestamp} from '@/lib/academicTime';
export type CredentialRole='student'|'centre_director';
export type CredentialState='pending'|'issued'|'rejected'|'withdrawn'|'revoked';
export type Credential={id:string;tenant_id:string;student_id:string;student_name:string|null;minutes:number;state:CredentialState;revision:number;requested_at:string;issued_at:string|null;expires_at:string|null;share_active:boolean;source_current:boolean};
export type CredentialWorkspace={tenant_id:string;actor_id:string;role:CredentialRole;enabled:boolean;verified_minutes:number|null;credentials:Credential[]};
export const credentialRole=(r:string):r is CredentialRole=>r==='student'||r==='centre_director';
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(v);
const minutes=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=1&&v<=144000;
const states:CredentialState[]=['pending','issued','rejected','withdrawn','revoked'];
export const normaliseStudyCode=(v:string)=>{const s=v.trim().toLowerCase();return /^[a-f\d]{64}$/.test(s)?s:null;};
export function readCredentialWorkspace(v:unknown,t:string,a:string,r:CredentialRole):CredentialWorkspace{
 const w=v as CredentialWorkspace;
 if(!w||w.tenant_id!==t||w.actor_id!==a||w.role!==r||typeof w.enabled!=='boolean'||!Array.isArray(w.credentials)||w.credentials.length>200||(!w.enabled&&(w.credentials.length||w.verified_minutes!==null))||(w.enabled&&r==='student'&&w.verified_minutes!==0&&!minutes(w.verified_minutes))||(r==='centre_director'&&w.verified_minutes!==null))throw Error('Unverified credential workspace');
 const seen=new Set<string>();
 for(const c of w.credentials){
  const requested=parseZonedAcademicTimestamp(c?.requested_at),issued=parseZonedAcademicTimestamp(c?.issued_at),expiry=parseZonedAcademicTimestamp(c?.expires_at);
  if(!c||!uuid(c.id)||seen.has(c.id)||c.tenant_id!==t||!uuid(c.student_id)||!minutes(c.minutes)||!states.includes(c.state)||!Number.isSafeInteger(c.revision)||c.revision<1||requested===null||typeof c.share_active!=='boolean'||typeof c.source_current!=='boolean'||(r==='student'?(c.student_id!==a||c.student_name!==null):typeof c.student_name!=='string'))throw Error('Unverified credential record');
  if(['issued','revoked'].includes(c.state)?(issued===null||expiry===null||issued<requested||expiry<=issued):(c.issued_at!==null||c.expires_at!==null||c.share_active))throw Error('Unverified credential dates');
  seen.add(c.id);
 }
 return w;
}
export function credentialReceipt(v:unknown,t:string,u:string,id:string,rev:number,state:CredentialState,expectedMinutes:number){
 const q=v as Record<string,unknown>|null;
 return !!q&&q.tenant_id===t&&q.student_id===u&&q.id===id&&q.revision===rev&&q.state===state&&q.minutes===expectedMinutes;
}
export function shareReceipt(v:unknown,t:string,u:string,id:string,rev:number,enabled:boolean):string|null{
 const q=v as Record<string,unknown>|null;
 if(!q||q.tenant_id!==t||q.student_id!==u||q.id!==id||q.revision!==rev||q.share_active!==enabled||(enabled?(typeof q.code!=='string'||normaliseStudyCode(q.code)!==q.code):q.code!==null))throw Error('Unverified sharing receipt');
 return q.code as string|null;
}
export type VerificationState='valid'|'not_found'|'expired'|'revoked'|'review_required';
export type StudyVerification={kind:'unipathway_study_time';status:VerificationState;verified_minutes:number|null;checked_on:string};
export function readStudyVerification(v:unknown):StudyVerification{
 const q=v as StudyVerification;
 if(!q||Object.keys(q).sort().join(',')!=='checked_on,kind,status,verified_minutes'||q.kind!=='unipathway_study_time'||!['valid','not_found','expired','revoked','review_required'].includes(q.status)||typeof q.checked_on!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(q.checked_on)||!Number.isFinite(Date.parse(q.checked_on+'T00:00:00Z'))||(q.status==='valid'?!minutes(q.verified_minutes):q.verified_minutes!==null))throw Error('Unverified public result');
 return q;
}
export const studyHours=(n:number)=>Math.floor(n/60)+' h '+n%60+' min';
