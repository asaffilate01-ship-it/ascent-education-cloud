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
