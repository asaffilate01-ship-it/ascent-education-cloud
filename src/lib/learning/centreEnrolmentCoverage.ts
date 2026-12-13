import {ownerEnrolmentCoverage} from './ownerEnrolmentCoverage';
type ProgrammeRef={id:string;tenant_id:string};
type EnrolmentRef={id:string;tenant_id:string;programme_id:string;student_id:string;status:string};
/** A centre-scoped membership count, not a unique platform headcount, paid-seat
 * total or a qualification outcome. The input must come from authenticated
 * scoped reads; this verifies the returned references rather than granting access.
 */
export function centreEnrolmentCoverage(tenant:string,programmes:readonly ProgrammeRef[],rows:readonly EnrolmentRef[]){
 if(!tenant.trim())return null;
 const byProgramme=new Map<string,Set<string>>();
 for(const p of programmes){
  if(!p||typeof p.id!=='string'||!p.id.trim()||p.tenant_id!==tenant||byProgramme.has(p.id))return null;
  byProgramme.set(p.id,new Set());
 }
 const membership=ownerEnrolmentCoverage([{id:tenant}],rows);
 if(!membership)return null;
 for(const row of rows){
  const students=byProgramme.get(row.programme_id);
  if(!students)return null;
  students.add(row.student_id);
 }
 return {learners:membership.activeCentreLearners,enrolments:membership.activeEnrolments,byProgramme:new Map([...byProgramme].map(([id,students])=>[id,students.size]))};
}
