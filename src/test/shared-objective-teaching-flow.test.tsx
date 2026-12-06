import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import ReviewedObjectivePicker from '@/components/learning/ReviewedObjectivePicker';
import LearningPlans from '@/pages/tuition/LearningPlans';
import LessonBuilder from '@/pages/learning/LessonBuilder';
import {verifiedTeachingObjectives,objectiveFingerprint,sharedLessonDraft,individualPracticeDraft,reviewedPracticeInstruction,lessonPreparationMarker,type PracticeApproach} from '@/lib/learning/sharedTeachingObjectives';
import {readReviewedObjectives,confirmReviewedObjective} from '@/lib/learning/reviewedObjectiveQueries';
import type {UserRole} from '@/types/platform';

type Row=Record<string,unknown>;
const mock=vi.hoisted(()=>({
 user:{id:'teacher',tenantId:'centre',role:'lecturer' as UserRole,roles:['lecturer'] as UserRole[]},
 tables:{} as Record<string,Row[]>,queries:[] as {table:string;filters:Record<string,unknown>}[],writes:[] as Row[],
 rpc:vi.fn(),failTable:'',override:vi.fn(),writeReply:vi.fn(),
}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:mock.user,loading:false})}));
vi.mock('@/components/layout/DashboardLayout',()=>({default:({children,title}:{children:React.ReactNode;title:string})=><main><h1>{title}</h1>{children}</main>}));
vi.mock('@/components/assessment/ModuleJourney',()=>({default:()=>null}));
vi.mock('@/lib/db',()=>({db:{rpc:mock.rpc,from:(table:string)=>{
 const filters:Record<string,unknown>={};let payload:Row|null=null;
 const get=(from=0,to=Infinity)=>{
  mock.queries.push({table,filters:{...filters}});
  const override=mock.override(table,filters);if(override!==undefined)return Promise.resolve(override);
  if(mock.failTable===table)return Promise.resolve({data:null,error:{message:'Unavailable'}});
  return Promise.resolve({data:(mock.tables[table]||[]).filter(row=>Object.entries(filters).every(([key,value])=>Array.isArray(value)?value.includes(row[key]):row[key]===value)).slice(from,to+1),error:null});
 };
 const q={
  select:()=>q,eq:(key:string,value:unknown)=>{filters[key]=value;return q;},in:(key:string,value:unknown[])=>{filters[key]=value;return q;},order:()=>q,
  limit:async(n:number)=>get(0,n-1),range:async(a:number,b:number)=>get(a,b),
  then:(resolve:(v:unknown)=>unknown,reject?:(e:unknown)=>unknown)=>get().then(resolve,reject),
  insert:(row:Row)=>{payload=row;return q;},update:(row:Row)=>{payload=row;return q;},
  single:async()=>{mock.writes.push({...payload});return mock.writeReply(payload);},
 };return q;
}}}));

const syllabus={id:'syllabus',tenant_id:'centre',module_id:'module',awarding_body:'Example board',examination:'Mathematics',subject:'Maths',specification_version:'2026 v1',course_delivery_status:'approved_for_tuition',curriculum_reviewed_by:'reviewer',curriculum_reviewed_at:'2026-11-01T09:00:00Z'};
const objective={id:'objective',tenant_id:'centre',syllabus_id:'syllabus',objective_code:'LO1',objective_text:'Explain equivalent fractions and justify each transformation with a worked example.',topic:'Fractions',display_order:1,requires_supervised_practical:false};
const entry=()=>verifiedTeachingObjectives([syllabus],[objective],'centre','module')[0];
let client:QueryClient;
beforeEach(()=>{
 mock.user={id:'teacher',tenantId:'centre',role:'lecturer',roles:['lecturer']};mock.queries=[];mock.writes=[];mock.failTable='';mock.override.mockReset();
 mock.tables={modules:[{id:'module',tenant_id:'centre',lecturer_id:'teacher',title:'Maths'}],unipathway_exam_syllabuses:[{...syllabus}],unipathway_syllabus_objectives:[{...objective}],unipathway_lessons:[],unipathway_learning_plans:[{id:'plan',module_id:'module',student_id:'student',goal:'Understand fractions'}],unipathway_learning_tasks:[],unipathway_learning_attempts:[]};
 mock.rpc.mockReset().mockImplementation(async(name:string,args:Row)=>{
  if(name==='get_unipathway_tuition_roster')return {data:[{module_id:'module',module_title:'Maths',student_id:'student',student_name:'Synthetic learner'}],error:null};
  if(name==='add_unipathway_learning_task'){mock.tables.unipathway_learning_tasks=[{id:args.p_id,plan_id:args.p_plan,skill:args.p_skill,baseline:args.p_baseline,diagnostic_evidence:args.p_diagnostic,instruction:args.p_instruction,position:1,created_by:mock.user.id}];return {data:args.p_id,error:null};}
  return {data:[],error:null};
 });
 mock.writeReply.mockReset().mockImplementation(async(payload:Row)=>{const row={...payload,revision:1};mock.tables.unipathway_lessons.push(row);return {data:row,error:null};});
 client=new QueryClient({defaultOptions:{queries:{retry:false}}});vi.spyOn(window,'confirm').mockReturnValue(true);
});
afterEach(()=>{cleanup();client.clear();vi.restoreAllMocks();});

describe('shared curriculum evidence and differentiation',()=>{
 it('rejects foreign, unreviewed, duplicate or malformed curriculum records',()=>{
  for(const parent of [{...syllabus,tenant_id:'elsewhere'},{...syllabus,module_id:'other'},{...syllabus,course_delivery_status:'planned'},{...syllabus,curriculum_reviewed_at:'invalid'},{...syllabus,curriculum_reviewed_by:null}]){
   expect(()=>verifiedTeachingObjectives([parent],[objective],'centre','module')).toThrow();
  }
  for(const row of [{...objective,tenant_id:'other'},{...objective,syllabus_id:'other'},{...objective,requires_supervised_practical:null}]){
   expect(()=>verifiedTeachingObjectives([syllabus],[row],'centre','module')).toThrow();
  }
  expect(()=>verifiedTeachingObjectives([syllabus,syllabus],[objective],'centre','module')).toThrow();
  expect(()=>verifiedTeachingObjectives([syllabus],[objective,{...objective,id:'other'}],'centre','module')).toThrow();
 });
 it('keeps the same source across three approaches while requiring actual individual activity and supervising practicals',()=>{
  const e=entry();const drafts=(['reinforcement','guided','extension'] as PracticeApproach[]).map(approach=>individualPracticeDraft(e,approach));
  expect(new Set(drafts.map(d=>d.skill)).size).toBe(1);
  expect(new Set(drafts.map(d=>d.instruction)).size).toBe(3);
  expect(sharedLessonDraft(e).body).toContain(lessonPreparationMarker);
  expect(sharedLessonDraft(e).body).toContain('Objective reference: objective');
  expect(()=>reviewedPracticeInstruction(e,'guided','')).toThrow();
  const practical={...e,objective:{...e.objective,requires_supervised_practical:true}};
  expect(reviewedPracticeInstruction(practical,'guided','Demonstrate and explain the required procedure with the tutor.')).toContain('Supervised practical evidence required');
  expect(()=>reviewedPracticeInstruction(e,'guided','x'.repeat(6000))).toThrow();
 });
 it('rechecks the exact reviewed objective before saving and rejects changed records',async()=>{
  const rows=await readReviewedObjectives(mock.user,'module',()=>true);
  expect(rows).toHaveLength(1);expect(objectiveFingerprint(rows[0])).toBe(objectiveFingerprint(entry()));
  await expect(confirmReviewedObjective(mock.user,'module',rows[0],()=>true)).resolves.toBeUndefined();
  mock.tables.unipathway_syllabus_objectives[0].objective_text='The curriculum outcome was changed by academic management.';
  await expect(confirmReviewedObjective(mock.user,'module',rows[0],()=>true)).rejects.toThrow('changed');
  mock.tables.modules[0].lecturer_id='other';
  await expect(readReviewedObjectives(mock.user,'module',()=>true)).rejects.toThrow('assignment');
 });
 it('loads only on request and does not offer objective access to a secondary lecturer membership',async()=>{
  const apply=vi.fn();const view=render(<ReviewedObjectivePicker moduleId="module" mode="individual" initialObjective="objective" onApply={apply}/>);
  expect(mock.queries).toHaveLength(0);
  fireEvent.click(screen.getByRole('button',{name:'Choose reviewed objective'}));
  await screen.findByRole('button',{name:'Use objective for individual practice'});
  fireEvent.change(screen.getByLabelText('Practice approach'),{target:{value:'extension'}});
  fireEvent.click(screen.getByRole('button',{name:'Use objective for individual practice'}));
  expect(apply).toHaveBeenCalledWith(entry(),'extension');
  expect(mock.writes).toHaveLength(0);expect(mock.rpc).not.toHaveBeenCalled();
  mock.user={...mock.user,role:'student',roles:['student','lecturer']};view.rerender(<ReviewedObjectivePicker moduleId="module" mode="individual" onApply={apply}/>);
  expect(screen.queryByRole('button',{name:'Choose reviewed objective'})).toBeNull();
 });
});

function lesson(){return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/lecturer/lessons?module=module&objective=objective']}><LessonBuilder/></MemoryRouter></QueryClientProvider>);}
async function prepareLesson(){
 lesson();await waitFor(()=>expect(screen.getByRole('button',{name:'Choose reviewed objective'})).toBeEnabled());
 fireEvent.click(screen.getByRole('button',{name:'Choose reviewed objective'}));
 fireEvent.click(await screen.findByRole('button',{name:'Prepare group lesson draft'}));
}
function plans(){return render(<MemoryRouter initialEntries={['/lecturer/learning-plans?module=module&objective=objective']}><LearningPlans teacher/></MemoryRouter>);}
async function preparePractice(){
 plans();const form=await screen.findByText('Record a diagnostic and assign practice');fireEvent.click(form);
 fireEvent.click(screen.getByRole('button',{name:'Choose reviewed objective'}));
 await screen.findByRole('button',{name:'Use objective for individual practice'});
 fireEvent.change(screen.getByLabelText('Practice approach'),{target:{value:'reinforcement'}});
 fireEvent.click(screen.getByRole('button',{name:'Use objective for individual practice'}));
}
const authored='Explain why two quarters equal one half and independently solve three related examples.';
const diagnostic='On the recorded class check, the learner needed help comparing denominators.';

it('prepares a group draft, blocks incomplete publication and saves the exact draft without automatic writes',async()=>{
 await prepareLesson();
 expect(screen.getByLabelText('Title')).toHaveValue('LO1 — Fractions');
 expect((screen.getByLabelText('Lesson instructions and content') as HTMLTextAreaElement).value).toContain(lessonPreparationMarker);
 expect(screen.getByRole('link',{name:'Prepare individual follow-up'})).toHaveAttribute('href','/lecturer/learning-plans?module=module&objective=objective');
 expect(screen.getByRole('button',{name:'Publish lesson'})).toBeDisabled();
 expect(mock.writes).toHaveLength(0);
 fireEvent.click(screen.getByRole('button',{name:'Save as draft'}));
 await screen.findByText('Draft saved.');
 expect(mock.writes).toHaveLength(1);expect(mock.writes[0]).toMatchObject({status:'draft',tenant_id:'centre',module_id:'module'});
});
it('does not write a lesson when its selected syllabus changed before saving',async()=>{
 await prepareLesson();
 mock.tables.unipathway_exam_syllabuses[0].specification_version='2027';
 fireEvent.click(screen.getByRole('button',{name:'Save as draft'}));
 await screen.findByText(/curriculum objective changed/);
 expect(mock.writes).toHaveLength(0);
 expect((screen.getByLabelText('Lesson instructions and content') as HTMLTextAreaElement).value).toContain(lessonPreparationMarker);
});
it('keeps unconfirmed lesson text locked against duplicate writes',async()=>{
 await prepareLesson();mock.writeReply.mockResolvedValue({data:null,error:null});
 fireEvent.click(screen.getByRole('button',{name:'Save as draft'}));
 await screen.findByText(/Lesson save could not be confirmed/);
 expect(screen.getByRole('button',{name:'Save as draft'})).toBeDisabled();
 expect(screen.getByLabelText('Title')).toHaveValue('LO1 — Fractions');
 expect(mock.writes).toHaveLength(1);
});
it('requires teacher-authored diagnostics and practice while using the same shared objective',async()=>{
 await preparePractice();
 expect(screen.getByLabelText('Skill or curriculum outcome')).toHaveValue('LO1 — Fractions');
 expect(screen.getByLabelText('Observed starting point')).toHaveValue('not_assessed');
 expect(screen.getByLabelText('Assessment evidence, date and observations')).toHaveValue('');
 expect(screen.getByLabelText('Original practice task and what the learner should demonstrate')).toHaveValue('');
 expect(mock.rpc.mock.calls.filter(call=>call[0]==='add_unipathway_learning_task')).toHaveLength(0);
 fireEvent.change(screen.getByLabelText('Assessment evidence, date and observations'),{target:{value:diagnostic}});
 fireEvent.change(screen.getByLabelText('Original practice task and what the learner should demonstrate'),{target:{value:authored}});
 fireEvent.click(screen.getByRole('button',{name:'Assign reviewed activity'}));
 await screen.findByText(/1\. LO1 — Fractions/);
 const calls=mock.rpc.mock.calls.filter(call=>call[0]==='add_unipathway_learning_task');expect(calls).toHaveLength(1);
 expect(calls[0][1]).toMatchObject({p_plan:'plan',p_baseline:'not_assessed',p_diagnostic:diagnostic,p_skill:'LO1 — Fractions'});
 expect(calls[0][1].p_instruction).toContain('Objective reference: objective');expect(calls[0][1].p_instruction).toContain('Practice approach: Reinforcement');expect(calls[0][1].p_instruction).toContain(authored);
});
it('retains editable learner-specific entries on pre-write source validation failure',async()=>{
 await preparePractice();
 const evidence=screen.getByLabelText('Assessment evidence, date and observations'),activity=screen.getByLabelText('Original practice task and what the learner should demonstrate');
 fireEvent.change(evidence,{target:{value:diagnostic}});fireEvent.change(activity,{target:{value:authored}});
 mock.tables.unipathway_syllabus_objectives[0].objective_text='A different approved teaching objective after review.';
 fireEvent.click(screen.getByRole('button',{name:'Assign reviewed activity'}));
 await screen.findByText(/No task has been sent by this validation/);
 expect(evidence).toHaveValue(diagnostic);expect(activity).toHaveValue(authored);expect(activity).toBeEnabled();
 expect(mock.rpc.mock.calls.filter(call=>call[0]==='add_unipathway_learning_task')).toHaveLength(0);
});
