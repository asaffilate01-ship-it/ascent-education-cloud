import {parseZonedAcademicTimestamp} from '@/lib/academicTime';
import type {IeltsTrack} from '@/lib/ieltsCurriculum';
export const diagnosticSkills=['listening','reading','writing','speaking'] as const;
export type DiagnosticSkill=typeof diagnosticSkills[number];
export const confidenceLabels={not_tried:'Not yet tried',support:'Needs support',practising:'Practising',confident:'Self-reported confident'} as const;
export type Confidence=keyof typeof confidenceLabels;
export type SkillGoal={target:string;confidence:Confidence};
export type DiagnosticDraft={goals:Record<DiagnosticSkill,SkillGoal>;answers:Record<string,string>;writing:string;priority:string};
export const diagnosticHeader='UniPathway four-skill starting-point review v1';
export const blankDiagnostic=():DiagnosticDraft=>({goals:Object.fromEntries(diagnosticSkills.map(skill=>[skill,{target:'',confidence:'not_tried'}])) as DiagnosticDraft['goals'],answers:{},writing:'',priority:''});
type Question={id:string;question:string;options:readonly string[];correct:string;explanation:string};
const academic={passage:'A community college opened a study room on Saturdays for six weeks. Attendance rose from 18 to 31 visits per Saturday. The survey suggested that quiet space was the main reason for visiting. The college did not collect examination results during the trial. Staff will review opening hours next month.',questions:[
 {id:'main',question:'What changed during the trial?',options:['The number of Saturday visits increased.','Examination results improved.','The college opened every Sunday.'],correct:'The number of Saturday visits increased.',explanation:'The passage reports an increase from 18 to 31 visits.'},
 {id:'evidence',question:'What was the main reason reported in the survey?',options:['Free books','Quiet space','Longer examinations'],correct:'Quiet space',explanation:'The survey identifies quiet space as the main reason.'},
 {id:'inference',question:'Did examination results improve?',options:['Yes','No','Not established by the passage'],correct:'Not established by the passage',explanation:'The college did not collect examination results.'}
]};
const general={passage:'The Riverside Learning Centre now offers evening English workshops on Tuesday and Thursday. Learners must reserve a seat by noon on the day of the workshop. The centre supplies printed materials, but learners should bring headphones. A Saturday workshop is being considered; its start date has not been announced.',questions:[
 {id:'main',question:'On which days are evening workshops available?',options:['Monday and Wednesday','Tuesday and Thursday','Saturday only'],correct:'Tuesday and Thursday',explanation:'The first sentence specifies Tuesday and Thursday.'},
 {id:'evidence',question:'What should learners bring?',options:['Printed materials','A reservation fee','Headphones'],correct:'Headphones',explanation:'Printed materials are supplied, but headphones are needed.'},
 {id:'inference',question:'Is the Saturday start date confirmed?',options:['Yes','No','The workshops have ended'],correct:'No',explanation:'The date has not been announced.'}
]};
export function readingDiagnostic(track:IeltsTrack):{passage:string;questions:Question[]}{return track==='academic'?academic:general;}
export const validComponentTarget=(value:string)=>value===''||(/^[0-9](?:\.[05])?$/.test(value)&&Number(value)>=3&&Number(value)<=9&&Number.isInteger(Number(value)*2));
export function diagnosticReadingResult(track:IeltsTrack,answers:Record<string,string>){
 const questions=readingDiagnostic(track).questions;
 const attempted=questions.filter(q=>q.options.includes(answers[q.id])).length;
 const correct=questions.filter(q=>answers[q.id]===q.correct).length;
 return {attempted,correct,total:questions.length};
}
export function diagnosticIssue(track:IeltsTrack,d:DiagnosticDraft):string|null{
 if(track!=='academic'&&track!=='general')return 'Choose a valid IELTS track.';
 if(diagnosticSkills.some(skill=>!d.goals[skill]||!validComponentTarget(d.goals[skill].target)||!Object.hasOwn(confidenceLabels,d.goals[skill].confidence)))return 'Choose valid individual half-band targets and self-assessment values.';
 if(d.priority.trim().length>500||d.writing.trim().length>2500)return 'Keep the priority and short writing sample within their limits.';
 if(Object.keys(d.answers).some(key=>!readingDiagnostic(track).questions.some(q=>q.id===key&&q.options.includes(d.answers[key]))))return 'Choose only the original reading answer options.';
 if(!diagnosticSkills.some(s=>d.goals[s].target!==''||d.goals[s].confidence!=='not_tried')&&!d.priority.trim()&&!d.writing.trim()&&!Object.keys(d.answers).length)return 'Record at least one target, self-assessment or practice response.';
 return null;
}
export function formatDiagnostic(track:IeltsTrack,d:DiagnosticDraft):string{
 const issue=diagnosticIssue(track,d);if(issue)throw Error(issue);
 const reading=diagnosticReadingResult(track,d.answers);
 return [diagnosticHeader,'Independent preparation; learner-declared goals and confidence are not assessed bands.','Track: '+track,
 ...diagnosticSkills.map(s=>s[0].toUpperCase()+s.slice(1)+': target '+(d.goals[s].target===''?'not set':Number(d.goals[s].target).toFixed(1))+'; '+confidenceLabels[d.goals[s].confidence]),
 'Original reading mini-task: '+reading.correct+' correct out of '+reading.total+'; '+reading.attempted+' attempted. Not an IELTS raw score.',
 ...readingDiagnostic(track).questions.map(q=>'Reading '+q.id+': '+(d.answers[q.id]||'Not attempted')),
 'Listening: confidence is self-reported. Use authorised Listening Lab tasks for separate evidence.',
 'Speaking: confidence is self-reported. A tutor must observe speech or review consented audio.',
 'Writing mini-task (not scored): '+(d.writing.trim()||'Not attempted'),
 'Learner priority: '+(d.priority.trim()||'Not specified')].join('\n');
}
export function diagnosticGoalsFromRecord(text:string,track:IeltsTrack):DiagnosticDraft['goals']|null{
 const lines=text.split('\n');
 if(lines[0]!==diagnosticHeader||lines[1]!=='Independent preparation; learner-declared goals and confidence are not assessed bands.'||lines[2]!=='Track: '+track)return null;
 const goals=blankDiagnostic().goals;
 for(let i=0;i<diagnosticSkills.length;i++){
  const s=diagnosticSkills[i],prefix=s[0].toUpperCase()+s.slice(1)+': target ';
  if(!lines[i+3]?.startsWith(prefix))return null;
  const parts=lines[i+3].slice(prefix.length).split('; ');
  if(parts.length!==2)return null;
  const target=parts[0]==='not set'?'':parts[0];
  const confidence=(Object.keys(confidenceLabels) as Confidence[]).find(key=>confidenceLabels[key]===parts[1]);
  if(!validComponentTarget(target)||!confidence)return null;
  goals[s]={target,confidence};
 }
 return goals;
}
export type FeedbackEvidence={id:string;track:IeltsTrack;unit_week:number;skill:string;teacher_feedback:string|null;teacher_band:number|null;reviewed_at:string|null};
export function confirmedFeedback(rows:readonly FeedbackEvidence[],track:IeltsTrack){
 const valid=rows.filter(row=>row.track===track&&Number.isInteger(row.unit_week)&&row.unit_week>=1&&row.unit_week<=8&&['diagnostic','listening','reading','writing','speaking','mock'].includes(row.skill)&&typeof row.teacher_feedback==='string'&&row.teacher_feedback.trim()!==''&&parseZonedAcademicTimestamp(row.reviewed_at)!==null);
 return [...new Map(valid.map(row=>[row.id,row])).values()].sort((a,b)=>Date.parse(b.reviewed_at!)-Date.parse(a.reviewed_at!));
}
export function feedbackReport(rows:readonly FeedbackEvidence[],track:IeltsTrack,target:number,generatedAt:string):string{
 if(parseZonedAcademicTimestamp(generatedAt)===null)throw Error('Invalid report time');
 const review=confirmedFeedback(rows,track);
 const targetLabel=Number.isFinite(target)&&target>=0&&target<=9&&Number.isInteger(target*2)?target.toFixed(1):'not verified';
 return ['UNIPATHWAY | Private IELTS tutor feedback report','Generated: '+generatedAt,'Track: '+(track==='academic'?'Academic':'General Training'),'Learner’s overall target: '+targetLabel,'Scope: reviewed text-practice feedback in the loaded latest 100 submissions; not a full record, official result, attendance certificate or speaking assessment.','Do not share without checking the content.',
 ...review.flatMap(r=>['','Week '+r.unit_week+' | '+r.skill+' | Reviewed '+r.reviewed_at,
 ...(r.skill==='writing'&&typeof r.teacher_band==='number'&&r.teacher_band>=0&&r.teacher_band<=9&&Number.isInteger(r.teacher_band*2)?['Tutor-estimated Writing practice band: '+r.teacher_band.toFixed(1)+' (not official)']:[]),r.teacher_feedback!.trim()]),
 ...(review.length?[]:['','No confirmed tutor feedback in this loaded snapshot.'])].join('\n');
}
