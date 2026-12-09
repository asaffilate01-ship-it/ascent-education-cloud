/** Metadata only: never request storage, meeting, provider or student references. */
type Row=Record<string,unknown>;
const exact=(v:unknown,keys:string[]):v is Row=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(v,k));
const id=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
const bounded=(v:unknown,max:number):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
const stamp=(v:unknown):v is string=>typeof v==='string'&&v.length<=64&&Number.isFinite(Date.parse(v))&&/(Z|[+-]\d\d:\d\d)$/.test(v);
const publication=['draft','approved','published','withdrawn'];
const types=['recording','transcript','whiteboard','slides','attendance','qna','poll','ai_summary','revision_quiz'];
const jobStatuses=['queued','processing','complete','failed'];
export const MEDIA_SESSION_COLUMNS='id,tenant_id,title,organiser_user_id,starts_at,status';
export const MEDIA_ARTIFACT_COLUMNS='id,tenant_id,session_id,artifact_type,publication_status,available_at,created_at';
export const MEDIA_JOB_COLUMNS='session_id,status,requested_at,finished_at,result_count';
export type MediaScope={tenant:string;actor:string;role:'centre_director'|'lecturer'};
export type MediaSession={id:string;tenant_id:string;title:string;organiser_user_id:string|null;starts_at:string;status:string};
export type MediaArtifact={id:string;tenant_id:string;session_id:string;artifact_type:string;publication_status:string;available_at:string|null;created_at:string};
export type MediaJob={session_id:string;status:string;requested_at:string;finished_at:string|null;result_count:number|null};
export function verifyMediaSessions(raw:unknown,scope:MediaScope):MediaSession[]{
 if(!Array.isArray(raw)||raw.length>51)throw Error('Invalid session receipt');
 const seen=new Set<string>();
 for(const s of raw){
  if(!exact(s,MEDIA_SESSION_COLUMNS.split(','))||!id(s.id)||seen.has(s.id)||s.tenant_id!==scope.tenant||!bounded(s.title,500)||(s.organiser_user_id!==null&&!id(s.organiser_user_id))||(scope.role==='lecturer'&&s.organiser_user_id!==scope.actor)||!stamp(s.starts_at)||!bounded(s.status,80))throw Error('Invalid session scope');
  seen.add(s.id);
 }
 return raw as MediaSession[];
}
export function verifyMediaRegister(rawArtifacts:unknown,rawJobs:unknown,sessions:readonly MediaSession[],scope:MediaScope){
 if(!Array.isArray(rawArtifacts)||rawArtifacts.length>101||!Array.isArray(rawJobs)||rawJobs.length>51)throw Error('Invalid media receipt');
 const sessionIds=new Set(sessions.map(s=>s.id)),artifactIds=new Set<string>(),jobIds=new Set<string>();
 for(const a of rawArtifacts){
  if(!exact(a,MEDIA_ARTIFACT_COLUMNS.split(','))||!id(a.id)||artifactIds.has(a.id)||a.tenant_id!==scope.tenant||!id(a.session_id)||!sessionIds.has(a.session_id)||!types.includes(String(a.artifact_type))||!publication.includes(String(a.publication_status))||(a.available_at!==null&&!stamp(a.available_at))||!stamp(a.created_at))throw Error('Invalid artifact receipt');
  artifactIds.add(a.id);
 }
 for(const j of rawJobs){
  if(!exact(j,MEDIA_JOB_COLUMNS.split(','))||!id(j.session_id)||jobIds.has(j.session_id)||!sessionIds.has(j.session_id)||!jobStatuses.includes(String(j.status))||!stamp(j.requested_at)||(j.finished_at!==null&&!stamp(j.finished_at))||(j.result_count!==null&&(typeof j.result_count!=='number'||!Number.isSafeInteger(j.result_count)||j.result_count<0)))throw Error('Invalid recording job receipt');
  jobIds.add(j.session_id);
 }
 return {artifacts:rawArtifacts as MediaArtifact[],jobs:rawJobs as MediaJob[]};
}
