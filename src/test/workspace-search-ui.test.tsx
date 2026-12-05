import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,it,expect,vi} from 'vitest';
import {MemoryRouter,useLocation} from 'react-router-dom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import CommandPalette from '@/components/CommandPalette';
const state=vi.hoisted(()=>({user:{id:'student',tenantId:'centre',role:'student',roles:['student']},search:vi.fn(),close:vi.fn()}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:state.user})}));
vi.mock('@/lib/workspaceSearch',async original=>({...await original<any>(),searchWorkspace:state.search}));
vi.mock('@/lib/searchNavigation',()=>({searchNavigation:(role:string)=>[{path:`/${role}/module`,label:'My module',section:'Learning',icon:()=>null}]}));
const results={courses:[],lessons:[{id:'lesson',title:'Algebra lesson',detail:'Mathematics',path:'/student/lessons?module=math&lesson=lesson'}],materials:[]};
function Location(){const l=useLocation();return <output>{l.pathname+l.search}</output>;}
let client:QueryClient;
beforeEach(()=>{vi.clearAllMocks();state.user={id:'student',tenantId:'centre',role:'student',roles:['student']};state.search.mockResolvedValue(results);client=new QueryClient({defaultOptions:{queries:{retry:false}}});vi.stubGlobal('ResizeObserver',class{observe(){}unobserve(){}disconnect(){}});Element.prototype.scrollIntoView=vi.fn();});
afterEach(()=>{cleanup();client.clear();vi.unstubAllGlobals();});
function content(open=true){return <QueryClientProvider client={client}><MemoryRouter initialEntries={['/student/module?module=old']}><CommandPalette open={open} onOpenChange={state.close}/><Location/></MemoryRouter></QueryClientProvider>;}
it('opens the matching lesson with its new module and lesson context',async()=>{render(content());fireEvent.change(screen.getByRole('combobox',{name:'Search your workspace'}),{target:{value:'Algebra'}});fireEvent.click(await screen.findByText('Algebra lesson'));expect(screen.getByText('/student/lessons?module=math&lesson=lesson')).toBeInTheDocument();expect(state.close).toHaveBeenCalledWith(false);});
it('hides old matches immediately while a new search is debouncing or loading',async()=>{render(content());const input=screen.getByRole('combobox',{name:'Search your workspace'});fireEvent.change(input,{target:{value:'Algebra'}});await screen.findByText('Algebra lesson');state.search.mockReturnValue(new Promise(()=>{}));fireEvent.change(input,{target:{value:'Geometry'}});expect(screen.queryByText('Algebra lesson')).toBeNull();expect(screen.getByText('Searching your learning content…')).toBeInTheDocument();});
it('aborts an in-flight search and resets the text on active role change',async()=>{let finish!:(v:any)=>void;state.search.mockReturnValue(new Promise(resolve=>{finish=resolve;}));const v=render(content());fireEvent.change(screen.getByRole('combobox',{name:'Search your workspace'}),{target:{value:'Algebra'}});await waitFor(()=>expect(state.search).toHaveBeenCalled());const signal=state.search.mock.calls[0][2];state.user={...state.user,role:'agent',roles:['agent']};v.rerender(content());expect(signal.aborted).toBe(true);expect(screen.getByRole('combobox',{name:'Search your workspace'})).toHaveValue('');await act(async()=>finish(results));expect(screen.queryByText('Algebra lesson')).toBeNull();});
it('clears results on close and starts a fresh search after reopening',async()=>{const v=render(content());fireEvent.change(screen.getByRole('combobox',{name:'Search your workspace'}),{target:{value:'Algebra'}});await screen.findByText('Algebra lesson');v.rerender(content(false));expect(screen.queryByText('Algebra lesson')).toBeNull();v.rerender(content());expect(screen.getByRole('combobox',{name:'Search your workspace'})).toHaveValue('');expect(screen.queryByText('Algebra lesson')).toBeNull();});
it('keeps failure distinct from no matches and retries on request',async()=>{state.search.mockRejectedValueOnce(Error('offline'));render(content());fireEvent.change(screen.getByRole('combobox',{name:'Search your workspace'}),{target:{value:'Algebra'}});await screen.findByRole('alert');expect(screen.queryByText('No matches. Try another title or course code.')).toBeNull();fireEvent.click(screen.getByText('Retry search'));await screen.findByText('Algebra lesson');});

it('withdraws page and record results immediately when the selected role is revoked',async()=>{
 const view=render(content());fireEvent.change(screen.getByRole('combobox',{name:'Search your workspace'}),{target:{value:'Algebra'}});await screen.findByText('Algebra lesson');
 state.user={...state.user,roles:['agent']};view.rerender(content());
 expect(await screen.findByRole('alert')).toHaveTextContent('could not be verified');expect(screen.queryByText('Algebra lesson')).toBeNull();expect(screen.queryByText('My module')).toBeNull();
});
