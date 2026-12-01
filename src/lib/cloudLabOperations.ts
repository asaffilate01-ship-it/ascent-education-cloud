import {parseZonedAcademicTimestamp} from '@/lib/academicTime';
export const cloudProviderCatalogue=[
 {key:'aws_managed',title:'AWS WorkSpaces Applications',type:'Managed streaming connector',boundary:'Requires independently verified fleet, IAM, entitlement, budget and cleanup worker.'},
 {key:'aws_academy',title:'AWS Academy Learner Lab',type:'Institutional invitation',boundary:'External institutional enrolment; no automated workspace provisioning.'},
 {key:'azure',title:'Microsoft Azure',type:'Adapter outstanding',boundary:'No live Azure provisioning, stop or billing connector.'},
 {key:'google_cloud',title:'Google Cloud',type:'Adapter outstanding',boundary:'No live Google Cloud provisioning, stop or billing connector.'},
 {key:'github_codespaces',title:'GitHub Codespaces',type:'Managed adapter outstanding',boundary:'Existing course planning does not establish Codespaces provisioning.'},
 {key:'jupyter',title:'Jupyter',type:'Managed adapter outstanding',boundary:'No verified managed Jupyter provisioning or shutdown.'},
 {key:'unipathway_container',title:'Browser coding and practice',type:'Local learning tools',boundary:'Browser practice is separate from a managed cloud container.'},
] as const;
type Provider={provider:string;display_name:string;enabled:boolean;credential_status:string;budget_monthly:number|null};
type Broker={tracked:number;verified_absent:number;pending_closure:number;processing:number;retry_errors:number;overdue_checks:number};
type Health={recorded_scopes:number;recent_healthy_scopes:number;last_checked_at:string|null};
export type CloudOperations={tenant_id:string;as_of:string;providers:Provider[];broker:Broker;worker_health:Health|null};
const count=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const keys=['tracked','verified_absent','pending_closure','processing','retry_errors','overdue_checks'] as const;
export function readCloudOperations(value:unknown,tenant:string):CloudOperations{
 const v=value as CloudOperations;
 if(!v||v.tenant_id!==tenant||parseZonedAcademicTimestamp(v.as_of)===null||!Array.isArray(v.providers)||v.providers.length>101||new Set(v.providers.map(p=>p?.provider)).size!==v.providers.length||v.providers.some(p=>!p||typeof p.provider!=='string'||!p.provider||typeof p.display_name!=='string'||typeof p.enabled!=='boolean'||typeof p.credential_status!=='string'||(p.budget_monthly!==null&&(typeof p.budget_monthly!=='number'||!Number.isFinite(p.budget_monthly)||p.budget_monthly<0)))||!v.broker||keys.some(k=>!count(v.broker[k]))||v.broker.verified_absent+v.broker.pending_closure>v.broker.tracked||v.broker.processing>v.broker.tracked||v.broker.retry_errors>v.broker.tracked||v.broker.overdue_checks>v.broker.pending_closure)throw Error('Unverified cloud operations snapshot');
 const h=v.worker_health;
 if(h!==null&&(!h||!count(h.recorded_scopes)||!count(h.recent_healthy_scopes)||h.recent_healthy_scopes>h.recorded_scopes||(h.last_checked_at!==null&&parseZonedAcademicTimestamp(h.last_checked_at)===null)))throw Error('Unverified worker snapshot');
 return v;
}
