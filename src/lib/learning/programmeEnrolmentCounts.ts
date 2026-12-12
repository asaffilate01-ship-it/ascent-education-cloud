type ProgrammeRef={id:string;tenant_id:string};
type EnrolmentRef={id:string;tenant_id:string;programme_id:string;status:string};
/** RLS-visible active enrolment records, not distinct students or paid places.
 * Invalid/partial scope is unavailable, never substituted with a stored counter.
 */
export function programmeEnrolmentCounts(tenant:string,programmes:readonly ProgrammeRef[],rows:readonly EnrolmentRef[]){
 if(!tenant)return null;
 const counts=new Map<string,number>();
 for(const p of programmes){
  if(!p.id||p.tenant_id!==tenant||counts.has(p.id))return null;
  counts.set(p.id,0);
 }
 const seen=new Set<string>();
 for(const row of rows){
  if(!row.id||row.tenant_id!==tenant||row.status!=='active'||!counts.has(row.programme_id)||seen.has(row.id))return null;
  seen.add(row.id);counts.set(row.programme_id,counts.get(row.programme_id)!+1);
 }
 return {counts,total:seen.size};
}
