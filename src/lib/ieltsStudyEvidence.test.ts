import {describe,it,expect} from 'vitest';
import {readStudyWorkspace,studyStatement,studyReceipt,type StudyRecord,type StudyWorkspace} from './ieltsStudyEvidence';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const t=id(1),u=id(2);
const row:StudyRecord={id:id(3),tenant_id:t,student_id:u,student_name:null,source_kind:'class',source_id:id(4),title:'IELTS Writing',starts_at:'2026-12-06T09:00:00Z',ends_at:'2026-12-06T10:30:00Z',minutes:45,status:'approved',revision:2,source_current:true,evidence_note:null,review_note:null,can_review:false};
const snapshot:StudyWorkspace={tenant_id:t,actor_id:u,role:'student',enabled:true,classes:[],candidates:[],records:[row],verified_minutes:45};
describe('verified study-time UI',()=>{
 it('counts only independently approved current evidence and labels private unsigned exports',()=>{
  const stale={...row,id:id(5),source_id:id(6),source_current:false,title:'STALE'};
  const pending={...row,id:id(7),source_id:id(8),status:'pending' as const,title:'PENDING'};
  const w={...snapshot,records:[row,stale,pending]};
  expect(readStudyWorkspace(w,t,u,'student').verified_minutes).toBe(45);
  const statement=studyStatement(w,'2026-12-06T13:00:00Z');expect(statement).toContain('45 min');expect(statement).toContain('unsigned personal export');expect(statement).not.toContain('STALE');expect(statement).not.toContain('PENDING');
  expect(()=>readStudyWorkspace({...w,verified_minutes:90},t,u,'student')).toThrow();
 });
 it('rejects leaked scope, duplicates and implausible duration, validates receipt exactly',()=>{
  for(const value of [{...snapshot,records:[{...row,student_id:id(9)}]},{...snapshot,records:[{...row,evidence_note:'PRIVATE'}]},{...snapshot,records:[row,row]},{...snapshot,records:[{...row,minutes:91}]},{...snapshot,enabled:false}])expect(()=>readStudyWorkspace(value,t,u,'student')).toThrow();
  expect(studyReceipt(row,t,row.id,row,2,'approved',45)).toBe(true);
  expect(studyReceipt(row,t,row.id,row,2,'approved',90)).toBe(false);
 });
});
