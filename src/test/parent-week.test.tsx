import {MemoryRouter,useLocation,useNavigate} from 'react-router-dom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {cleanup,render,screen,fireEvent,waitFor} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import ParentWeeklyOverview from '@/components/guardian/ParentWeeklyOverview';
import {guardianWeek,inGuardianWeek} from '@/lib/guardianWeek';
const {rpc}=vi.hoisted(()=>({rpc:vi.fn()}));
vi.mock('@/lib/db',()=>({db:{rpc}}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:{id:'parent',tenantId:'centre'}})}));
afterEach(()=>{cleanup();vi.clearAllMocks();});
const child=(id:string,name:string)=>({id,student_name:name,attendance_shared:false,schedule_shared:false,communication_shared:false,attendance:[],schedule:[]});
function HistoryControls(){const location=useLocation(),navigate=useNavigate();return <><output data-testid="location">{location.pathname+location.search+location.hash}</output><button onClick={()=>navigate(-1)}>Back</button><button onClick={()=>navigate(1)}>Forward</button></>;}
function show(path='/parent?learner=b'){render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><MemoryRouter initialEntries={[path]}><ParentWeeklyOverview/><HistoryControls/></MemoryRouter></QueryClientProvider>);}
it('retains the selected child in next actions and does not invent unshared attendance',async()=>{rpc.mockResolvedValue({data:[child('a','Ayesha'),child('b','Bilal')],error:null});show();await screen.findByRole('combobox');expect(screen.getByRole('combobox')).toHaveValue('b');expect(screen.getByRole('link',{name:'Open learning plan'})).toHaveAttribute('href','/parent/learning?learner=b');expect(screen.getByText('Attendance sharing is not enabled.')).toBeInTheDocument();fireEvent.change(screen.getByRole('combobox'),{target:{value:'a'}});expect(screen.getByRole('link',{name:'Open learning plan'})).toHaveAttribute('href','/parent/learning?learner=a');});
it('withdraws previously shared child records when revalidation fails',async()=>{let failed=false;rpc.mockImplementation(name=>Promise.resolve(failed?{error:{message:'revoked'}}:name==='get_unipathway_guardian_activity'?{data:[child('b','Bilal')]}:{data:[]}));show();await screen.findByRole('combobox');failed=true;fireEvent.click(screen.getByText('Refresh week'));await screen.findByText('Attendance and class updates could not be verified. Refresh to retry.');expect(screen.queryByRole('combobox')).toBeNull();expect(screen.queryByText(/0 recorded marks/)).toBeNull();});
it('uses Monday midnight in Pakistan for the weekly boundary',()=>{const w=guardianWeek(new Date('2026-10-25T20:00:00Z'));expect(w).toEqual({from:'2026-10-26',until:'2026-11-02'});expect(inGuardianWeek('2026-10-25T19:00:00Z',w)).toBe(true);expect(inGuardianWeek('2026-11-01T19:00:00Z',w)).toBe(false);});
it('does not substitute another learner for an unavailable requested link',async()=>{
 const week=guardianWeek();
 const available={...child('a','Ayesha'),schedule_shared:true,schedule:[{title:'Ayesha private class',starts_at:week.from+'T10:00:00+05:00',ends_at:week.from+'T11:00:00+05:00',status:'scheduled'}]};
 rpc.mockImplementation(name=>Promise.resolve({data:name==='get_unipathway_guardian_activity'?[available]:[],error:null}));
 show('/parent?learner=unavailable');
 await screen.findByText('The requested learner could not be verified. Choose a linked learner or refresh the shared records.');
 expect(screen.queryByText('Ayesha private class')).toBeNull();
 expect(screen.queryByRole('link',{name:'Open learning plan'})).toBeNull();
 fireEvent.change(screen.getByRole('combobox',{name:'Child'}),{target:{value:'a'}});
 expect(screen.getByText('Ayesha private class')).toBeInTheDocument();
 expect(screen.getByRole('link',{name:'Open learning plan'})).toHaveAttribute('href','/parent/learning?learner=a');
});
it('keeps the verified default and learner history explicit without dropping other URL state',async()=>{
 rpc.mockImplementation(name=>Promise.resolve({data:name==='get_unipathway_guardian_activity'?[child('a','Ayesha'),child('b','Bilal')]:[],error:null}));
 show('/parent?campaign=autumn#updates');
 const select=await screen.findByRole('combobox',{name:'Child'});
 expect(select).toHaveValue('a');
 await waitFor(()=>expect(screen.getByTestId('location')).toHaveTextContent('/parent?campaign=autumn&learner=a#updates'));
 fireEvent.change(select,{target:{value:'b'}});
 await waitFor(()=>expect(screen.getByTestId('location')).toHaveTextContent('/parent?campaign=autumn&learner=b#updates'));
 expect(screen.getByRole('link',{name:'Open learning plan'})).toHaveAttribute('href','/parent/learning?learner=b');
 fireEvent.click(screen.getByRole('button',{name:'Back'}));
 await waitFor(()=>expect(select).toHaveValue('a'));
 expect(screen.getByRole('link',{name:'Open learning plan'})).toHaveAttribute('href','/parent/learning?learner=a');
 fireEvent.click(screen.getByRole('button',{name:'Forward'}));
 await waitFor(()=>expect(select).toHaveValue('b'));
});
it('does not switch to another child after the selected link is withdrawn on refresh',async()=>{
 let revoked=false;
 rpc.mockImplementation(name=>Promise.resolve({data:name==='get_unipathway_guardian_activity'?(revoked?[child('a','Ayesha')]:[child('a','Ayesha'),child('b','Bilal')]):[],error:null}));
 show();await screen.findByRole('combobox',{name:'Child'});
 revoked=true;fireEvent.click(screen.getByRole('button',{name:'Refresh week'}));
 await screen.findByText('The requested learner could not be verified. Choose a linked learner or refresh the shared records.');
 expect(screen.getByRole('combobox',{name:'Child'})).toHaveValue('');
 expect(screen.queryByRole('link',{name:'Open learning plan'})).toBeNull();
 expect(screen.getByTestId('location')).toHaveTextContent('learner=b');
});
