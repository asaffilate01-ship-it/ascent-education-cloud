import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import WorkforceEvidencePanel from '@/components/progression/WorkforceEvidencePanel';
import type {WorkforceProject,ProjectScope} from '@/lib/workforceProjectRegister';
const mocks=vi.hoisted(()=>({rpc:vi.fn()}));
vi.mock('@/lib/db',()=>({db:{rpc:mocks.rpc}}));
const project:WorkforceProject={id:'00000000-0000-4000-8000-000000000003',title:'Synthetic project',organisation_label:'Synthetic organisation',sector:'technology',funding_route:'unconfirmed',learner_target:25,teaching_weeks:8,weekly_hours:3,completion_target:80,stage:'scoping',revision:2,updated_at:'2026-12-09T08:00:00Z'};
const scope:ProjectScope={tenant:'centre-a',actor:'director-a',role:'centre_director'};
const response=(s:ProjectScope=scope)=>({version:'unipathway-workforce-evidence-v1',...s,project:project.id,project_revision:project.revision,evaluated_on:'2026-12-09',enabled:true,items:[]});
beforeEach(()=>mocks.rpc.mockReset());
afterEach(cleanup);
describe('workforce evidence panel',()=>{
 it('loads only on explicit request and shows recorded rather than assumed evidence',async()=>{
  mocks.rpc.mockResolvedValue({data:response(),error:null});
  render(<WorkforceEvidencePanel scope={scope} project={project}/>);
  expect(mocks.rpc).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'Refresh evidence'}));
  await screen.findByText('0 of 7 current-stage reviews recorded');
  expect(mocks.rpc).toHaveBeenCalledWith('get_uni_workforce_evidence',{p_tenant:scope.tenant,p_role:scope.role,p_project:project.id});
  expect(screen.getAllByText('Not recorded')).toHaveLength(7);
 });
 it('keeps admissions read-only and suppresses all controls on a foreign receipt',async()=>{
  const admissions:ProjectScope={...scope,role:'admissions_admin'};
  mocks.rpc.mockResolvedValueOnce({data:response(admissions),error:null}).mockResolvedValueOnce({data:{...response(admissions),project:'foreign'},error:null});
  render(<WorkforceEvidencePanel scope={admissions} project={project}/>);
  fireEvent.click(screen.getByRole('button',{name:'Refresh evidence'}));
  await screen.findByText('0 of 7 current-stage reviews recorded');
  expect(screen.queryByRole('button',{name:'Review skills demand'})).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Refresh evidence'}));
  await screen.findByRole('alert');
  expect(screen.queryByText('0 of 7 current-stage reviews recorded')).not.toBeInTheDocument();
 });
 it('requires evidence and an exact next revision before reporting success',async()=>{
  mocks.rpc.mockResolvedValueOnce({data:response(),error:null}).mockResolvedValueOnce({data:{project:project.id,project_revision:project.revision,evidence_kind:'demand',revision:99,state:'reviewed',valid_until:'2026-12-09'},error:null});
  render(<WorkforceEvidencePanel scope={scope} project={project}/>);
  fireEvent.click(screen.getByRole('button',{name:'Refresh evidence'}));await screen.findByText('0 of 7 current-stage reviews recorded');
  fireEvent.click(screen.getByRole('button',{name:'Review skills demand'}));
  expect(screen.getByRole('button',{name:'Confirm evidence review'})).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Private evidence reference'),{target:{value:'Reviewed source reference'}});
  fireEvent.click(screen.getByRole('button',{name:'Confirm evidence review'}));
  await waitFor(()=>expect(screen.getByRole('alert')).toHaveTextContent('receipt could not be confirmed'));
  expect(screen.queryByText('Evidence review recorded. This is not a funding, contract or delivery approval.')).not.toBeInTheDocument();
 });
});
