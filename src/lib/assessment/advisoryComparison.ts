import {checkDraft,ADVISORY_PROMPT_VERSION,type Criterion} from '../../../supabase/functions/_shared/assessment-draft-validation';
type Human={code:string;points:number};
export type ComparisonSource={tenant:string;attempt:string;marker:string;reviewer:string;revision:number;markedAt?:string;rubricVersion?:string;evidence:string;rubric:Criterion[];human:Human[];humanTotal:number};
export type CriterionComparison={code:string;maximum:number;advisory:number;human:number;difference:number};
const date=(value:unknown)=>typeof value==='string'?Date.parse(value):NaN;
const bounded=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const close=(a:number,b:number)=>Math.abs(a-b)<0.001;
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function comparableSource(s:ComparisonSource):boolean{
 return !!s.tenant&&!!s.attempt&&!!s.marker&&!!s.reviewer&&s.marker!==s.reviewer&&Number.isSafeInteger(s.revision)&&s.revision>0&&
 typeof s.rubricVersion==='string'&&s.rubricVersion.length>0&&Number.isFinite(date(s.markedAt))&&typeof s.evidence==='string'&&s.evidence.trim().length>0&&s.evidence.length<=30000&&
 s.rubric.length>=2&&s.rubric.length<=50&&new Set(s.rubric.map(r=>r.criterion_code)).size===s.rubric.length&&
 s.rubric.every(r=>bounded(r.max_points,0.0001,100))&&close(s.rubric.reduce((n,r)=>n+r.max_points,0),100)&&
 s.human.length===s.rubric.length&&new Set(s.human.map(h=>h.code)).size===s.human.length&&
 s.human.every(h=>{const r=s.rubric.find(r=>r.criterion_code===h.code);return !!r&&bounded(h.points,0,r.max_points);})&&
 bounded(s.humanTotal,0,100)&&close(s.human.reduce((n,h)=>n+h.points,0),s.humanTotal);
}
export function compareAdvisoryDraft(source:ComparisonSource,value:unknown){
 if(!comparableSource(source)||!record(value)||value.tenant_id!==source.tenant||value.attempt_id!==source.attempt||value.requested_by!==source.marker||
 value.rubric_version!==source.rubricVersion||value.prompt_version!==ADVISORY_PROMPT_VERSION||
 typeof value.id!=='string'||!value.id||typeof value.model_name!=='string'||!value.model_name.trim()||value.model_name.length>400||
 !Number.isFinite(date(value.created_at))||date(value.created_at)>date(source.markedAt))return null;
 try{
  const draft=checkDraft(value,source.rubric,source.evidence);
  if(!bounded(value.suggested_raw_score,0,100)||!close(value.suggested_raw_score,draft.suggested_raw_score))return null;
  const rows:CriterionComparison[]=source.rubric.map(r=>{
   const human=source.human.find(h=>h.code===r.criterion_code)!.points,advisory=draft.criteria_results.find(c=>c.criterion_code===r.criterion_code)!.suggested_points;
   return {code:r.criterion_code,maximum:r.max_points,advisory,human,difference:human-advisory};
  });
  return {draftId:value.id,model:value.model_name,createdAt:String(value.created_at),humanTotal:source.humanTotal,advisoryTotal:draft.suggested_raw_score,
    differingCriteria:rows.filter(r=>!close(r.difference,0)).length,absoluteCriterionDifference:rows.reduce((n,r)=>n+Math.abs(r.difference),0),rows};
 }catch{return null;}
}
