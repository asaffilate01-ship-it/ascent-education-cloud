import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {MemoryRouter} from 'react-router-dom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {arrangeTeachingGroups,isTeamsMeetingUrl,readTeachingPlan,teachingPlanIssue,moveTeachingLearner} from '@/lib/teamsTeaching';
import {TeachingDesk} from '@/pages/classroom/TeamsTeachingDesk';
const mocks=vi.hoisted(()=>({rpc:vi.fn(),from:vi.fn()}));
vi.mock('@/lib/db',()=>({db:mocks}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{storage:{from:vi.fn()}}}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:{id:'teacher',tenantId:'centre',role:'lecturer',roles:['lecturer']}})}));
vi.mock('@/components/layout/DashboardLayout',()=>({default:({children}:{children:React.ReactNode})=>children}));
vi.mock('@/components/classroom/LectureInteractions',()=>({default:()=>null}));
vi.mock('@/components/ielts/GuidedAudioLab',()=>({GuidedSession:()=>null}));
const roster=[{id:'a',name:'A'},{id:'b',name:'B'},{id:'c',name:'C'}];
const plan={can_manage:true,groups:[],roster,revision:0,instructions:'',duration_minutes:15};
beforeEach(()=>{vi.clearAllMocks();mocks.rpc.mockResolvedValue({data:plan});mocks.from.mockImplementation((table:string)=>{
 const result={data:table==='live_class_sessions'?{id:'class',tenant_id:'centre',title:'Physics',status:'scheduled',join_url:'https://teams.microsoft.com/l/meetup-join/abc',starts_at:new Date().toISOString(),ends_at:new Date(Date.now()+3600000).toISOString()}:[]};
 const q={select:()=>q,eq:()=>q,in:()=>q,order:()=>q,limit:()=>Promise.resolve(result),maybeSingle:()=>Promise.resolve(result)};return q;
});});
afterEach(cleanup);
const mount=()=>{const client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}});return render(<QueryClientProvider client={client}><MemoryRouter><TeachingDesk sessionId="class"/></MemoryRouter></QueryClientProvider>);};
it('arranges odd pair rosters without losing or duplicating learners',()=>{expect(arrangeTeachingGroups(roster,2).map(g=>g.members)).toEqual([['a','b'],['c']]);expect(()=>arrangeTeachingGroups(roster,0)).toThrow();expect(()=>arrangeTeachingGroups(Array.from({length:51},(_,i)=>({id:String(i),name:'A'})),1)).toThrow(/50 groups/);});
it('restricts links to Microsoft meeting hosts and meeting paths',()=>{
 expect(isTeamsMeetingUrl('https://teams.cloud.microsoft/meet/123456?p=a')).toBe(true);
 expect(isTeamsMeetingUrl('https://teams.microsoft.com/l/meetup-join/abc')).toBe(true);
 for(const url of ['https://teams.microsoft.com.evil.test/l/meetup-join/a','javascript:alert(1)','https://teams.microsoft.com/l/channel/a','https://u:p@teams.microsoft.com/meet/123'])expect(isTeamsMeetingUrl(url)).toBe(false);
});
it('saves pairs with revision check and explicitly leaves Teams assignment manual',async()=>{mount();fireEvent.click(await screen.findByText('Generate pairs'));mocks.rpc.mockResolvedValueOnce({data:1});fireEvent.click(screen.getByText('Save teaching plan'));await screen.findByText(/Apply the assignments in Teams Rooms/);expect(mocks.rpc).toHaveBeenLastCalledWith('save_unipathway_teams_plan',expect.objectContaining({p_revision:0,p_groups:expect.arrayContaining([expect.objectContaining({members:['a','b']})])}));});
it('keeps failed saves visible instead of reporting live room success',async()=>{mount();fireEvent.click(await screen.findByText('Generate pairs'));mocks.rpc.mockResolvedValueOnce({error:{message:'Plan changed. Refresh before saving.'}});fireEvent.click(screen.getByText('Save teaching plan'));await screen.findByRole('alert');expect(screen.getByText('Unsaved plan changes')).toBeInTheDocument();});
it('shows only learner instructions and no teacher controls',async()=>{mocks.rpc.mockResolvedValue({data:{...plan,can_manage:false,roster:[],groups:[{name:'Pair 1',task:'Discuss forces'}]}});mount();await screen.findByText('Discuss forces');expect(screen.queryByText('Save teaching plan')).toBeNull();expect(screen.queryByLabelText('Class instructions')).toBeNull();});
it('fails closed on denied plan access',async()=>{mocks.rpc.mockResolvedValue({error:{message:'Class access denied'}});mount();await screen.findByRole('alert');expect(screen.queryByText('Open Teams classroom')).toBeNull();});
it('does not fetch class details or boards when the server rejects invitation access',async()=>{
 mocks.rpc.mockResolvedValueOnce({error:{message:'Denied by invitation RLS'}});
 mount();
 await screen.findByRole('alert');
 expect(mocks.from).not.toHaveBeenCalled();
 expect(screen.queryByText('Open Teams classroom')).toBeNull();
});
it('does not accept a save acknowledgement without a newer revision',async()=>{
 mount();
 fireEvent.click(await screen.findByText('Generate pairs'));
 mocks.rpc.mockResolvedValueOnce({data:0});
 fireEvent.click(screen.getByText('Save teaching plan'));
 await screen.findByRole('alert');
 expect(screen.getByText('Unsaved plan changes')).toBeInTheDocument();
});
it('does not restore a previous session after an async response arrives late',async()=>{let finish!:(v:unknown)=>void;mocks.rpc.mockReturnValueOnce(new Promise(r=>{finish=r;}));const view=mount();view.unmount();finish({data:plan});await waitFor(()=>expect(screen.queryByText('Physics')).toBeNull());});

it('retires the alternate provider token endpoint without signing caller moderator claims',async()=>{
 const {readFileSync}=await import('node:fs');
 const source=readFileSync('supabase/functions/jaas-token/index.ts','utf8');
 expect(source).toContain('status:410');expect(source).not.toContain('SignJWT');expect(source).not.toContain('JAAS_API_KEY');
});

it('rejects duplicate or private invitation projections and preserves stale assignments for repair',()=>{
 const group={name:'Pair 1',task:'Discuss',members:['a','removed']};
 const parsed=readTeachingPlan({...plan,groups:[group]},true);
 expect(parsed.groups).toEqual([group]);
 expect(teachingPlanIssue(parsed.groups,roster,'',15)).toContain('no longer eligible');
 expect(teachingPlanIssue(moveTeachingLearner(parsed.groups,'removed',-1),roster,'',15)).toBe('');
 expect(()=>readTeachingPlan({...plan,roster:[roster[0],roster[0]]},true)).toThrow();
 expect(()=>readTeachingPlan({...plan,groups:[group,{...group,name:'Pair 2'}]},true)).toThrow();
 expect(()=>readTeachingPlan(plan,false)).toThrow();
 expect(()=>readTeachingPlan({...plan,can_manage:false,roster:[],groups:[group]},false)).toThrow();
 expect(readTeachingPlan({...plan,can_manage:false,roster:[],groups:[{name:'Pair 1',task:'Discuss'}]},false).groups).toEqual([{name:'Pair 1',task:'Discuss',members:[]}]);
});
it('moves an assigned learner without duplicates and retains an unchanged group',()=>{
 const groups=arrangeTeachingGroups(roster,2);
 expect(moveTeachingLearner(groups,'a',0)).toEqual(groups);
 expect(moveTeachingLearner(groups,'a',1).map(g=>g.members)).toEqual([['b'],['c','a']]);
 expect(moveTeachingLearner(groups,'c',-1).map(g=>g.members)).toEqual([['a','b']]);
 expect(teachingPlanIssue(groups,roster,'',0)).toContain('1–180');
 expect(teachingPlanIssue([groups[0],{...groups[1],name:groups[0].name}],roster,'',15)).toContain('unique name');
});
it('blocks a malformed invitation plan before private session or board reads',async()=>{
 mocks.rpc.mockResolvedValueOnce({data:{...plan,roster:[roster[0],roster[0]]}});
 mount();await screen.findByRole('alert');
 expect(mocks.from).not.toHaveBeenCalled();
});
it('blocks invalid activity minutes and requires reconciliation after an unconfirmed write',async()=>{
 mount();fireEvent.click(await screen.findByText('Generate pairs'));
 fireEvent.change(screen.getByLabelText('Activity minutes'),{target:{value:'0'}});
 expect(screen.getByRole('button',{name:'Save teaching plan'})).toBeDisabled();
 fireEvent.change(screen.getByLabelText('Activity minutes'),{target:{value:'15'}});
 mocks.rpc.mockResolvedValueOnce({data:9});
 fireEvent.click(screen.getByRole('button',{name:'Save teaching plan'}));
 expect(await screen.findByRole('alert')).toHaveTextContent('Refresh to reconcile');
 expect(screen.getByRole('button',{name:'Save teaching plan'})).toBeDisabled();
 expect(screen.getByRole('button',{name:'Copy plan for Teams setup'})).toBeDisabled();
 expect(screen.getByLabelText('Class instructions')).toBeDisabled();
 expect(screen.getByText('Unsaved plan changes')).toBeInTheDocument();
});

it('opens the lesson register only on demand and saves a confirmed mark',async()=>{
 mount();await screen.findByText('Generate pairs');
 expect(mocks.rpc).not.toHaveBeenCalledWith('get_uni_session_register',expect.anything());
 const row={id:'a',name:'Learner A',allocation:'in_class',mark:'unmarked',revision:0,source:null,note:null,marked_at:null};
 const snapshot={can_manage:true,starts_at:new Date(Date.now()-3600000).toISOString(),ends_at:new Date(Date.now()+3600000).toISOString(),status:'scheduled',rows:[row]};
 mocks.rpc.mockResolvedValueOnce({data:snapshot});fireEvent.click(screen.getByRole('button',{name:'Open register'}));
 await screen.findByText('Learner A');
 fireEvent.change(screen.getByLabelText('Attendance mark'),{target:{value:'present'}});
 fireEvent.change(screen.getByLabelText('Evidence or correction note'),{target:{value:'Observed at desk'}});
 mocks.rpc.mockResolvedValueOnce({data:1}).mockResolvedValueOnce({data:{...snapshot,rows:[{...row,mark:'present',revision:1,source:'room_observation',note:'Observed at desk',marked_at:new Date().toISOString()}]}});
 fireEvent.click(screen.getByRole('button',{name:'Save mark'}));
 await waitFor(()=>expect(screen.getByLabelText('Attendance mark')).toHaveValue('present'));
 expect(mocks.rpc).toHaveBeenCalledWith('mark_uni_session_attendance',{p_session:'class',p_student:'a',p_mark:'present',p_source:'room_observation',p_note:'Observed at desk',p_revision:0});
 await waitFor(()=>expect(screen.getByRole('button',{name:'Save mark'})).toBeDisabled());
});
