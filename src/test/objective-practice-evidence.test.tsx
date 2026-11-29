import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import ObjectivePracticeDesk from '@/components/learning/ObjectivePracticeDesk';
import {objectiveEvidenceIndex,matchCurrentObjective,verifyEvidencePlans,verifyEvidenceTasks,verifyEvidenceAttempts,type EvidencePlan,type EvidenceTask,type EvidenceAttempt} from '@/lib/learning/objectivePracticeEvidence';
import {objectiveSource,reviewedPracticeInstruction,verifiedTeachingObjectives,type TeachingObjective} from '@/lib/learning/sharedTeachingObjectives';
import {readObjectivePracticeEvidence} from '@/lib/learning/objectivePracticeQueries';
import type {UserRole} from '@/types/platform';

type RecordRow=Record<string,unknown>;
const mock=vi.hoisted(()=>({
 user:{id:'lecturer',tenantId:'centre',role:'lecturer' as UserRole,roles:['lecturer'] as UserRole[]},
 tables:{} as Record<string,RecordRow[]>,queries:[] as {table:string;filters:RecordRow;columns:string}[],failTable:'',
 rpc:vi.fn(),
}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:mock.user,loading:false})}));
vi.mock('@/lib/db',()=>({db:{rpc:mock.rpc,from:(table:string)=>{
 const filters:RecordRow={};let columns='';
 const read=(from=0,to=Infinity)=>{
  mock.queries.push({table,filters:{...filters},columns});
  if(mock.failTable===table)return Promise.resolve({data:null,error:{message:'Denied'}});
  return Promise.resolve({data:(mock.tables[table]||[]).filter(row=>Object.entries(filters).every(([key,value])=>Array.isArray(value)?value.includes(row[key]):value===row[key])).slice(from,to+1).map(row=>({...row})),error:null});
 };
 const q={select:(value:string)=>{columns=value;return q;},eq:(key:string,value:unknown)=>{filters[key]=value;return q;},in:(key:string,value:unknown[])=>{filters[key]=value;return q;},order:()=>q,limit:(n:number)=>read(0,n-1),range:(a:number,b:number)=>read(a,b)};
 return q;
}}}));
const time='2026-10-20T10:00:00Z',now=Date.parse('2026-11-29T10:00:00Z');
const syllabus={id:'s',tenant_id:'centre',module_id:'module',awarding_body:'Example board',examination:'Grade 10',subject:'Mathematics',specification_version:'2026 v1',course_delivery_status:'approved_for_tuition',curriculum_reviewed_by:'reviewer',curriculum_reviewed_at:'2026-10-01T10:00:00Z'};
const outcome={id:'o1',tenant_id:'centre',syllabus_id:'s',objective_code:'LO1',objective_text:'Explain equivalent fractions and demonstrate the method independently.',topic:'Fractions',display_order:1,requires_supervised_practical:false};
const practical={...outcome,id:'o2',objective_code:'LO2',topic:'Practical fractions',objective_text:'Demonstrate a supervised practical activity with suitable learning resources.',display_order:2,requires_supervised_practical:true};
const entries=()=>verifiedTeachingObjectives([syllabus],[outcome,practical],'centre','module');
const roster=['a','b','c','d','e'].map(student_id=>({student_id,student_name:'Learner '+student_id.toUpperCase(),module_id:'module',module_title:'Maths'}));
const plans:EvidencePlan[]=roster.slice(0,4).map(row=>({id:'p-'+row.student_id,module_id:row.module_id,student_id:row.student_id}));
const task=(id:string,plan_id:string,position:number,entry:TeachingObjective=entries()[0]):EvidenceTask=>({id,plan_id,position,instruction:reviewedPracticeInstruction(entry,'guided','Explain and independently demonstrate the tutor-assigned example.')});
const tasks=[task('a1','p-a',1),task('a2','p-a',2),task('b1','p-b',1),task('c1','p-c',1,entries()[1]),{...task('d1','p-d',1),instruction:task('d1','p-d',1).instruction.replace('2026 v1','2025 v1')}];
const attempt=(id:string,task_id:string,outcome:string|null,help_requested=false):EvidenceAttempt=>({id,task_id,outcome,help_requested,submitted_at:time,reviewed_at:outcome?'2026-10-20T11:00:00Z':null});
const attempts=[attempt('a-review','a1','independent'),attempt('a-support','a2',null,true),attempt('b-review','b1','with_hints'),attempt('c-review','c1','independent')];
const index=()=>objectiveEvidenceIndex(entries(),{roster,plans,tasks,attempts},'module',now);
beforeEach(()=>{
 mock.user={id:'lecturer',tenantId:'centre',role:'lecturer',roles:['lecturer']};
 mock.queries=[];mock.failTable='';
 mock.tables={modules:[{id:'module',tenant_id:'centre',lecturer_id:'lecturer',title:'Maths'}],unipathway_exam_syllabuses:[syllabus],unipathway_syllabus_objectives:[outcome,practical],unipathway_learning_plans:plans,unipathway_learning_tasks:tasks,unipathway_learning_attempts:attempts};
 mock.rpc.mockReset().mockResolvedValue({data:[...roster,{student_id:'foreign',student_name:'Other centre learner',module_id:'foreign',module_title:'Other module'}],error:null});
});
afterEach(cleanup);
describe('current objective reference evidence',()=>{
 it('only matches the canonical current reference and actual authored instruction',()=>{
  const source=new Map(entries().map(e=>[objectiveSource(e),e]));
  expect(matchCurrentObjective(tasks[0],source)?.objective.id).toBe('o1');
  expect(matchCurrentObjective(tasks[4],source)).toBeUndefined();
  expect(matchCurrentObjective({...tasks[0],instruction:'Manual reference to '+tasks[0].instruction},source)).toBeUndefined();
  expect(matchCurrentObjective({...tasks[0],instruction:tasks[0].instruction.replace('Guided application','Unknown approach')},source)).toBeUndefined();
 });
 it('counts each enrolled learner once and never upgrades mixed or pending evidence to independent mastery',()=>{
  const rows=index().rowsFor('o1');
  expect(rows).toHaveLength(5);
  expect(rows.find(r=>r.learner.student_id==='a')).toMatchObject({kind:'help_requested',matching:2,independent:1,taskId:'a2'});
  expect(rows.find(r=>r.learner.student_id==='b')).toMatchObject({kind:'with_hints',matching:1});
  expect(rows.find(r=>r.learner.student_id==='c')).toMatchObject({kind:'no_matching_practice',matching:0});
  expect(rows.find(r=>r.learner.student_id==='d')).toMatchObject({kind:'no_matching_practice',unmatchedReferences:1});
  expect(rows.find(r=>r.learner.student_id==='e')).toMatchObject({kind:'no_plan',planId:null,taskId:null});
  expect(index().unmatchedReferences).toBe(1);
  expect(index().rowsFor('o2').find(r=>r.learner.student_id==='c')).toMatchObject({kind:'practical_check',matching:1,independent:1});
 });
 it('excludes invalid review times and prioritises a pending attempt over a later independent import',()=>{
  const data={roster,plans,tasks:[tasks[0]],attempts:[{...attempt('invalid','a1','independent'),reviewed_at:'2025-01-01T10:00:00Z'}]};
  expect(objectiveEvidenceIndex(entries(),data,'module',now).rowsFor('o1')[0].kind).toBe('check_evidence');
  data.attempts=[attempt('pending','a1',null),attempt('later','a1','independent')];
  expect(objectiveEvidenceIndex(entries(),data,'module',now).rowsFor('o1')[0].kind).toBe('awaiting_review');
 });
 it('rejects duplicate, foreign and wrongly linked records rather than miscounting learners',()=>{
  expect(()=>verifyEvidencePlans([...plans,plans[0]],roster,'module')).toThrow();
  expect(()=>verifyEvidencePlans([{...plans[0],module_id:'foreign'}],roster,'module')).toThrow();
  expect(verifyEvidencePlans([...plans,{id:'old',module_id:'module',student_id:'not-enrolled'}],roster,'module')).toEqual(plans);
  expect(()=>verifyEvidenceTasks([{...tasks[0],plan_id:'other'}],plans)).toThrow();
  expect(()=>verifyEvidenceAttempts([{...attempts[0],task_id:'foreign'}],tasks)).toThrow();
 });
 it('reads only assigned module data and excludes learner answers, diagnostic notes and feedback from the projection',async()=>{
  const result=await readObjectivePracticeEvidence(mock.user,'module',()=>true);
  expect(result.rosterCount).toBe(5);
  expect(result.index.rowsFor('o1')).toHaveLength(5);
  expect(mock.queries.filter(q=>q.table==='unipathway_learning_plans').every(q=>q.filters.module_id==='module')).toBe(true);
  expect(mock.queries.filter(q=>q.table.startsWith('unipathway_learning_')).every(q=>!/(response|feedback|diagnostic_evidence|goal|\*)/.test(q.columns))).toBe(true);
  mock.tables.modules=[{id:'module',tenant_id:'centre',lecturer_id:'different',title:'Maths'}];
  mock.queries=[];
  await expect(readObjectivePracticeEvidence(mock.user,'module',()=>true)).rejects.toThrow('module');
  expect(mock.queries.every(q=>q.table==='modules')).toBe(true);
 });
});
const mount=()=>render(<MemoryRouter><ObjectivePracticeDesk moduleId="module"/></MemoryRouter>);
it('shows current evidence, filters individual learners and links to the selected curriculum objective',async()=>{
 mount();const desk=await screen.findByRole('region',{name:'Curriculum objective practice evidence'});
 await within(desk).findByText('5 active learner-module places · 2 current reviewed objectives');
 expect(within(desk).getByText('1 curriculum-referenced practice records do not match the current objective text and version.',{exact:false})).toBeInTheDocument();
 fireEvent.change(within(desk).getByLabelText('Objective evidence status'),{target:{value:'help_requested'}});
 expect(within(desk).getByText('Learner A')).toBeInTheDocument();
 expect(within(desk).queryByText('Learner B')).toBeNull();
 expect(within(desk).getByText('1 of 5 enrolled learners shown for this objective')).toBeInTheDocument();
 expect(within(desk).getByRole('link',{name:'Open module learning plans for objective'})).toHaveAttribute('href','/lecturer/learning-plans?module=module&objective=o1');
 expect(within(desk).getByRole('link',{name:'Open priority practice for Learner A'})).toHaveAttribute('href','/lecturer/learning-plans?module=module&objective=o1&plan=p-a&task=a2');
 fireEvent.change(within(desk).getByLabelText('Objective evidence status'),{target:{value:'no_plan'}});
 expect(within(desk).getByRole('link',{name:'Prepare individual plan for Learner E'})).toHaveAttribute('href','/lecturer/learning-plans?module=module&objective=o1&student=e');
 fireEvent.click(within(desk).getByRole('button',{name:/LO2 — Practical fractions/}));
 expect(within(desk).getByRole('link',{name:'Prepare group lesson for objective'})).toHaveAttribute('href','/lecturer/lessons?module=module&objective=o2');
 expect(within(desk).getByText('Supervised practical evidence required; written practice cannot establish practical competence.')).toBeInTheDocument();
});
it('fails closed on incomplete reads and clears the evidence when the active role changes',async()=>{
 mock.failTable='unipathway_learning_attempts';
 const view=mount();await screen.findByRole('alert');
 expect(screen.queryByText('Learner A')).toBeNull();
 mock.failTable='';fireEvent.click(screen.getByRole('button',{name:'Refresh objective evidence'}));
 await screen.findByText('Learner A');
 mock.user={...mock.user,role:'student',roles:['student','lecturer']};
 view.rerender(<MemoryRouter><ObjectivePracticeDesk moduleId="module"/></MemoryRouter>);
 expect(screen.queryByText('Learner A')).toBeNull();expect(screen.queryByRole('region',{name:'Curriculum objective practice evidence'})).toBeNull();
});
