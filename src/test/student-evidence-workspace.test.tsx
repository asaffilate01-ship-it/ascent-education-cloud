import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import StudentStudyTools from '@/pages/student/StudentStudyTools';
import {studentToolEvidenceResponse} from '../../supabase/functions/_shared/unipathway-student-read-tools';
const state=vi.hoisted(()=>({session:vi.fn(),user:{id:'learner',tenantId:'centre',role:'student',roles:['student']}}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:state.user})}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{auth:{getSession:state.session}}}));
vi.mock('@/components/layout/DashboardLayout',()=>({default:({children}:{children:React.ReactNode})=><main>{children}</main>}));
const evidence=studentToolEvidenceResponse('list_my_coursework_deadlines',[
 {recordId:'brief-a',moduleId:'module-a',title:'Maths revision',dueAt:'2027-01-10T12:00:00Z',submissionCutoff:'2027-01-11T12:00:00Z'},
 {recordId:'brief-b',moduleId:'module-b',title:'English writing',dueAt:'2027-01-12T12:00:00Z',submissionCutoff:'2027-01-13T12:00:00Z'},
],'2026-12-05T12:00:00Z','Published deadlines.');
beforeEach(()=>{state.session.mockReset();state.session.mockResolvedValue({data:{session:{user:{id:'learner'},access_token:'synthetic'}},error:null});});
afterEach(()=>{cleanup();vi.unstubAllGlobals();vi.useRealTimers();});
const mount=()=>render(<MemoryRouter><StudentStudyTools/></MemoryRouter>);
it('filters only returned records and retains the matching authorised destination',async()=>{
 const fetcher=vi.fn().mockResolvedValue(new Response(JSON.stringify(evidence)));
 vi.stubGlobal('fetch',fetcher);mount();
 fireEvent.click(screen.getByRole('button',{name:'Retrieve coursework deadlines'}));
 await screen.findByText('Maths revision');
 fireEvent.change(screen.getByRole('searchbox',{name:'Search returned records'}),{target:{value:'writing English'}});
 expect(screen.queryByText('Maths revision')).toBeNull();
 expect(screen.getByRole('link',{name:'Open source workspace'})).toHaveAttribute('href','/student/assignments?module=module-b');
 expect(screen.getByText('Source: unipathway_assessment_briefs · brief-b')).toBeInTheDocument();
 expect(fetcher).toHaveBeenCalledTimes(1);
});
it('cancels a pending source check and ignores a late session response',async()=>{
 let finish!:(v:unknown)=>void;
 state.session.mockReturnValueOnce(new Promise(resolve=>{finish=resolve;}));
 const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);mount();
 fireEvent.click(screen.getByRole('button',{name:'Retrieve coursework deadlines'}));
 fireEvent.click(screen.getByRole('button',{name:'Cancel check'}));
 expect(screen.getByRole('alert')).toHaveTextContent('cancelled');
 expect(screen.getByRole('button',{name:'Retrieve coursework deadlines'})).toBeEnabled();
 await act(async()=>finish({data:{session:{user:{id:'learner'},access_token:'synthetic'}},error:null}));
 expect(fetcher).not.toHaveBeenCalled();
});
it('allows retry after a timed-out session check without accepting the previous response',async()=>{
 vi.useFakeTimers();
 let finish!:(v:unknown)=>void;
 state.session.mockReturnValueOnce(new Promise(resolve=>{finish=resolve;}));
 const fetcher=vi.fn().mockImplementation(()=>Promise.resolve(new Response(JSON.stringify(evidence))));vi.stubGlobal('fetch',fetcher);mount();
 fireEvent.click(screen.getByRole('button',{name:'Retrieve coursework deadlines'}));
 await act(async()=>{await vi.advanceTimersByTimeAsync(15000);});
 expect(screen.getByRole('alert')).toHaveTextContent('timed out');
 expect(screen.getByRole('button',{name:'Retrieve coursework deadlines'})).toBeEnabled();
 await act(async()=>finish({data:{session:{user:{id:'learner'},access_token:'synthetic'}},error:null}));
 expect(fetcher).not.toHaveBeenCalled();
 vi.useRealTimers();
 fireEvent.click(screen.getByRole('button',{name:'Retrieve coursework deadlines'}));
 await waitFor(()=>expect(screen.getByText('Maths revision')).toBeInTheDocument());
});

it('filters the snapshot by timing without hiding source links or fetching again',async()=>{
 const snapshot=studentToolEvidenceResponse('list_my_coursework_deadlines',[
  {recordId:'brief-urgent',moduleId:'module-urgent',title:'Urgent coursework',dueAt:'2027-01-10T09:00:00Z',submissionCutoff:'2027-01-10T11:00:00Z'},
  {recordId:'brief-planned',moduleId:'module-planned',title:'Planned coursework',dueAt:'2027-01-20T12:00:00Z',submissionCutoff:'2027-01-21T12:00:00Z'},
 ],'2027-01-10T10:00:00Z','Published deadlines.');
 const fetcher=vi.fn().mockResolvedValue(new Response(JSON.stringify(snapshot)));
 vi.stubGlobal('fetch',fetcher);mount();
 fireEvent.click(screen.getByRole('button',{name:'Retrieve coursework deadlines'}));
 await screen.findByText('Urgent coursework');
 fireEvent.change(screen.getByRole('combobox',{name:'Deadline review'}),{target:{value:'planned'}});
 expect(screen.queryByText('Urgent coursework')).toBeNull();
 expect(screen.getByText('Planned coursework')).toBeInTheDocument();
 expect(screen.getByRole('link',{name:'Open source workspace'})).toHaveAttribute('href','/student/assignments?module=module-planned');
 fireEvent.change(screen.getByRole('searchbox',{name:'Search returned records'}),{target:{value:'no match'}});
 fireEvent.click(screen.getByRole('button',{name:'Clear filters'}));
 expect(screen.getByText('Urgent coursework')).toBeInTheDocument();
 expect(screen.getByText('Planned coursework')).toBeInTheDocument();
 expect(fetcher).toHaveBeenCalledTimes(1);
});
