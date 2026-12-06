import type {UserRole} from '@/types/platform';
import {canUseActiveRole} from '@/lib/roleMembership';
export function iqaWorkspaceAllowed(user:{id?:string;tenantId?:string;role:UserRole;roles:readonly UserRole[]}|null|undefined,loading=false){
 return !loading&&!!user?.id&&!!user.tenantId&&canUseActiveRole(user,['iqa_officer']);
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

type ReviewSnapshot={attempts:readonly {id:string;status:string;student_id:string;brief_id:string}[];quality:readonly {attempt_id:string;reviewer_id:string;mark_revision:number;decision:string;rationale:string}[];results:readonly {attempt_id:string;student_id:string;brief_id:string;approved_mark_revision:number;released_by:string}[]};
export function confirmedIqaAction(snapshot:ReviewSnapshot,expected:{id:string;student:string;brief:string;reviewer:string;revision:number;action:'approve'|'return'|'release';rationale:string}){
 const attempts=snapshot.attempts.filter(row=>row.id===expected.id);
 if(attempts.length!==1||attempts[0].student_id!==expected.student||attempts[0].brief_id!==expected.brief)return false;
 const decision=snapshot.quality.filter(row=>row.attempt_id===expected.id&&row.mark_revision===expected.revision);
 if(decision.length!==1||decision[0].reviewer_id!==expected.reviewer||decision[0].decision!==(expected.action==='return'?'rejected':'approved'))return false;
 if(expected.action!=='release')return attempts[0].status===(expected.action==='approve'?'qa_approved':'qa_rejected')&&decision[0].rationale===expected.rationale;
 const result=snapshot.results.filter(row=>row.attempt_id===expected.id);
 return attempts[0].status==='released'&&result.length===1&&result[0].approved_mark_revision===expected.revision&&result[0].student_id===expected.student&&result[0].brief_id===expected.brief&&result[0].released_by===expected.reviewer;
}
