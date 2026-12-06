export const preparationType='INDEPENDENT_PREPARATION';
export const isIndependentPreparation=(value:unknown)=>value===preparationType;
export const awardingBodyLabel=(value:string|null|undefined)=>isIndependentPreparation(value)?'Independent preparation — no external award':value||'Not specified';
export type SetupRole='centre_director'|'programme_leader';
export type SetupTrack='academic'|'general';
export type SetupModule={week:number;module_id:string;title:string;status:'draft'|'active';lecturer_id:string|null;reviewed:boolean};
export type SetupProgramme={track:SetupTrack;programme_id:string;revision:number;title:string;course_number:string;status:'draft'|'active';modules:SetupModule[]};
export type SetupWorkspace={tenant_id:string;actor_id:string;role:SetupRole;enabled:boolean;activation_enabled:boolean;tracks:SetupProgramme[]};
export const trackTitle=(track:SetupTrack)=>track==='academic'?'IELTS Academic Preparation (Independent)':'IELTS General Training Preparation (Independent)';
export const trackCode=(track:SetupTrack)=>track==='academic'?'UP-IELTS-ACADEMIC':'UP-IELTS-GENERAL';
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(v);
export function readProgrammeSetup(v:unknown,t:string,a:string,r:SetupRole):SetupWorkspace{
 const w=v as SetupWorkspace;
 if(!w||w.tenant_id!==t||w.actor_id!==a||w.role!==r||typeof w.enabled!=='boolean'||typeof w.activation_enabled!=='boolean'||!Array.isArray(w.tracks)||w.tracks.length>2||(!w.enabled&&(w.tracks.length||w.activation_enabled)))throw Error('Unverified programme setup');
 const seen=new Set<string>(),ids=new Set<string>();
 for(const p of w.tracks){
  if(!p||!['academic','general'].includes(p.track)||seen.has(p.track)||!uuid(p.programme_id)||ids.has(p.programme_id)||p.title!==trackTitle(p.track)||p.course_number!==trackCode(p.track)||!['draft','active'].includes(p.status)||!Number.isSafeInteger(p.revision)||p.revision<1||!Array.isArray(p.modules)||p.modules.length!==8)throw Error('Unverified preparation track');
  seen.add(p.track);ids.add(p.programme_id);
  const weeks=new Set<number>();for(const m of p.modules){
   if(!m||!Number.isInteger(m.week)||m.week<1||m.week>8||weeks.has(m.week)||!uuid(m.module_id)||ids.has(m.module_id)||typeof m.title!=='string'||!m.title.startsWith('IELTS ')||m.status!==p.status||(m.lecturer_id!==null&&!uuid(m.lecturer_id))||typeof m.reviewed!=='boolean'||m.reviewed&&m.lecturer_id===null)throw Error('Unverified preparation module');
   weeks.add(m.week);ids.add(m.module_id);
  }
 }
 return w;
}
export function setupReceipt(v:unknown,t:string,track:SetupTrack,rev:number,status:'draft'|'active',programme?:string):boolean{
 const r=v as Record<string,unknown>|null;
 return !!r&&r.tenant_id===t&&r.track===track&&uuid(r.programme_id)&&(!programme||r.programme_id===programme)&&r.revision===rev&&r.status===status&&r.module_count===8;
}
