import {describe,expect,it} from 'vitest';
import {studyEvidenceView,studyEvidencePath} from '@/lib/studyEvidence';
import {studentToolEvidenceResponse} from '../../supabase/functions/_shared/unipathway-student-read-tools';

const item=(recordId:string,dueAt:string,submissionCutoff:string)=>({recordId,moduleId:'module-'+recordId,title:'Coursework '+recordId,dueAt,submissionCutoff});
const source=studentToolEvidenceResponse('list_my_coursework_deadlines',[
 item('future','2027-01-20T10:00:00Z','2027-01-21T10:00:00Z'),
 item('due','2027-01-10T18:00:00Z','2027-01-11T10:00:00Z'),
 item('late','2027-01-09T10:00:00Z','2027-01-12T10:00:00Z'),
 item('cutoff','2027-01-10T08:00:00Z','2027-01-10T11:00:00Z'),
 item('invalid','2027-01-12T10:00:00Z','2027-01-11T10:00:00Z'),
 item('ambiguous','2027-01-12T10:00:00','2027-01-13T10:00:00Z'),
],'2027-01-10T10:00:00Z','Published deadlines only.');

describe('source-backed deadline review',()=>{
 it('sorts attention first and retains the exact source for each record',()=>{
  const rows=studyEvidenceView(source,'');
  expect(rows.map(r=>r.source.recordId)).toEqual(['invalid','ambiguous','cutoff','late','due','future']);
  expect(rows.map(r=>r.guidance?.priority)).toEqual(['verify','verify','final-cutoff','overdue','due-soon','planned']);
  for(const row of rows){
   expect(row.item.recordId).toBe(row.source.recordId);
   expect(studyEvidencePath(source.tool,row.item)).toBe('/student/assignments?module=module-'+row.source.recordId);
  }
  expect(source.items[0].recordId).toBe('future');
 });
 it('combines local search and timing filters without changing source records',()=>{
  expect(studyEvidenceView(source,'','planned').map(r=>r.source.recordId)).toEqual(['future']);
  expect(studyEvidenceView(source,'coursework due','attention').map(r=>r.source.recordId)).toEqual(['due']);
  expect(studyEvidenceView(source,'future','attention')).toEqual([]);
 });
 it('does not add timing guidance to other read-only tools',()=>{
  const materials=studentToolEvidenceResponse('list_my_published_materials',[{recordId:'material-a',moduleId:'module-a',title:'Reading',kind:'text'}],source.asOf,'Released resources.');
  expect(studyEvidenceView(materials,'','attention')).toEqual([{item:materials.items[0],source:materials.sourceRefs[0]}]);
 });
});
