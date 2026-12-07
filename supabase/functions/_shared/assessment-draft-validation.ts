export type Criterion={criterion_code:string;max_points:number;learning_outcome:string;criterion_description:string;scoring_guidance:string};
export type Result={criterion_code:string;suggested_points:number;evidence_quote:string;missing_evidence:string;rationale:string;feedback:string};
const boundedText=(v:unknown,min:number,max:number):v is string=>typeof v==='string'&&v.trim().length>=min&&v.length<=max;
export const ADVISORY_PROMPT_VERSION='omniqora-rubric-v2-complete-text';
/** Reject a partial assessment source before sending any learner evidence. Files require human review. */
export function validateAdvisorySource(criteria:Criterion[],evidence:unknown,attachmentCount:unknown){
 if(!Array.isArray(criteria)||criteria.length<2||criteria.length>50||new Set(criteria.map(c=>c.criterion_code)).size!==criteria.length||
 criteria.some(c=>!boundedText(c.criterion_code,1,80)||!boundedText(c.learning_outcome,1,3000)||!boundedText(c.criterion_description,1,4000)||!boundedText(c.scoring_guidance,1,4000)||
 typeof c.max_points!=='number'||!Number.isFinite(c.max_points)||c.max_points<=0||c.max_points>100)||
 Math.abs(criteria.reduce((n,c)=>n+c.max_points,0)-100)>0.0001)throw Error('A complete, unique published 100-point rubric is required.');
 if(attachmentCount!==0)throw Error('Attachments or unverified file inventory require human assessment.');
 if(!boundedText(evidence,1,30000))throw Error('Complete submitted text is required. Long or empty submissions require human marking.');
 return evidence;
}
export function checkDraft(value:unknown,criteria:Criterion[],evidence:string){
 if(!value||typeof value!=='object')throw Error('AI response was not a rubric report');
 const parsed=value as Record<string,unknown>;
 if(!Array.isArray(parsed.criteria_results)||parsed.criteria_results.length!==criteria.length)
  throw Error('Every criterion must be independently evaluated');
 if(new Set(criteria.map(c=>c.criterion_code)).size!==criteria.length)throw Error('Ambiguous rubric');
 const used=new Set<string>();
 const validated:Result[]=[];
 for(const entry of parsed.criteria_results){
  if(!entry||typeof entry!=='object')throw Error('Invalid criterion response');
  const v=entry as Record<string,unknown>;
  if(!boundedText(v.criterion_code,1,80)||!boundedText(v.evidence_quote,0,500)||
    !boundedText(v.rationale,20,2000)||!boundedText(v.missing_evidence,3,2000)||!boundedText(v.feedback,10,2000))
   throw Error('AI criterion text is incomplete or exceeds review limits');
  const code=v.criterion_code;
  const rule=criteria.find(r=>r.criterion_code===code);
  const points=v.suggested_points;
  const quote=v.evidence_quote.trim();
  const rationale=v.rationale.trim();
  const missing=v.missing_evidence.trim();
  const feedback=v.feedback.trim();
  if(!rule||used.has(code)||v.suggested_points===null||v.suggested_points===undefined
   ||typeof points!=='number'||!Number.isFinite(points)||points<0||points>Number(rule.max_points)
   ||rationale.length<20||missing.length<3||feedback.length<10||quote.length>500)
   throw Error('AI criterion was incomplete or exceeded published maximum');
  // Never quote evidence that was not supplied to the model.
  if(quote&& !evidence.includes(quote))throw Error('AI cited text not present in submitted evidence');
  if(!quote&&points>0)throw Error('Suggested marks require verifiable evidence');
  used.add(code);
  validated.push({criterion_code:code,suggested_points:points,
   evidence_quote:quote,missing_evidence:missing,rationale,feedback});
 }
 if((parsed.strengths!==undefined&&!boundedText(parsed.strengths,0,4000))||
  (parsed.missing_work!==undefined&&!boundedText(parsed.missing_work,0,4000))||!boundedText(parsed.feedback,40,6000))
  throw Error('Invalid overall AI feedback');
 const strengths=typeof parsed.strengths==='string'?parsed.strengths:'';
 const gaps=typeof parsed.missing_work==='string'?parsed.missing_work:'';
 const feedback=parsed.feedback;
 if(feedback.length<40)throw Error('AI draft lacks actionable overall feedback');
 return {criteria_results:criteria.map(c=>validated.find(v=>v.criterion_code===c.criterion_code)!),strengths,missing_work:gaps,feedback,
  suggested_raw_score:validated.reduce((sum,v)=>sum+v.suggested_points,0)};
}
