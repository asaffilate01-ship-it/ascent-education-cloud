import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import CohortPracticeDesk from '@/components/tuition/CohortPracticeDesk';
import type {CohortPracticeBatch,CohortPracticeInput,CohortPracticeProgress} from '@/lib/learning/cohortPractice';
import type {PracticeApproach,TeachingObjective} from '@/lib/learning/sharedTeachingObjectives';
import type {UserRole} from '@/types/platform';

const mock=vi.hoisted(()=>({
 user:{id:'tutor',tenantId:'centre',role:'lecturer' as UserRole,roles:['lecturer'] as UserRole[]},
 loading:false,prepare:vi.fn(),run:vi.fn(),acquire:vi.fn(),release:vi.fn(),current:vi.fn(),complete:vi.fn(),
}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:mock.user,loading:mock.loading})}));
vi.mock('@/lib/learning/cohortPractice',()=>({maxCohortPracticeLearners:50,prepareCohortPracticeBatch:mock.prepare,runCohortPracticeBatch:mock.run}));
vi.mock('@/components/learning/ReviewedObjectivePicker',()=>({default:({onApply,disabled}:{onApply:(entry:TeachingObjective,approach:PracticeApproach)=>void;disabled:boolean})=><button type="button" disabled={disabled} onClick={()=>onApply(objective,'guided')}>Use reviewed test objective</button>}));

const objective:TeachingObjective={
 syllabus:{id:'syllabus',tenant_id:'centre',module_id:'maths',awarding_body:'Example board',examination:'Grade 10',subject:'Mathematics',specification_version:'2026 v1',course_delivery_status:'approved_for_tuition',curriculum_reviewed_by:'reviewer',curriculum_reviewed_at:'2026-11-01T10:00:00Z'},
 objective:{id:'objective',tenant_id:'centre',syllabus_id:'syllabus',objective_code:'M1',objective_text:'Explain equivalent fractions and demonstrate each reasoning step.',topic:'Equivalent fractions',display_order:1,requires_supervised_practical:false},
};
const modules=[{id:'maths',tenant_id:'centre',lecturer_id:'tutor',title:'Mathematics'}];
const roster=[
 {module_id:'maths',module_title:'Mathematics',student_id:'a',student_name:'Aisha Khan'},
 {module_id:'maths',module_title:'Mathematics',student_id:'b',student_name:'Hamza Ali'},
 {module_id:'maths',module_title:'Mathematics',student_id:'c',student_name:'Bilal Ahmed'},
];
const plans=roster.slice(0,2).map(r=>({id:'plan-'+r.student_id,module_id:'maths',student_id:r.student_id,goal:'Explain equivalent fractions independently'}));
const props={modules,roster,plans,initialModule:'maths',acquire:mock.acquire,release:mock.release,current:mock.current,onComplete:mock.complete};
const activity='Explain why 2/4 and 3/6 are equivalent using a diagram, then solve 4/8 independently.';
function testBatch(input:CohortPracticeInput):CohortPracticeBatch{
 return Object.freeze({actorId:input.actor.id,tenantId:'centre',moduleId:'maths',moduleTitle:'Mathematics',objective:input.objective,assignments:input.learners.map((row,index)=>{
  const plan=plans.find(p=>p.id===row.planId)!;
  return Object.freeze({requestId:'request-'+index,planId:row.planId,studentId:plan.student_id,studentName:roster.find(r=>r.student_id===plan.student_id)!.student_name,approach:row.approach,skill:'M1 — Equivalent fractions',baseline:row.baseline,diagnostic:row.diagnostic,instruction:'Shared curriculum reference: Example board\nTutor-assigned activity:\n'+input.activities[row.approach]});
 })});
}
beforeEach(()=>{
 mock.user={id:'tutor',tenantId:'centre',role:'lecturer',roles:['lecturer']};mock.loading=false;
 mock.prepare.mockReset().mockImplementation(testBatch);mock.run.mockReset();
 mock.acquire.mockReset().mockReturnValue(true);mock.release.mockReset();mock.current.mockReset().mockReturnValue(true);mock.complete.mockReset();
});
afterEach(cleanup);
function openPreparation(){
 fireEvent.click(screen.getByRole('button',{name:'Prepare cohort practice'}));
 fireEvent.click(screen.getByRole('button',{name:'Use reviewed test objective'}));
 fireEvent.change(screen.getByLabelText('Guided application activity',{exact:true}),{target:{value:activity}});
}
function selectLearner(name:string,diagnostic:string){
 fireEvent.click(screen.getByRole('checkbox',{name:'Select '+name}));
 fireEvent.change(screen.getByLabelText('Task or question presented for '+name),{target:{value:'Explain equivalent fractions using a diagram.'}});
 fireEvent.change(screen.getByLabelText('Learner response / demonstrated work for '+name),{target:{value:diagnostic}});
}
function prepareTwo(){
 openPreparation();
 selectLearner('Aisha Khan','Explained halves accurately; required a visual hint for sixths.');
 selectLearner('Hamza Ali','Converted simple fractions accurately without a prompt.');
 fireEvent.change(screen.getByLabelText('Observed starting point for Aisha Khan'),{target:{value:'with_hints'}});
 fireEvent.change(screen.getByLabelText('Observed starting point for Hamza Ali'),{target:{value:'independent'}});
 fireEvent.click(screen.getByRole('button',{name:'Review individual assignments'}));
}
function rows(batch:CohortPracticeBatch,statuses:CohortPracticeProgress['status'][],attempted=false):CohortPracticeProgress[]{
 return batch.assignments.map((a,index)=>({requestId:a.requestId,status:statuses[index],writeAttempted:attempted}));
}

describe('reviewed cohort practice preparation',()=>{
 it('starts collapsed and preserves selected individual diagnostics through roster filtering',()=>{
  render(<CohortPracticeDesk {...props}/>);
  expect(screen.queryByLabelText('Practice module')).toBeNull();
  openPreparation();
  expect(screen.getByRole('button',{name:'Review individual assignments'})).toBeDisabled();
  expect(screen.getByRole('checkbox',{name:'Select Bilal Ahmed'})).toBeDisabled();
  selectLearner('Aisha Khan','Needed a diagram to compare fractions with different denominators.');
  fireEvent.change(screen.getByLabelText('Find learner for cohort practice'),{target:{value:'Hamza'}});
  expect(screen.queryByRole('checkbox',{name:'Select Aisha Khan'})).toBeNull();
  expect(screen.getByLabelText('Learner response / demonstrated work for Aisha Khan')).toHaveValue('Needed a diagram to compare fractions with different denominators.');
  expect(screen.getByLabelText('Observed starting point for Aisha Khan')).toHaveValue('not_assessed');
  fireEvent.change(screen.getByLabelText('Practice approach for Aisha Khan'),{target:{value:'reinforcement'}});
  expect(screen.getByLabelText('Reinforcement activity',{exact:true})).toHaveValue('');
  expect(mock.run).not.toHaveBeenCalled();
 });
 it('reviews exact distinct diagnostics and activities, then permits editing before any write',()=>{
  render(<CohortPracticeDesk {...props}/>);prepareTwo();
  const review=screen.getByRole('region',{name:'Review cohort assignments'});
  expect(within(review).getByRole('article',{name:'Assignment for Aisha Khan'})).toHaveTextContent('Explained halves accurately; required a visual hint for sixths.');
  expect(within(review).getByRole('article',{name:'Assignment for Hamza Ali'})).toHaveTextContent('Converted simple fractions accurately without a prompt.');
  expect(review).toHaveTextContent(activity);
  expect(mock.acquire).toHaveBeenCalledTimes(1);expect(mock.run).not.toHaveBeenCalled();
  fireEvent.click(within(review).getByRole('button',{name:'Back to editing'}));
  expect(mock.release).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText('Guided application activity',{exact:true})).toHaveValue(activity);
  expect(screen.getByLabelText('Observed starting point for Aisha Khan')).toHaveValue('with_hints');
 });
 it('retains the immutable batch and lease after an uncertain write, resumes exact references and finishes only when all are confirmed',async()=>{
  mock.run.mockImplementationOnce(async(batch:CohortPracticeBatch,_actor:unknown,_current:unknown,onProgress:(p:CohortPracticeProgress[])=>void)=>{
   const result=rows(batch,['confirmed','uncertain'],true);onProgress(result);return result;
  }).mockImplementationOnce(async(batch:CohortPracticeBatch,_actor:unknown,_current:unknown,onProgress:(p:CohortPracticeProgress[])=>void)=>{
   const result=rows(batch,['confirmed','confirmed']);onProgress(result);return result;
  });
  const view=render(<CohortPracticeDesk {...props}/>);prepareTwo();
  // The parent's shared lock becomes true after this component acquires it.
  view.rerender(<CohortPracticeDesk {...props} disabled/>);
  fireEvent.click(screen.getByRole('button',{name:'Confirm and assign practice'}));
  await screen.findByText('1 of 2 assignments confirmed');
  expect(screen.queryByRole('button',{name:'Finish confirmed batch'})).toBeNull();
  expect(screen.queryByRole('button',{name:'Back to editing'})).toBeNull();
  expect(screen.queryByRole('button',{name:'Finish confirmed assignments only'})).toBeNull();
  expect(mock.release).not.toHaveBeenCalled();expect(mock.complete).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'Resume remaining assignments'}));
  await screen.findByRole('heading',{name:'All individual assignments confirmed'});
  expect(mock.run.mock.calls[1][0]).toBe(mock.run.mock.calls[0][0]);
  expect(mock.prepare).toHaveBeenCalledTimes(1);
  expect(mock.release).not.toHaveBeenCalled();expect(mock.complete).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'Finish confirmed batch'}));
  expect(mock.release).toHaveBeenCalledTimes(1);expect(mock.complete).toHaveBeenCalledTimes(1);
 });
 it('allows correction after a blocked preflight when no assignment was sent or found',async()=>{
  mock.run.mockImplementation(async(batch:CohortPracticeBatch,_actor:unknown,_current:unknown,onProgress:(p:CohortPracticeProgress[])=>void)=>{
   const result=rows(batch,['uncertain','pending']).map(r=>({...r,message:'Refresh the reviewed curriculum before assigning practice.'}));onProgress(result);return result;
  });
  render(<CohortPracticeDesk {...props}/>);prepareTwo();
  fireEvent.click(screen.getByRole('button',{name:'Confirm and assign practice'}));
  await screen.findByRole('button',{name:'Resume remaining assignments'});
  fireEvent.click(screen.getByRole('button',{name:'Back to editing'}));
  expect(mock.release).toHaveBeenCalledTimes(1);expect(mock.complete).not.toHaveBeenCalled();
  expect(screen.getByLabelText('Learner response / demonstrated work for Hamza Ali')).toHaveValue('Converted simple fractions accurately without a prompt.');
 });
 it('requires explicit confirmation to finish only saved assignments when all remaining learners were never sent',async()=>{
  mock.run.mockImplementation(async(batch:CohortPracticeBatch,_actor:unknown,_current:unknown,onProgress:(p:CohortPracticeProgress[])=>void)=>{
   const result=rows(batch,['confirmed','uncertain']).map((row,index)=>({...row,writeAttempted:index===0,message:index===1?'The curriculum changed before this activity was sent.':undefined}));onProgress(result);return result;
  });
  render(<CohortPracticeDesk {...props}/>);prepareTwo();
  fireEvent.click(screen.getByRole('button',{name:'Confirm and assign practice'}));
  fireEvent.click(await screen.findByRole('button',{name:'Finish confirmed assignments only'}));
  const confirmation=screen.getByRole('group',{name:'Finish confirmed assignments only'});
  expect(confirmation).toHaveTextContent('The remaining 1 learner has no activity sent');
  expect(mock.release).not.toHaveBeenCalled();expect(mock.complete).not.toHaveBeenCalled();
  fireEvent.click(within(confirmation).getByRole('button',{name:'Keep reviewing'}));
  expect(screen.queryByRole('group',{name:'Finish confirmed assignments only'})).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Finish confirmed assignments only'}));
  fireEvent.click(within(screen.getByRole('group',{name:'Finish confirmed assignments only'})).getByRole('button',{name:'Finish 1 confirmed assignment'}));
  expect(mock.release).toHaveBeenCalledTimes(1);expect(mock.complete).toHaveBeenCalledTimes(1);
  expect(mock.run).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('heading',{name:'All individual assignments confirmed'})).toBeNull();
 });
 it('never offers a partial finish while any unresolved request may have reached the server, including after retry',async()=>{
  mock.run.mockImplementationOnce(async(batch:CohortPracticeBatch,_actor:unknown,_current:unknown,onProgress:(p:CohortPracticeProgress[])=>void)=>{
   const result=rows(batch,['confirmed','uncertain'],true);onProgress(result);return result;
  }).mockImplementationOnce(async(batch:CohortPracticeBatch,_actor:unknown,_current:unknown,onProgress:(p:CohortPracticeProgress[])=>void)=>{
   // Even a later snapshot that omits writeAttempted cannot erase local
   // knowledge that the unresolved UUID was already sent.
   const result=rows(batch,['confirmed','uncertain']);onProgress(result);return result;
  });
  render(<CohortPracticeDesk {...props}/>);prepareTwo();
  fireEvent.click(screen.getByRole('button',{name:'Confirm and assign practice'}));
  await screen.findByRole('button',{name:'Resume remaining assignments'});
  expect(screen.queryByRole('button',{name:'Finish confirmed assignments only'})).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Resume remaining assignments'}));
  await screen.findByRole('button',{name:'Resume remaining assignments'});
  expect(screen.queryByRole('button',{name:'Finish confirmed assignments only'})).toBeNull();
  expect(mock.release).not.toHaveBeenCalled();expect(mock.complete).not.toHaveBeenCalled();
 });
 it('blocks duplicate clicks while a request is pending and does not announce success from a rejected operation',async()=>{
  let reject:(reason:Error)=>void=()=>{};
  mock.run.mockImplementation((batch:CohortPracticeBatch,_actor:unknown,_current:unknown,onProgress:(p:CohortPracticeProgress[])=>void)=>{
   onProgress(rows(batch,['pending','pending'],true));
   return new Promise((_resolve,fail)=>{reject=fail;});
  });
  render(<CohortPracticeDesk {...props}/>);prepareTwo();
  const confirm=screen.getByRole('button',{name:'Confirm and assign practice'});
  fireEvent.click(confirm);fireEvent.click(confirm);
  expect(mock.run).toHaveBeenCalledTimes(1);expect(screen.getByRole('button',{name:'Checking assignments…'})).toBeDisabled();
  await act(async()=>reject(Error('Network interrupted')));
  expect(await screen.findByRole('alert')).toHaveTextContent('could not be fully confirmed');
  expect(screen.queryByRole('heading',{name:'All individual assignments confirmed'})).toBeNull();
  expect(screen.queryByRole('button',{name:'Back to editing'})).toBeNull();
  expect(mock.release).not.toHaveBeenCalled();
 });
 it('keeps inputs and avoids taking a lease when review validation fails',()=>{
  mock.prepare.mockImplementation(()=>{throw Error('Record diagnostic evidence for Aisha Khan.');});
  render(<CohortPracticeDesk {...props}/>);prepareTwo();
  expect(screen.getByRole('alert')).toHaveTextContent('Record diagnostic evidence for Aisha Khan.');
  expect(screen.getByLabelText('Guided application activity',{exact:true})).toHaveValue(activity);
  expect(mock.acquire).not.toHaveBeenCalled();expect(mock.run).not.toHaveBeenCalled();
 });
 it('releases its own lease and removes learner details when the active role changes',()=>{
  const view=render(<CohortPracticeDesk {...props}/>);prepareTwo();
  mock.user={...mock.user,role:'student',roles:['lecturer','student']};
  view.rerender(<CohortPracticeDesk {...props}/>);
  expect(screen.queryByRole('region',{name:'Cohort practice preparation'})).toBeNull();
  expect(mock.release).toHaveBeenCalledTimes(1);expect(mock.complete).not.toHaveBeenCalled();
 });
});
