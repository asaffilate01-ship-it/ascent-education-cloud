import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import CohortLearningDesk from '@/components/tuition/CohortLearningDesk';
import {learningWorkspaceAllowed,verifyLearningModules,scopedTeachingRoster,verifyIndividualPlans,verifyLearningTasks,verifyLearningAttempts,individualLearningSummaries,cohortLearningRows,learnerModuleKey} from '@/lib/learning/cohortLearning';
import type {LearningPlan,LearningTask,LearningAttempt} from '@/lib/tuitionLearning';

const tutor={id:'tutor',tenantId:'centre-a',role:'lecturer' as const,roles:['lecturer'] as const};
const student={id:'a',tenantId:'centre-a',role:'student' as const,roles:['student'] as const};
const modules=[{id:'maths',title:'Mathematics',tenant_id:'centre-a',lecturer_id:'tutor'}];
const roster=[
 {module_id:'maths',module_title:'Mathematics',student_id:'a',student_name:'Synthetic learner A'},
 {module_id:'maths',module_title:'Mathematics',student_id:'b',student_name:'Synthetic learner B'},
 {module_id:'maths',module_title:'Mathematics',student_id:'c',student_name:'Synthetic learner C'},
];
const plans:LearningPlan[]=[{id:'pa',module_id:'maths',student_id:'a',goal:'Understand differentiation'},{id:'pb',module_id:'maths',student_id:'b',goal:'Apply differentiation independently'}];
const task=(id:string,plan_id:string,skill:string,position:number):LearningTask=>({id,plan_id,skill,position,baseline:'not_assessed',diagnostic_evidence:'Tutor diagnostic observations',instruction:'Explain and demonstrate the method'});
const tasks=[task('a1','pa','Algebra foundations',1),task('a2','pa','Power rule',2),task('a3','pa','Chain rule',3),task('b1','pb','Power rule',1)];
const attempt=(id:string,task_id:string,outcome:string|null,submitted_at='2026-11-28T10:00:00Z',help_requested=false):LearningAttempt=>({id,task_id,response:'Worked example with explanation',help_requested,submitted_at,outcome,feedback:outcome?'Verified practice feedback':null,reviewed_at:outcome?'2026-11-28T13:00:00Z':null});
const attempts=[attempt('a','a1','independent'),attempt('b','a2','needs_support'),attempt('c','a3',null,'2026-11-28T12:00:00Z',true),attempt('d','b1','independent')];
const summaries=()=>individualLearningSummaries(plans,tasks,attempts);
afterEach(cleanup);
describe('shared teaching and individual evidence boundaries',()=>{
 it('requires active lecturer/student membership and rejects a foreign or unassigned module',()=>{
  expect(learningWorkspaceAllowed(tutor,true)).toBe(true);
  expect(learningWorkspaceAllowed(student,true)).toBe(false);
  expect(learningWorkspaceAllowed({...tutor,role:'student',roles:['student','lecturer']},true)).toBe(false);
  expect(learningWorkspaceAllowed(tutor,true,true)).toBe(false);
  expect(verifyLearningModules(modules,tutor,true,'maths')).toEqual(modules);
  expect(()=>verifyLearningModules([{...modules[0],tenant_id:'centre-b'}],tutor,true,'')).toThrow();
  expect(()=>verifyLearningModules([{...modules[0],lecturer_id:'other'}],tutor,true,'')).toThrow();
 });
 it('filters roster to assigned modules, counts unique learner-module pairs and excludes other students from the learner view',()=>{
  const scoped=scopedTeachingRoster([...roster,roster[0],{...roster[0],module_id:'foreign'}, {...roster[0],student_id:'tutor'}],modules,tutor.id);
  expect(scoped).toEqual(roster);
  expect(verifyIndividualPlans([...plans,{...plans[0],id:'other',student_id:'not-enrolled'}],modules,scoped,tutor,true)).toEqual(plans);
  expect(verifyIndividualPlans(plans,modules,[],student,false)).toEqual([plans[0]]);
  expect(()=>scopedTeachingRoster([...roster,{...roster[0],student_name:'Conflicting name'}],modules,tutor.id)).toThrow();
  expect(()=>verifyIndividualPlans([...plans,{...plans[0],id:'duplicate'}],modules,scoped,tutor,true)).toThrow();
 });
 it('rejects foreign task IDs, duplicated positions, missing review evidence and conflicting pending attempts',()=>{
  expect(verifyLearningTasks(tasks,plans)).toEqual(tasks);
  expect(verifyLearningAttempts(attempts,tasks)).toEqual(attempts);
  expect(()=>verifyLearningTasks([...tasks,{...tasks[0],id:'other-task'}],plans)).toThrow();
  expect(()=>verifyLearningTasks([{...tasks[0],plan_id:'foreign'}],plans)).toThrow();
  expect(()=>verifyLearningAttempts([...attempts,attempt('foreign','unknown',null)],tasks)).toThrow();
  expect(()=>verifyLearningAttempts([...attempts,attempt('pending-2','a3',null)],tasks)).toThrow();
  expect(()=>verifyLearningAttempts([{...attempts[0],feedback:null}],tasks)).toThrow();
 });
 it('keeps evidence-derived mastery, unassessed work and tutor requests distinct per learner',()=>{
  const summary=summaries();
  expect(summary.get('pa')).toMatchObject({activities:3,independent:1,needsSupport:1,awaitingReview:1,helpRequests:1,next:tasks[1]});
  expect(summary.get('pb')).toMatchObject({activities:1,independent:1,needsSupport:0,awaitingReview:0,next:null});
  expect(cohortLearningRows(roster,plans,summary)[2]).toMatchObject({student_id:'c',plan:null,summary:null});
  const later=attempt('later','a1','with_hints','2026-11-28T09:00:00-03:00');
  expect(individualLearningSummaries(plans,tasks,[...attempts,later]).get('pa')).toMatchObject({independent:0,withHints:1});
 });
 it('shows a real learner-specific action, and never marks a missing plan as mastered',()=>{
  const open=vi.fn(),prepare=vi.fn();
  render(<CohortLearningDesk rows={cohortLearningRows(roster,plans,summaries())} onOpen={open} onPrepare={prepare}/>);
  const region=screen.getByRole('region',{name:'Cohort learning desk'});
  expect(within(region).getByText('3 of 3 learner-module places shown')).toBeInTheDocument();
  fireEvent.change(within(region).getByLabelText('Learner priority'),{target:{value:'help'}});
  expect(within(region).getByText('Synthetic learner A')).toBeInTheDocument();
  expect(within(region).queryByText('Synthetic learner B')).toBeNull();
  fireEvent.click(within(region).getByRole('button',{name:'Open individual plan'}));expect(open).toHaveBeenCalledWith('pa');
  fireEvent.change(within(region).getByLabelText('Learner priority'),{target:{value:'missing'}});
  expect(within(region).getByText('Synthetic learner C')).toBeInTheDocument();
  fireEvent.click(within(region).getByRole('button',{name:'Prepare individual plan'}));expect(prepare).toHaveBeenCalledWith(expect.objectContaining({student_id:'c',module_id:'maths'}));
  expect(learnerModuleKey('c','maths')).toBe('["c","maths"]');
 });
 it('paginates long teaching rosters without changing the verified full totals',()=>{
  const rows=Array.from({length:51},(_,i)=>({...roster[0],student_id:String(i),student_name:'Learner '+i,plan:null,summary:null}));
  render(<CohortLearningDesk rows={rows} onOpen={vi.fn()} onPrepare={vi.fn()}/>);
  expect(screen.getAllByRole('button',{name:'Prepare individual plan'})).toHaveLength(20);
  fireEvent.click(screen.getByRole('button',{name:'Next learners'}));
  expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();
  expect(screen.getByText('51 of 51 learner-module places shown')).toBeInTheDocument();
 });
});
