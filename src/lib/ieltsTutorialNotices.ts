import {parseZonedAcademicTimestamp} from '@/lib/academicTime';
export type NoticeRole='student'|'lecturer';
export type NoticeKind='booked'|'cancelled'|'reminder'|'availability';
export type NoticeEmailState='not_requested'|'queued'|'processing'|'accepted'|'suppressed'|'needs_review';
export type TutorialNotice={id:string;tenant_id:string;kind:NoticeKind;source_id:string;created_at:string;read_at:string|null;email_state:NoticeEmailState};
export type NoticeWorkspace={tenant_id:string;actor_id:string;role:NoticeRole;enabled:boolean;eligible:boolean;email_enabled:boolean;verified_email:boolean;email_opt_in:boolean;revision:number;events:TutorialNotice[]};
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(v);
export const noticeRole=(v:string):v is NoticeRole=>v==='student'||v==='lecturer';
export const noticeLabels:Record<NoticeKind,string>={booked:'Tutorial reservation recorded',cancelled:'Tutorial cancellation recorded',reminder:'Upcoming tutorial reminder',availability:'Matching tutorial availability recorded'};
export const emailLabels:Record<NoticeEmailState,string>={not_requested:'No email requested',queued:'Email queued',processing:'Email processing',accepted:'Email accepted by provider; receipt not confirmed',suppressed:'Email suppressed',needs_review:'Email delivery needs review'};
export function readNoticeWorkspace(value:unknown,tenant:string,actor:string,role:NoticeRole):NoticeWorkspace{
 const w=value as NoticeWorkspace;
 if(!w||w.tenant_id!==tenant||w.actor_id!==actor||w.role!==role||![w.enabled,w.eligible,w.email_enabled,w.verified_email,w.email_opt_in].every(x=>typeof x==='boolean')||!Number.isSafeInteger(w.revision)||w.revision<0||!Array.isArray(w.events)||w.events.length>101||(!w.enabled&&w.eligible)||(!w.eligible&&(w.events.length||w.email_enabled||w.verified_email||w.email_opt_in||w.revision!==0))||w.email_opt_in&&(!w.verified_email||w.revision===0))throw Error('Unverified notice scope');
 const ids=new Set<string>();
 for(const e of w.events){
  if(!e||!uuid(e.id)||ids.has(e.id)||e.tenant_id!==tenant||!uuid(e.source_id)||!Object.hasOwn(noticeLabels,e.kind)||!Object.hasOwn(emailLabels,e.email_state)||parseZonedAcademicTimestamp(e.created_at)===null||(e.read_at!==null&&parseZonedAcademicTimestamp(e.read_at)===null))throw Error('Unverified tutorial notice');
  ids.add(e.id);
 }
 return w;
}
export function preferenceReceipt(v:unknown,t:string,a:string,r:NoticeRole,revision:number,on:boolean):boolean{
 const x=v as Record<string,unknown>|null;
 return !!x&&x.tenant_id===t&&x.actor_id===a&&x.role===r&&x.revision===revision&&x.email_opt_in===on;
}
