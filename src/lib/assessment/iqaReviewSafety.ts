import type {UserRole} from '@/types/platform';
import {canUseActiveRole} from '@/lib/roleMembership';
export function iqaWorkspaceAllowed(user:{id?:string;tenantId?:string;role:UserRole;roles:readonly UserRole[]}|null|undefined,loading=false){
 return !loading&&!!user?.id&&!!user.tenantId&&canUseActiveRole(user,['iqa_officer','centre_director','superadmin']);
}
type Allocation={attempt_id:string;qa_reviewer_id:string;marker_id:string};
type Mark={attempt_id:string;marker_id:string;revision:number;criteria_scores:readonly {code:string;points:number}[];raw_score:number;penalty_points:number;adjusted_score:number};
type Rubric=readonly {criterion_code:string;max_points:number}[];
export function independentReviewAllowed(attemptId:string,reviewer:string|undefined,lecturer:string|undefined,allocation:Allocation|undefined,mark:Mark|undefined){
 return !!attemptId&&!!reviewer&&!!lecturer&&!!allocation&&!!mark&&allocation.attempt_id===attemptId&&allocation.qa_reviewer_id===reviewer&&
 !!allocation.marker_id&&allocation.marker_id===mark.marker_id&&mark.attempt_id===attemptId&&
 reviewer!==lecturer&&reviewer!==mark.marker_id&&mark.marker_id!==lecturer&&Number.isSafeInteger(mark.revision)&&mark.revision>0;
}
export function reviewRubricComplete(mark:Mark|undefined,rubric:Rubric,checked:readonly string[]){
 if(!mark||!Array.isArray(mark.criteria_scores)||!rubric.length||rubric.length!==mark.criteria_scores.length)return false;
 const limits=new Map(rubric.map(r=>[r.criterion_code,Number(r.max_points)]));
 const seen=new Set<string>();
 if(limits.size!==rubric.length||[...limits.values()].some(n=>!Number.isFinite(n)||n<0))return false;
 for(const item of mark.criteria_scores){
  if(!item||typeof item.code!=='string'||seen.has(item.code)||!limits.has(item.code)||!Number.isFinite(item.points)||item.points<0||item.points>limits.get(item.code)!||!checked.includes(item.code))return false;
  seen.add(item.code);
 }
 return [mark.raw_score,mark.adjusted_score,mark.penalty_points].every(n=>Number.isFinite(n)&&n>=0&&n<=100)&&Math.abs(mark.criteria_scores.reduce((total,row)=>total+row.points,0)-mark.raw_score)<0.0001&&Math.abs(Math.max(0,mark.raw_score-mark.penalty_points)-mark.adjusted_score)<0.0001;
}
