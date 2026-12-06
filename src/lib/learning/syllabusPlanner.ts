import type {UserRole} from '@/types/platform';
import {canUseActiveRole} from '@/lib/roleMembership';
import {parseZonedAcademicTimestamp} from '@/lib/academicTime';

type Actor={id:string;tenantId?:string;role:UserRole;roles:readonly UserRole[]};
export type SyllabusModule={id:string;title:string;programme_id:string;tenant_id:string};
export type SyllabusRow={id:string;tenant_id:string;module_id:string|null;family:string;awarding_body:string;examination:string;subject:string;qualification_level:string|null;specification_version:string;specification_source:string;grading_model:string;course_delivery_status:string;authorisation_status:string;official_exam_registration_enabled:boolean;created_by:string|null;curriculum_reviewed_by:string|null;curriculum_reviewed_at:string|null};
export type SyllabusObjective={id:string;tenant_id:string;syllabus_id:string;objective_code:string;objective_text:string;topic:string;display_order:number;requires_supervised_practical:boolean};
export type SyllabusMock={id:string;tenant_id:string;syllabus_id:string;title:string;status:string;starts_at:string|null;duration_minutes:number|null;created_by:string;approved_by:string|null;published_at:string|null};
export type SyllabusSnapshot={modules:SyllabusModule[];syllabuses:SyllabusRow[];objectives:SyllabusObjective[];mocks:SyllabusMock[]};
export const emptySyllabusSnapshot=():SyllabusSnapshot=>({modules:[],syllabuses:[],objectives:[],mocks:[]});
const valid=(v:unknown,min=1,max=128):v is string=>typeof v==='string'&&v.trim().length>=min&&v.length<=max;
export const syllabusDraftStatus=(status:string)=>['planned','readiness_review'].includes(status);
export function syllabusWorkspaceAllowed(user:Actor|null|undefined,loading=false){
 return !loading&&!!user?.id&&!!user.tenantId&&canUseActiveRole(user,['centre_director','programme_leader','superadmin']);
}
function unique<T extends {id:string;tenant_id:string}>(rows:T[],tenant:string){
 if(!Array.isArray(rows)||rows.length>10000)throw Error('Incomplete curriculum records');
 const ids=new Set<string>();
 for(const row of rows){
  if(!row||row.tenant_id!==tenant||!valid(row.id)||ids.has(row.id))throw Error('Curriculum records failed scope or identity verification');
  ids.add(row.id);
 }
 return ids;
}
export function verifySyllabusSnapshot(snapshot:SyllabusSnapshot,tenant:string):SyllabusSnapshot{
 const {modules,syllabuses,objectives,mocks}=snapshot;
 const moduleIds=unique(modules,tenant),syllabusIds=unique(syllabuses,tenant);
 unique(objectives,tenant);unique(mocks,tenant);
 if(modules.some(m=>!valid(m.title,1,500)||!valid(m.programme_id)))throw Error('Unverified teaching module');
 for(const s of syllabuses){
  if((s.module_id!==null&&!moduleIds.has(s.module_id))||!valid(s.awarding_body,2,160)||!valid(s.examination,2,160)||!valid(s.subject,2,160)||!valid(s.specification_version,2,120)||!valid(s.specification_source,5,1000)||!valid(s.family)||!valid(s.grading_model)||!['planned','readiness_review','approved_for_tuition','suspended','retired'].includes(s.course_delivery_status)||!['unverified','in_process','verified','expired'].includes(s.authorisation_status)||typeof s.official_exam_registration_enabled!=='boolean')throw Error('Unverified syllabus');
  if(s.course_delivery_status==='approved_for_tuition'&&(!s.module_id||!valid(s.curriculum_reviewed_by)||parseZonedAcademicTimestamp(s.curriculum_reviewed_at)===null))throw Error('Unverified local tuition review');
 }
 const codes=new Set<string>(),positions=new Set<string>();
 for(const o of objectives){
  const code=JSON.stringify([o.syllabus_id,o.objective_code]),position=JSON.stringify([o.syllabus_id,o.display_order]);
  if(!syllabusIds.has(o.syllabus_id)||!valid(o.objective_code,1,40)||!valid(o.objective_text,15,2000)||!valid(o.topic,2,120)||!Number.isSafeInteger(o.display_order)||o.display_order<1||o.display_order>200||typeof o.requires_supervised_practical!=='boolean'||codes.has(code)||positions.has(position))throw Error('Unverified syllabus objective');
  codes.add(code);positions.add(position);
 }
 for(const m of mocks){
  if(!syllabusIds.has(m.syllabus_id)||!valid(m.title,5,180)||!['draft','published','completed','cancelled'].includes(m.status)||!valid(m.created_by)||(m.starts_at!==null&&parseZonedAcademicTimestamp(m.starts_at)===null)||(m.duration_minutes!==null&&(!Number.isSafeInteger(m.duration_minutes)||m.duration_minutes<15||m.duration_minutes>360)))throw Error('Unverified internal mock');
  if(m.status==='published'&&(!valid(m.approved_by)||parseZonedAcademicTimestamp(m.published_at)===null))throw Error('Unverified mock review');
 }
 return {modules:[...modules].sort((a,b)=>a.title.localeCompare(b.title)||a.id.localeCompare(b.id)),syllabuses:[...syllabuses].sort((a,b)=>a.subject.localeCompare(b.subject)||a.examination.localeCompare(b.examination)||a.specification_version.localeCompare(b.specification_version)||a.id.localeCompare(b.id)),objectives:[...objectives].sort((a,b)=>a.display_order-b.display_order||a.id.localeCompare(b.id)),mocks:[...mocks].sort((a,b)=>(a.starts_at?Date.parse(a.starts_at):Infinity)-(b.starts_at?Date.parse(b.starts_at):Infinity)||a.id.localeCompare(b.id))};
}
export function nextSyllabusObjectivePosition(rows:readonly SyllabusObjective[],syllabus:string){
 const next=Math.max(0,...rows.filter(o=>o.syllabus_id===syllabus).map(o=>o.display_order))+1;
 return next<=200?next:null;
}
export function mockLocalTimestamp(value:string):string|null{
 if(!value)return null;
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)||parseZonedAcademicTimestamp(value+'Z')===null)throw Error('Choose a valid local date and time');
 const date=new Date(value);
 if(!Number.isFinite(date.getTime()))throw Error('Choose a valid local date and time');
 const local=new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
 if(local!==value)throw Error('Choose a local date and time that exists');
 return date.toISOString();
}
export function exactSyllabusRecord(rows:readonly {id:string}[],expected:Record<string,unknown>){
 const matches=rows.filter(row=>row.id===expected.id);
 return matches.length===1&&Object.entries(expected).every(([key,value])=>{
  const recorded=(matches[0] as Record<string,unknown>)[key];
  return key==='starts_at'&&typeof value==='string'?parseZonedAcademicTimestamp(recorded)!==null&&parseZonedAcademicTimestamp(recorded)===parseZonedAcademicTimestamp(value):recorded===value;
 });
}
