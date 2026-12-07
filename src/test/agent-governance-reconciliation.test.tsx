import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import AgentGovernanceWorkspace from '@/pages/agent/AgentGovernanceWorkspace';

const mock=vi.hoisted(()=>({rpc:vi.fn(),user:{id:'00000000-0000-4000-8000-000000000001',tenantId:'00000000-0000-4000-8000-000000000002',role:'finance_officer',roles:['finance_officer']},loading:false}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>mock}));
vi.mock('@/lib/db',()=>({db:{rpc:mock.rpc}}));
vi.mock('@/components/layout/DashboardLayout',()=>({default:({children}:{children:React.ReactNode})=><main>{children}</main>}));
const candidate={id:'00000000-0000-4000-8000-000000000003',student_name:'Fictional learner',programme:'IELTS preparation',agent_id:'00000000-0000-4000-8000-000000000004',enrolled_verified:true,contract_ready:true,attribution_locked:false};
const other={...candidate,id:'00000000-0000-4000-8000-000000000005',student_name:'Second fictional learner',programme:'Tech preparation'};
const result=()=>({data:{tenant:mock.user.tenantId,actor:mock.user.id,enabled:true,candidates:[candidate,other]},error:null});
const mount=()=>render(<MemoryRouter><AgentGovernanceWorkspace/></MemoryRouter>);
beforeEach(()=>{
 mock.rpc.mockReset();
 mock.loading=false;
 mock.rpc.mockImplementation(async(fn:string)=>fn==='get_uni_agent_commission_candidates'?result():{data:'unverified receipt',error:null});
 vi.spyOn(window,'confirm').mockReturnValue(true);
});
afterEach(()=>{cleanup();vi.restoreAllMocks();});

describe('commission governance interface',()=>{
 it('filters the returned records locally without issuing a new RPC',async()=>{
  mount();
  await screen.findByText('Fictional learner');
  const before=mock.rpc.mock.calls.length;
  fireEvent.change(screen.getByLabelText('Find a commission candidate'),{target:{value:'IELTS'}});
  expect(screen.getByText('Fictional learner')).toBeInTheDocument();
  expect(screen.queryByText('Second fictional learner')).toBeNull();
  expect(mock.rpc).toHaveBeenCalledTimes(before);
 });
 it('pauses further decisions after an invalid receipt until records are reconciled',async()=>{
  mount();
  await screen.findByText('Fictional learner');
  await waitFor(()=>expect(screen.getAllByRole('button',{name:'Lock referral attribution'})[0]).toBeEnabled());
  fireEvent.click(screen.getAllByRole('button',{name:'Lock referral attribution'})[0]);
  await screen.findByText(/Further decisions are paused/);
  await waitFor(()=>expect(screen.getByRole('button',{name:'Confirm reconciliation'})).toBeEnabled());
  expect(screen.getAllByRole('button',{name:'Lock referral attribution'}).every(button=>button.hasAttribute('disabled'))).toBe(true);
  expect(mock.rpc.mock.calls.filter(([fn])=>fn==='lock_uni_agent_fee_attribution')).toHaveLength(1);
  fireEvent.click(screen.getByRole('button',{name:'Confirm reconciliation'}));
  await waitFor(()=>expect(screen.getAllByRole('button',{name:'Lock referral attribution'})[0]).toBeEnabled());
 });
 it('rejects records from a different centre and presents no finance action',async()=>{
  mock.rpc.mockResolvedValue({data:{...result().data,tenant:'different centre'},error:null});
  mount();
  await screen.findByText(/Finance prerequisites could not be verified/);
  expect(screen.queryByRole('button',{name:'Lock referral attribution'})).toBeNull();
 });
});
