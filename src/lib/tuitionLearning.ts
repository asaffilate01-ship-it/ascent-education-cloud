export type LearningPlan={id:string;module_id:string;student_id:string;goal:string};
export type LearningTask={id:string;plan_id:string;skill:string;baseline:string;diagnostic_evidence:string;instruction:string;position:number};
export type LearningAttempt={id:string;task_id:string;response:string;help_requested:boolean;submitted_at:string;outcome:string|null;feedback:string|null;reviewed_at:string|null};
export const learningLabels:Record<string,string>={not_assessed:'Not yet assessed',needs_support:'Needs tutor support',with_hints:'Demonstrated with hints',independent:'Demonstrated independently'};
export function latestLearningAttempts(attempts:readonly LearningAttempt[]){
 const rows=new Map<string,LearningAttempt>();
 for(const attempt of attempts){
  const previous=rows.get(attempt.task_id);
  if(!previous){rows.set(attempt.task_id,attempt);continue;}
  // An unresolved attempt always blocks another submission, even if an
  // imported historical record has a later timestamp.
  if((attempt.outcome===null)!==(previous.outcome===null)){
   if(attempt.outcome===null)rows.set(attempt.task_id,attempt);
   continue;
  }
  const time=Date.parse(attempt.submitted_at),old=Date.parse(previous.submitted_at);
  if(time>old||(time===old&&attempt.id>previous.id))rows.set(attempt.task_id,attempt);
 }
 return rows;
}
export function latestAttempt(taskId:string,attempts:LearningAttempt[]){return latestLearningAttempts(attempts.filter(a=>a.task_id===taskId)).get(taskId);}
export function nextLearningTask(tasks:LearningTask[],attempts:LearningAttempt[]){
 const sorted=[...tasks].sort((a,b)=>a.position-b.position),latest=latestLearningAttempts(attempts);
 return sorted.find(t=>{const a=latest.get(t.id);return a?.outcome&&a.outcome!=='independent';})||sorted.find(t=>!latest.has(t.id));
}
