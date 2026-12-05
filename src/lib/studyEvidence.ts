import {parseZonedAcademicTimestamp} from '@/lib/academicTime';
import {courseworkDeadlineGuidance,type DeadlineGuidance,type DeadlinePriority} from '@/lib/assessment/deadlineGuidance';
import {studentToolEvidenceResponse,STUDENT_READ_TOOLS,type StudentReadTool} from '../../supabase/functions/_shared/unipathway-student-read-tools';
export type {StudentReadTool};
export const studyTools=[
 {id:'list_my_programmes',label:'My programmes',description:'Your active programme enrolments',path:'/student/courses'},
 {id:'list_my_coursework_deadlines',label:'Coursework deadlines',description:'Published coursework and submission dates',path:'/student/assignments'},
 {id:'list_my_published_materials',label:'Released study resources',description:'Available course material metadata',path:'/student/materials'},
] as const;
export type StudyEvidence=ReturnType<typeof studentToolEvidenceResponse>;
export function readStudyEvidence(value:unknown,tool:StudentReadTool):StudyEvidence{
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Unverified study response');
 const v=value as Record<string,unknown>;
 if(Object.keys(v).sort().join(',')!=='asOf,complete,items,notice,schemaVersion,sourceRefs,tool,trust'||v.schemaVersion!=='2026-11-12-v1'||v.tool!==tool||v.complete!==true||v.trust!=='untrusted-record-metadata'||!STUDENT_READ_TOOLS.includes(tool)||!Array.isArray(v.items)||typeof v.asOf!=='string'||typeof v.notice!=='string'||!Array.isArray(v.sourceRefs))throw Error('Unverified study response');
 const safe=studentToolEvidenceResponse(tool,v.items,v.asOf,v.notice);
 if(v.sourceRefs.length!==safe.sourceRefs.length||v.sourceRefs.some((r,i)=>!r||Object.keys(r).sort().join(',')!=='recordId,recordType'||r.recordId!==safe.sourceRefs[i].recordId||r.recordType!==safe.sourceRefs[i].recordType))throw Error('Unverified study references');
 return safe;
}
export function studyEvidencePath(tool:StudentReadTool,row:Record<string,unknown>):string{
 const path=studyTools.find(t=>t.id===tool)?.path||'/student/courses';
 if(tool==='list_my_programmes')return path;
 const id=row.moduleId;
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
