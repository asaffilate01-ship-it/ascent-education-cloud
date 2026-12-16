import {webSessions,webWeeks,type WebSession} from '@/data/web-foundation-drafts';
export const webPreparationNotice = 'Original independent preparation drafts only. No approved programme, formal grade, confirmed timetable, live site, enrolment or external award is implied. Use local fictional data and a separate practice project; never enter personal details, credentials or live records.';
export function verifyWebFoundation(sessions: readonly WebSession[]=webSessions){
 const ids=new Set<string>(),titles=new Set<string>();
 if(webWeeks.length!==8||sessions.length!==24) throw Error('Incomplete web preparation outline');
 for(let w=1;w<=8;w++){
  for(let n=1;n<=3;n++){
   const id=`UP-WEB-FND-W${String(w).padStart(2,'0')}-S${n}`;
   const row=sessions.find(s=>s.week===w&&s.session===n);
   if(!row||row.id!==id||row.proposedMinutes!==60||ids.has(row.id)||titles.has(row.title)||
      row.title.trim().length<5||row.objective.length<25||row.explanation.length<100||
      !['html','css','javascript','workflow'].includes(row.kind)||!row.example.trim()||
      !row.observation.trim()||row.practice.length!==2||row.practice.some(p=>p.length<40)||
      row.tutorReview.length<60) throw Error('Invalid web preparation reference');
   ids.add(row.id);titles.add(row.title);
  }
 }
 return sessions;
}
export function webLearnerDraft(row:WebSession){
 return ['UNIPATHWAY — WEB FOUNDATION LEARNER REVIEW DRAFT',row.id+' · '+row.title,webPreparationNotice,
  'Learning objective: '+row.objective,'Teaching explanation:\n'+row.explanation,
  'Worked local example ('+row.kind+') — predict before trying:\n'+row.example,
  'Independent practice:\n'+row.practice.map((p,i)=>(i+1)+'. '+p).join('\n')].join('\n\n');
}
export function webTutorDraft(row:WebSession){
 return ['UNIPATHWAY — WEB FOUNDATION TUTOR REVIEW DRAFT',row.id+' · '+row.title,webPreparationNotice,
  'Proposed 60-minute pattern: 10 minutes retrieval, 15 minutes demonstration, 25 minutes independent work, 10 minutes evidence review.',
  'Objective: '+row.objective,'Worked example expected observation:\n'+row.observation,
  'Review and feedback:\n'+row.tutorReview,'Confirm actual module, suitability, accessibility, rights and staff approval. This is not a formal grade.'].join('\n\n');
}
