import {parseZonedAcademicTimestamp} from '@/lib/academicTime';
import {courseworkDeadlineGuidance,type DeadlineGuidance,type DeadlinePriority} from '@/lib/assessment/deadlineGuidance';
import {validateStudentToolEvidence,type StudentReadTool} from '../../supabase/functions/_shared/unipathway-student-read-tools';
export type {StudentReadTool};
export const studyTools=[
 {id:'list_my_programmes',label:'My programmes',description:'Your active programme enrolments',path:'/student/courses'},
 {id:'list_my_coursework_deadlines',label:'Coursework deadlines',description:'Published coursework and submission dates',path:'/student/assignments'},
 {id:'list_my_published_materials',label:'Released study resources',description:'Available course material metadata',path:'/student/materials'},
 {id:'list_my_next_class',label:'Next class',description:'Earliest current or upcoming session',path:'/student/classroom'},
 {id:'list_my_timetable',label:'Class timetable',description:'Current and upcoming sessions in your enrolled modules',path:'/student/classroom'},
] as const;
export type StudyEvidence=ReturnType<typeof validateStudentToolEvidence>;
export function readStudyEvidence(value:unknown,tool:StudentReadTool):StudyEvidence{
 return validateStudentToolEvidence(value,tool);
}
export function studyEvidencePath(tool:StudentReadTool,row:Record<string,unknown>):string{
 const path=studyTools.find(t=>t.id===tool)?.path||'/student/courses';
 if(tool==='list_my_programmes')return path;
 const id=row.moduleId;
 if(path==='/student/classroom'&&typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id)&&typeof row.recordId==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(row.recordId))
  return path+'?'+new URLSearchParams({module:id,session:row.recordId});
 return typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id)?path+'?'+new URLSearchParams({module:id}):path;
}

/** Keep evidence references paired with their exact source rows during local search. */
export function filterStudyEvidence(evidence:StudyEvidence,query:string){
 const term=query.slice(0,120).normalize('NFKC').toLocaleLowerCase().trim().split(/\s+/u).filter(Boolean).slice(0,12);
 return evidence.items.flatMap((item,index)=>{
  const searchable=[item.title,item.level,item.awardingBody,item.catalogueStatus,item.kind].filter(v=>typeof v==='string').join(' ').normalize('NFKC').toLocaleLowerCase();
  return term.every(word=>searchable.includes(word))?[{item,source:evidence.sourceRefs[index]}]:[];
 });
}
/** Bound the response before JSON parsing; a provider or proxy cannot stream an unlimited payload. */
export async function readBoundedStudyResponse(response:Response,current:()=>boolean,limit=100000):Promise<unknown>{
 if(!response.ok||!response.body||!current())throw Error('Study response unavailable');
 const declared=response.headers.get('content-length');
 if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>limit))throw Error('Study response exceeds limit');
 const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 let count=0,raw='';
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(!current())throw Error('Request superseded');
   if(done)break;
   count+=value.byteLength;
   if(count>limit)throw Error('Study response exceeds limit');
   raw+=decoder.decode(value,{stream:true});
  }
  raw+=decoder.decode();
  if(!current())throw Error('Request superseded');
  return JSON.parse(raw);
 }finally{void reader.cancel().catch(()=>{});}
}

export type StudyDeadlineFilter='all'|'attention'|'planned';
type StudyEvidenceRow=ReturnType<typeof filterStudyEvidence>[number]&{guidance?:DeadlineGuidance};
const deadlineRank:Record<DeadlinePriority,number>={verify:0,'final-cutoff':1,overdue:2,'due-soon':3,planned:4};

/** Organise a read-only source snapshot, never a submission eligibility decision.
 * Use the server's as-of time, not a potentially incorrect device clock.
 * Retain each exact source reference through filtering and sorting.
 */
export function studyEvidenceView(evidence:StudyEvidence,query:string,filter:StudyDeadlineFilter='all'):StudyEvidenceRow[]{
 const rows=filterStudyEvidence(evidence,query);
 if(evidence.tool!=='list_my_coursework_deadlines')return rows;
 const now=parseZonedAcademicTimestamp(evidence.asOf);
 const ranked=rows.map(row=>{
  const due=parseZonedAcademicTimestamp(row.item.dueAt),cutoff=parseZonedAcademicTimestamp(row.item.submissionCutoff);
  const guidance:DeadlineGuidance=now===null||due===null||cutoff===null||cutoff<due
   ?{priority:'verify',label:'Check assessment dates',detail:'The recorded dates are ambiguous or inconsistent. Confirm them in the coursework workspace.'}
   :courseworkDeadlineGuidance({id:row.source.recordId,due_at:String(row.item.dueAt),submission_cutoff:String(row.item.submissionCutoff)},now);
  return {...row,guidance,time:(guidance.priority==='planned'||guidance.priority==='due-soon'?due:cutoff)??Number.POSITIVE_INFINITY};
 });
 return ranked.filter(row=>filter==='all'||(filter==='attention'?row.guidance.priority!=='planned':row.guidance.priority==='planned'))
  .sort((a,b)=>deadlineRank[a.guidance.priority]-deadlineRank[b.guidance.priority]||a.time-b.time||a.source.recordId.localeCompare(b.source.recordId))
  .map(({item,source,guidance})=>({item,source,guidance}));
}
