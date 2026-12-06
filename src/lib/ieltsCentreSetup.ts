/** Read-only centre inventory; catalogue labels never confer teaching permission. */
import {readClassCandidates} from '@/lib/liveClassScheduling';
export type PreparationProgramme={id:string;tenant_id:string;title:string;course_number:string|null;awarding_body:string;status:string};
export type PreparationModule={id:string;tenant_id:string;programme_id:string;title:string;code:string|null;lecturer_id:string|null;status:string};
export type PreparationSetup={programmes:PreparationProgramme[];modules:PreparationModule[];labelled:PreparationModule[];independent:PreparationProgramme[];assigned:number};
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(v);
const stringOrNull=(v:unknown)=>v===null||typeof v==='string';
const status=(v:unknown)=>typeof v==='string'&&['active','draft','archived'].includes(v);
const label=(v:string|null)=>typeof v==='string'&&/(^|[^a-z0-9])IELTS([^a-z0-9]|$)/i.test(v);
export function readPreparationSetup(programmes:unknown,modules:unknown,tenant:string):PreparationSetup{
 if(!Array.isArray(programmes)||programmes.length>200||!Array.isArray(modules)||modules.length>500)throw Error('Centre catalogue exceeds verified snapshot');
 const pids=new Set<string>(),mids=new Set<string>();
 const pp=programmes.map((p:PreparationProgramme)=>{
  if(!p||!uuid(p.id)||pids.has(p.id)||p.tenant_id!==tenant||typeof p.title!=='string'||!stringOrNull(p.course_number)||typeof p.awarding_body!=='string'||!p.awarding_body||!status(p.status))throw Error('Unverified programme');
  pids.add(p.id);return p;
 });
 const mm=modules.map((m:PreparationModule)=>{
  if(!m||!uuid(m.id)||mids.has(m.id)||m.tenant_id!==tenant||!pids.has(m.programme_id)||typeof m.title!=='string'||!stringOrNull(m.code)||!(m.lecturer_id===null||uuid(m.lecturer_id))||!status(m.status))throw Error('Unverified teaching module');
  mids.add(m.id);return m;
 });
 const labelledProgrammes=new Set(pp.filter(p=>label(p.title)||label(p.course_number)).map(p=>p.id));
 const labelled=mm.filter(m=>label(m.title)||label(m.code)||labelledProgrammes.has(m.programme_id));
 const independent=pp.filter(p=>labelledProgrammes.has(p.id)&&p.awarding_body==='INDEPENDENT_PREPARATION');
 return {programmes:pp.filter(p=>labelledProgrammes.has(p.id)||labelled.some(m=>m.programme_id===p.id)),modules:mm,labelled,independent,assigned:labelled.filter(m=>m.lecturer_id!==null).length};
}
export function mayProbePreparation(setup:PreparationSetup,moduleId:string):boolean{
 return setup.labelled.some(m=>m.id===moduleId&&m.status==='active'&&m.lecturer_id!==null&&setup.independent.some(p=>p.id===m.programme_id&&p.status==='active'));
}
export function readPreparationProbe(value:unknown){
 const v=readClassCandidates(value);
 if(!v||v.students.length>5000||v.organisers.length>500||[v.students,v.organisers].some(rows=>new Set(rows.map(x=>x.id)).size!==rows.length||rows.some(x=>!uuid(x.id))))throw Error('Unverified candidate response');
 return {eligibleLearners:v.students.length,connectedOrganisers:v.organisers.length,deliveryReady:v.delivery_ready===true};
}
