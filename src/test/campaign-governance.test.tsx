import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
const state=vi.hoisted(()=>({role:'marketing_officer',roles:['marketing_officer'],tenantId:'centre-a',from:vi.fn(),download:vi.fn()}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({loading:false,user:{id:'staff',tenantId:state.tenantId,role:state.role,roles:state.roles}})}));
vi.mock('@/components/layout/DashboardLayout',()=>({default:({title,children}:{title:string;children:React.ReactNode})=><main><h1>{title}</h1>{children}</main>}));
vi.mock('@/integrations/supabase/campaign-types',()=>({campaignClient:{from:state.from}}));
vi.mock('@/lib/downloadText',()=>({downloadText:state.download}));
import EmailCampaigns from '@/pages/marketing/EmailCampaigns';
afterEach(()=>{cleanup();vi.unstubAllEnvs();state.role='marketing_officer';state.roles=['marketing_officer'];state.tenantId='centre-a';vi.clearAllMocks()});
describe('campaign workspace release boundary',()=>{
 it('keeps backend untouched while allowing marketing staff to export a local draft',()=>{
  vi.stubEnv('VITE_UNIPATHWAY_CAMPAIGN_DRAFTS_ENABLED','false');
  render(<EmailCampaigns/>);
  expect(screen.getByRole('button',{name:'Save new revision'})).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Campaign name'),{target:{value:'Open day'}});
  fireEvent.change(screen.getByLabelText('Subject'),{target:{value:'Approved open day'}});
  fireEvent.change(screen.getByLabelText('Message body'),{target:{value:'Explore our approved courses.'}});
  fireEvent.click(screen.getByRole('button',{name:'Export local draft'}));
  expect(state.download).toHaveBeenCalledWith('unipathway-campaign-draft.txt',expect.stringContaining('NOT APPROVED FOR DISPATCH'));
  expect(state.from).not.toHaveBeenCalled();
  expect(screen.queryByRole('button',{name:/^Send/})).not.toBeInTheDocument();
 });
 it('does not read data on an incomplete institutional flag or unverified role',()=>{
  vi.stubEnv('VITE_UNIPATHWAY_CAMPAIGN_DRAFTS_ENABLED','true');vi.stubEnv('VITE_UNIPATHWAY_INSTITUTIONAL_AUTH_ENABLED','false');
  render(<EmailCampaigns/>);expect(state.from).not.toHaveBeenCalled();cleanup();
  state.roles=['student'];vi.stubEnv('VITE_UNIPATHWAY_INSTITUTIONAL_AUTH_ENABLED','true');
  render(<EmailCampaigns/>);expect(screen.getByRole('alert')).toHaveTextContent('An approved centre marketing or director account is required');expect(state.from).not.toHaveBeenCalled();
 });
 it('does not let a director create or send a campaign',()=>{
  state.role='centre_director';state.roles=['centre_director'];vi.stubEnv('VITE_UNIPATHWAY_CAMPAIGN_DRAFTS_ENABLED','false');
  render(<EmailCampaigns/>);expect(screen.queryByRole('button',{name:'Save new revision'})).not.toBeInTheDocument();expect(screen.queryByRole('button',{name:/^Send/})).not.toBeInTheDocument();expect(state.from).not.toHaveBeenCalled();
 });
});
it('prepares one webinar draft without overwriting edits or sending',()=>{
 vi.stubEnv('VITE_UNIPATHWAY_CAMPAIGN_DRAFTS_ENABLED','false');
 render(<EmailCampaigns webinar/>);
 const start=screen.getByRole('button',{name:'Start invitation draft'});
 fireEvent.click(start);
 expect((screen.getByLabelText('Message body') as HTMLTextAreaElement).value).toContain('Registration link');
 expect(start).toBeDisabled();
 expect(state.from).not.toHaveBeenCalled();
 expect(screen.queryByRole('button',{name:/^Send/})).toBeNull();
});
