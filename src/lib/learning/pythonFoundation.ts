import source from '@/data/python-foundation-drafts.json';
export type PythonSession=typeof source.sessions[number];
export const pythonFoundation=source;
export function verifyPythonFoundation(){
 const ids=new Set<string>();
 if(source.version!==1||source.status!=='draft_review_required'||source.weeks.length!==8||source.sessions.length!==24)throw Error('Unexpected Python preparation source');
 for(let w=1;w<=8;w++){
  if(source.weeks[w-1].week!==w||!source.weeks[w-1].title.trim())throw Error('Invalid week outline');
  for(let s=1;s<=3;s++){
   const row=source.sessions.find(item=>item.week===w&&item.session===s);
   const id='UP-PY-FND-W'+String(w).padStart(2,'0')+'-S'+s;
   if(!row||row.id!==id||ids.has(row.id)||row.proposedMinutes!==60||!row.title.trim()||row.objective.length<20||row.teaching.length<100||!row.code.trim()||!row.output.trim()||row.practice.length!==2||row.practice.some(p=>p.length<30)||row.tutorReview.length<60)throw Error('Incomplete session reference');
   ids.add(row.id);
  }
 }
 return source;
}
export function pythonLearnerDraft(row:PythonSession){
 return ['UNIPATHWAY — PYTHON FOUNDATION REVIEW DRAFT',row.id+' · '+row.title,'Independent preparation; tutor review and actual module approval required before distribution. Use a local isolated Python 3.12 environment with fictional data. No actual learner records, credentials or external service calls.','Learning objective: '+row.objective,'Teaching explanation:\n'+row.teaching,'Worked example (predict before running):\n'+row.code,'Worked example output:\n'+row.output,'Independent practice:\n'+row.practice.map((p,i)=>(i+1)+'. '+p).join('\n')].join('\n\n');
}
export function pythonTutorDraft(row:PythonSession){
 return ['UNIPATHWAY — TUTOR REVIEW DRAFT',row.id+' · '+row.title,'Proposed timing: 10 minutes retrieval, 15 minutes explanation and worked example, 25 minutes independent practice, 10 minutes review. Adapt to the approved plan and learner needs.','Objective: '+row.objective,'Review and feedback:\n'+row.tutorReview,'Verify actual course/module scope, learner level, content rights and accessibility before use. This is not a formal grade, accredited syllabus or published record.'].join('\n\n');
}
