import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import AgentNetworkWorkspace from '@/pages/agent/AgentNetworkWorkspace';
import CaseFiles from '@/pages/CaseFiles';
import RoleDirectory from '@/components/layout/RoleDirectory';
const session=vi.hoisted(()=>({user:{id:'actor',tenantId:'tenant',role:'admissions_admin',roles:['admissions_admin'],email:'admin@example.invalid'},rpc:vi.fn()}));
vi.mock('@/contexts/AuthContext',()=>({ROLE_HOME:{admissions_admin:'/admissions'},ROLE_LABELS:{admissions_admin:'Admissions Admin'},useAuth:()=>session}));
vi.mock('@/lib/db',()=>({db:{rpc:session.rpc}}));
vi.mock('@/components/layout/DashboardLayout',()=>({default:({children}:{children:React.ReactNode})=><div>{children}</div>}));
vi.mock('@/components/auth/RecruitmentVerification',()=>({default:({children}:{children:React.ReactNode})=><div>{children}</div>}));
afterEach(()=>{cleanup();session.rpc.mockReset();session.user.roles=['admissions_admin']});
it('recovers from an inactive referral gate without a referral array',async()=>{
 session.rpc.mockResolvedValue({data:{tenant:'tenant',actor:'actor',role:'admissions_admin',enabled:false}});
 render(<MemoryRouter initialEntries={['/admissions/agent-referrals']}><AgentNetworkWorkspace/></MemoryRouter>);
 expect(await screen.findByText(/Recruitment network is not activated/)).toBeVisible();
 expect(screen.getByText('Admissions pipeline')).toHaveAttribute('href','/admissions/applications');
 expect(session.rpc).toHaveBeenCalledTimes(1);
});
it('keeps role discovery separate from permissions',()=>{
 render(<MemoryRouter><RoleDirectory/></MemoryRouter>);
 fireEvent.click(screen.getByText(/Dashboard directory/));
 expect(screen.getAllByRole('listitem')).toHaveLength(21);
 expect(screen.getAllByRole('link')).toHaveLength(1);
 fireEvent.click(screen.getByLabelText('My roles only'));
 expect(screen.getAllByRole('listitem')).toHaveLength(1);
});
it('blocks dormant roles without reading case data',()=>{
 session.user.roles=['student'];
 render(<MemoryRouter><CaseFiles/></MemoryRouter>);
 expect(screen.getByRole('alert')).toBeVisible();
 expect(session.rpc).not.toHaveBeenCalled();
});
it('opens private case records and cannot queue mail without sender approval',async()=>{
 session.rpc.mockResolvedValueOnce({data:{files:[{id:'file',record_id:'id',kind:'student',title:'Test file',updated:new Date().toISOString()}],tasks:[]}})
 .mockResolvedValueOnce({data:{file:'file',messages:[],outbox:[],tasks:[],events:[],sender:null}});
 render(<MemoryRouter><CaseFiles/></MemoryRouter>);
 fireEvent.click(await screen.findByText('Test file'));
 fireEvent.click(await screen.findByText('Write email'));
 expect(screen.getByText(/Sending is disabled/)).toBeVisible();
 expect(screen.queryByText(/Confirm and queue/)).toBeNull();
});
it('shows an empty verified review queue separately from disabled access', async()=>{
 session.rpc.mockResolvedValue({data:{tenant:'tenant',actor:'actor',role:'admissions_admin',enabled:true,referralsOnly:true,entries:[],referrals:[],expenses:[],recommendations:[]}});
 render(<MemoryRouter initialEntries={['/admissions/agent-referrals']}><AgentNetworkWorkspace/></MemoryRouter>);
 expect(await screen.findByText(/No referrals match/)).toBeVisible();
 expect(screen.queryByText(/not activated/)).toBeNull();
});
