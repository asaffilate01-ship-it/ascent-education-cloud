import {readCandidateProfile,type CandidateProfile} from '../../supabase/functions/_shared/recruitment-profile';
export type RecruitmentStatus='new'|'contacted'|'closed';
export type RecruitmentFilter=RecruitmentStatus|'all';
export type RecruitmentRow={id:string;tenant_id:string;candidate_name:string;email:string;phone:string|null;message:string;candidate_profile:CandidateProfile|null;status:RecruitmentStatus;revision:number;created_at:string;updated_at:string};
const statuses=['new','contacted','closed'];
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(v);
const bounded=(v:unknown,n:number)=>typeof v==='string'&&v.length>0&&v.length<=n;
const date=(v:unknown)=>typeof v==='string'&&Number.isFinite(Date.parse(v));
export function readRecruitmentQueue(value:unknown,tenant:string,status:RecruitmentFilter,offset:number):RecruitmentRow[]{
 const v=value as {tenant_id?:unknown;status?:unknown;offset?:unknown;rows?:RecruitmentRow[]}|null;
 if(!v||v.tenant_id!==tenant||v.status!==status||v.offset!==offset||!Array.isArray(v.rows)||v.rows.length>51||new Set(v.rows.map(r=>r?.id)).size!==v.rows.length||v.rows.some(r=>!r||!uuid(r.id)||r.tenant_id!==tenant||!bounded(r.candidate_name,200)||!bounded(r.email,254)||(r.phone!==null&&!bounded(r.phone,35))||!bounded(r.message,5000)||(r.candidate_profile!==null&&!readCandidateProfile(r.candidate_profile))||!statuses.includes(r.status)||(status!=='all'&&r.status!==status)||!Number.isSafeInteger(r.revision)||r.revision<1||!date(r.created_at)||!date(r.updated_at)))throw Error('Unverified recruitment records');
 return v.rows;
}
export function recruitmentTransition(row:RecruitmentRow,next:RecruitmentStatus,value:unknown){
 const v=value as {id?:unknown;revision?:unknown;status?:unknown}|null;
 if(!v||v.id!==row.id||v.revision!==row.revision+1||v.status!==next||!((row.status==='new'&&['contacted','closed'].includes(next))||(row.status==='contacted'&&next==='closed')))throw Error('Recruitment update unconfirmed');
}

export type RecruitmentPageFilters={search:string;role:string;subject:string;mode:string;profile:'all'|'structured'|'legacy'};
export const emptyRecruitmentPageFilters:RecruitmentPageFilters={search:'',role:'',subject:'',mode:'',profile:'all'};
export function filterRecruitmentPage(rows:RecruitmentRow[],filters:RecruitmentPageFilters):RecruitmentRow[]{
 const term=filters.search.trim().toLowerCase();
 return rows.filter(row=>{
  const p=row.candidate_profile;
  if(term&&!row.candidate_name.toLowerCase().includes(term))return false;
  if(filters.profile==='structured'&&!p||filters.profile==='legacy'&&p)return false;
  if(filters.role&&p?.role!==filters.role)return false;
  if(filters.subject&&p?.subject!==filters.subject)return false;
  if(filters.mode&&p?.mode!==filters.mode)return false;
  return true;
 });
}
