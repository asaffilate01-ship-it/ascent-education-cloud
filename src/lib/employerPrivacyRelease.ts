import {db} from '@/lib/db';
export const EMPLOYER_PRIVACY_VERSION='unipathway-employer-privacy-v1';
export type EmployerPrivacyRole='student'|'employer_partner'|'centre_director'|'superadmin'|'admissions_admin';
export function readEmployerPrivacyRelease(value:unknown,scope:{tenant:string;actor:string;role:EmployerPrivacyRole}){
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const r=value as Record<string,unknown>;
 return Object.keys(r).length===5&&r.version===EMPLOYER_PRIVACY_VERSION&&r.tenant===scope.tenant&&r.actor===scope.actor&&r.role===scope.role&&r.ready===true;
}
/** Installed atomically with the reviewed privacy patch. Not a substitute for RLS. */
export async function employerPrivacyReady(tenant:string,actor:string,role:EmployerPrivacyRole):Promise<boolean>{
 if(!tenant||!actor)return false;
 try{
  const r=await db.rpc('get_uni_employer_privacy_release',{p_tenant:tenant,p_role:role});
  return !r.error&&readEmployerPrivacyRelease(r.data,{tenant,actor,role});
 }catch{return false;}
}
