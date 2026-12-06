import {afterEach,it,vi,expect} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import LearningPlans from '@/pages/tuition/LearningPlans';
const mock=vi.hoisted(()=>({rpc:vi.fn(),secondPlan:false}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:{id:'student',tenantId:'centre',role:'student',roles:['student']}})}));
vi.mock('@/components/layout/DashboardLayout',()=>({default:({children}:{children:React.ReactNode})=><main>{children}</main>}));
vi.mock('@/components/assessment/ModuleJourney',()=>({default:()=>null}));
vi.mock('@/lib/db',()=>({db:{rpc:mock.rpc,from:(table:string)=>{const rows:Record<string,unknown[]>={modules:[{id:'module',title:'Maths',tenant_id:'centre',lecturer_id:'tutor'}],unipathway_learning_plans:[{id:'plan',module_id:'module',student_id:'student',goal:'Understand equivalent fractions'}],unipathway_learning_tasks:[{id:'task',plan_id:'plan',position:1,skill:'Fractions',baseline:'needs_support',diagnostic_evidence:'Observed in tutor assessment',instruction:'Explain why two quarters equal one half.'}],unipathway_learning_attempts:[]};if(mock.secondPlan){rows.modules.push({id:'module-two',title:'Statistics',tenant_id:'centre',lecturer_id:'tutor'});rows.unipathway_learning_plans.push({id:'plan-two',module_id:'module-two',student_id:'student',goal:'Explain basic probability'});rows.unipathway_learning_tasks.push({id:'task-two',plan_id:'plan-two',position:1,skill:'Probability',baseline:'not_assessed',diagnostic_evidence:'Recorded initial class observation',instruction:'Explain the probability of a single event.'});}const filters:Record<string,unknown>={};const q={select:()=>q,eq:(key:string,value:unknown)=>{filters[key]=value;return q;},in:(key:string,value:unknown[])=>{filters[key]=value;return q;},order:()=>q,limit:async()=>({data:(rows[table]||[]).filter(value=>Object.entries(filters).every(([key,filter])=>Array.isArray(filter)?filter.includes((value as Record<string,unknown>)[key]):filter===(value as Record<string,unknown>)[key]))}),range:async()=>({data:(rows[table]||[]).filter(value=>Object.entries(filters).every(([key,filter])=>Array.isArray(filter)?filter.includes((value as Record<string,unknown>)[key]):filter===(value as Record<string,unknown>)[key]))})};return q;}}}));
afterEach(()=>{cleanup();mock.secondPlan=false;vi.restoreAllMocks();vi.clearAllMocks();});
it('preserves learner work and the idempotency key after an uncertain submission',async()=>{
 mock.rpc.mockImplementation(async(name:string)=>name==='submit_unipathway_learning_attempt'?{error:{message:'Network interrupted'}}:{data:[]});
 render(<MemoryRouter><LearningPlans/></MemoryRouter>);
 const answer=await screen.findByLabelText('Your working and explanation');
 fireEvent.change(answer,{target:{value:'Two quarters make half of the same whole.'}});
 fireEvent.click(screen.getByText('Send work or request help'));
 await screen.findByRole('alert');
 expect(answer).toHaveValue('Two quarters make half of the same whole.');
 expect(answer).toBeDisabled();
 expect(screen.getByRole('button',{name:'Refresh learning plans'})).toBeDisabled();
 expect(screen.getByLabelText('Learning plan')).toBeDisabled();
 fireEvent.click(screen.getByRole('button',{name:'Check recorded status'}));
 await screen.findByText(/No matching receipt is visible yet/);
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='submit_unipathway_learning_attempt')).toHaveLength(1);
 fireEvent.click(screen.getByRole('button',{name:'Retry same request'}));
 await waitFor(()=>expect(mock.rpc.mock.calls.filter(c=>c[0]==='submit_unipathway_learning_attempt')).toHaveLength(2));
 const calls=mock.rpc.mock.calls.filter(c=>c[0]==='submit_unipathway_learning_attempt');
 expect(calls[0][1]).toEqual(calls[1][1]);
 expect(calls[0][1].p_id).toMatch(/^[0-9a-f-]{36}$/);
 expect(screen.queryByText('Confirm teaching review')).toBeNull();
 expect(screen.queryByText('Create or open plan')).toBeNull();
});

it('opens the exact activity in another verified personal plan from the revision desk',async()=>{
 mock.secondPlan=true;mock.rpc.mockResolvedValue({data:[],error:null});
 vi.spyOn(window,'confirm').mockReturnValue(true);
 render(<MemoryRouter><LearningPlans/></MemoryRouter>);
 const open=await screen.findByRole('button',{name:'Open practice record for Probability'});
 fireEvent.click(open);
 await screen.findByText('1. Probability');
 expect(screen.getByLabelText('Learning plan')).toHaveValue('plan-two');
 await waitFor(()=>expect(document.activeElement).toBe(document.getElementById('learning-activity-task-two')));
 expect(screen.queryByText('1. Fractions')).toBeNull();
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='submit_unipathway_learning_attempt')).toHaveLength(0);
});

it('honours a scoped direct practice link and focuses the exact activity',async()=>{
 mock.secondPlan=true;mock.rpc.mockResolvedValue({data:[],error:null});
 render(<MemoryRouter initialEntries={['/student/learning-plan?module=module-two&plan=plan-two&task=task-two']}><LearningPlans/></MemoryRouter>);
 await screen.findByText('1. Probability');
 expect(screen.getByLabelText('Learning plan')).toHaveValue('plan-two');
 await waitFor(()=>expect(document.activeElement).toBe(document.getElementById('learning-activity-task-two')));
 expect(screen.queryByText('1. Fractions')).toBeNull();
 expect(mock.rpc.mock.calls.filter(c=>c[0]==='submit_unipathway_learning_attempt')).toHaveLength(0);
});

it('keeps an unavailable direct reference distinct and requires explicit recovery',async()=>{
 mock.rpc.mockResolvedValue({data:[],error:null});
 render(<MemoryRouter initialEntries={['/student/learning-plan?module=module&plan=foreign&task=task']}><LearningPlans/></MemoryRouter>);
 await screen.findByRole('alert');
 expect(screen.getByLabelText('Learning plan')).toHaveValue('');
 expect(screen.queryByLabelText('Your working and explanation')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Show available learning plans'}));
 await screen.findByLabelText('Your working and explanation');
 expect(screen.getByLabelText('Learning plan')).toHaveValue('plan');
 expect(screen.queryByRole('alert')).toBeNull();
});
