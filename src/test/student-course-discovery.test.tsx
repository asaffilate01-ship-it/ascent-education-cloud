import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import StudentCourses from '@/pages/student/StudentCourses';
const state=vi.hoisted(()=>({user:{id:'learner',tenantId:'centre',role:'student'},tables:{} as Record<string,any[]>,error:'',loading:false,query:vi.fn(),refetch:vi.fn()}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:state.user})}));vi.mock('@/components/layout/DashboardLayout',()=>({default:({children,title}:any)=><main><h1>{title}</h1>{children}</main>}));
vi.mock('@/hooks/useSupabaseQuery',()=>({useSupabaseQuery:(table:string,options:any)=>{state.query(table,options);return {data:state.user.id==='learner'?state.tables[table]||[]:[],loading:state.loading,error:state.error,refetch:state.refetch};}}));
beforeEach(()=>{state.user={id:'learner',tenantId:'centre',role:'student'};state.error='';state.loading=false;state.query.mockClear();state.refetch.mockReset().mockResolvedValue(undefined);state.tables={student_enrolments:[{programme_id:'p1'},{programme_id:'p2'}],programmes:[{id:'p1',title:'Computing diploma',awarding_body:'OTHM',level:'5'},{id:'p2',title:'Business diploma',awarding_body:'Qualifi',level:'4'},{id:'other',title:'Private unrelated course'}],modules:[{id:'m1',programme_id:'p1',title:'Network design',code:'NET101',status:'active'},{id:'m2',programme_id:'p1',title:'Archived security module',code:'SEC102',status:'archived'},{id:'m3',programme_id:'p2',title:'Business planning',code:'BUS101',status:'active'},{id:'secret',programme_id:'other',title:'Private unrelated module'}]};});afterEach(cleanup);
const mount=()=>render(<MemoryRouter><StudentCourses/></MemoryRouter>);
it('scopes programme and module queries to active enrolments and the current centre',()=>{
 mount();const options=(table:string)=>state.query.mock.calls.find(c=>c[0]===table)![1];
 expect(options('student_enrolments').filters).toEqual(expect.arrayContaining([{column:'student_id',operator:'eq',value:'learner'},{column:'tenant_id',operator:'eq',value:'centre'},{column:'status',operator:'eq',value:'active'}]));
 expect(options('programmes').filters).toContainEqual({column:'id',operator:'in',value:['p1','p2']});expect(options('modules').filters).toContainEqual({column:'programme_id',operator:'in',value:['p1','p2']});expect(options('modules').enabled).toBe(true);
 expect(screen.queryByText('Private unrelated course')).toBeNull();expect(screen.queryByText('Private unrelated module')).toBeNull();expect(screen.getByText(/Module status: archived/)).toBeInTheDocument();
});
it('searches course/body and module title/code without showing unrelated enrolled modules',()=>{
 mount();const input=screen.getByLabelText('Find my course or module');fireEvent.change(input,{target:{value:' net101 '}});expect(screen.getByText('Network design')).toBeInTheDocument();expect(screen.queryByText('Archived security module')).toBeNull();expect(screen.queryByText('Business diploma')).toBeNull();expect(screen.getByRole('link',{name:'Network design'})).toHaveAttribute('href','/student/module?module=m1');
 fireEvent.change(input,{target:{value:'OTHM'}});expect(screen.getByText('Archived security module')).toBeInTheDocument();expect(screen.queryByText('Business diploma')).toBeNull();fireEvent.change(input,{target:{value:'zz-not-enrolled'}});expect(screen.getByText(/No enrolled courses or modules match/)).toBeInTheDocument();fireEvent.click(screen.getByText('Clear my course search'));expect(input).toHaveFocus();expect(screen.getByText('Business diploma')).toBeInTheDocument();
});
it('matches every word across programme and module context regardless of order or full-width input',()=>{
 mount();const input=screen.getByLabelText('Find my course or module');
 for(const query of ['101 network','NET101 OTHM','  ＮＥＴ１０１  computing ']){
  fireEvent.change(input,{target:{value:query}});
  expect(screen.getByRole('link',{name:'Network design'})).toHaveAttribute('href','/student/module?module=m1');
  expect(screen.queryByText('Archived security module')).toBeNull();expect(screen.queryByText('Business diploma')).toBeNull();
 }
});
it('puts enrolled learning before tools and keeps concise module actions tied to the exact module',()=>{
 state.tables.modules[0].id='module/with & context';mount();
 const search=screen.getByRole('region',{name:'Find enrolled learning'}),programme=screen.getByRole('region',{name:'Enrolled programme Computing diploma'}),tools=screen.getByRole('region',{name:'Learning tools'});
 expect(search.compareDocumentPosition(programme)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
 expect(programme.compareDocumentPosition(tools)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
 expect(screen.queryByRole('navigation',{name:'Module learning journey'})).toBeNull();
 const destinations=[['Open module','/student/module'],['Lessons','/student/lessons'],['Coursework','/student/assignments'],['Feedback','/student/grades']];
 for(const [label,path] of destinations){
  const url=new URL(screen.getByRole('link',{name:`${label} for Network design`}).getAttribute('href')!,'https://learning.example');
  expect(url.pathname).toBe(path);expect(url.searchParams.get('module')).toBe('module/with & context');
 }
 expect(screen.getByRole('link',{name:'Course practical labs'})).toHaveAttribute('href','/student/labs');
});
it('preserves the course page shell while records are loading',()=>{
 state.loading=true;mount();expect(screen.getByRole('heading',{name:'My courses',level:1})).toBeInTheDocument();
 expect(screen.getByRole('status',{name:'Loading dashboard'})).toBeInTheDocument();
 expect(screen.queryByText(/No active enrolments yet/)).toBeNull();expect(screen.queryByText('Network design')).toBeNull();
});
it('paginates course and module cards and resets module paging on a new search',()=>{
 state.tables.programmes=Array.from({length:7},(_,i)=>({id:`p${i}`,title:`Programme ${i}`}));state.tables.student_enrolments=state.tables.programmes.map(p=>({programme_id:p.id}));state.tables.modules=Array.from({length:8},(_,i)=>({id:`m${i}`,programme_id:'p0',title:`Module ${i}`,code:`C${i}`,status:'active'}));mount();
 expect(screen.queryByText('Programme 6')).toBeNull();const p0=screen.getByRole('region',{name:'Enrolled programme Programme 0'});expect(within(p0).queryByText('Module 7')).toBeNull();fireEvent.click(within(p0).getByRole('button',{name:'Next modules for Programme 0'}));expect(within(p0).getByText('Module 7')).toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('Find my course or module'),{target:{value:'Module'}});expect(screen.getByText('Module 0')).toBeInTheDocument();fireEvent.click(screen.getByText('Clear my course search'));fireEvent.click(screen.getByText('Next courses'));expect(screen.getByText('Programme 6')).toBeInTheDocument();
});
it('keeps failed reads distinct from no enrolments and supports retry',()=>{
 state.error='offline';mount();expect(screen.getByRole('alert')).toHaveTextContent('could not be verified');expect(screen.queryByText(/No active enrolments yet/)).toBeNull();fireEvent.click(screen.getByText('Retry my courses'));expect(state.refetch).toHaveBeenCalledTimes(3);
});
it('does not request programme or module lists without an active enrolment',()=>{
 state.tables.student_enrolments=[];mount();expect(screen.getByText(/No active enrolments yet/)).toBeInTheDocument();for(const table of ['programmes','modules'])expect(state.query.mock.calls.find(c=>c[0]===table)?.[1].enabled).toBe(false);
});
it('clears search and course content immediately when account scope changes',()=>{
 const view=mount();fireEvent.change(screen.getByLabelText('Find my course or module'),{target:{value:'Network'}});state.user={id:'other',tenantId:'another',role:'student'};view.rerender(<MemoryRouter><StudentCourses/></MemoryRouter>);expect(screen.queryByDisplayValue('Network')).toBeNull();expect(screen.queryByText('Network design')).toBeNull();expect(screen.getByText(/No active enrolments yet/)).toBeInTheDocument();
});

it('offers the IELTS shortcut only for explicitly coded independent IELTS programmes',()=>{
 state.tables.programmes[0]={...state.tables.programmes[0],awarding_body:'INDEPENDENT_PREPARATION',course_number:'UP-PYTHON'};
 state.tables.programmes[1]={...state.tables.programmes[1],awarding_body:'INDEPENDENT_PREPARATION',course_number:'UP-IELTS-GENERAL'};
 mount();
 expect(within(screen.getByRole('region',{name:'Enrolled programme Computing diploma'})).queryByRole('link',{name:'Open IELTS preparation academy'})).toBeNull();
 expect(within(screen.getByRole('region',{name:'Enrolled programme Business diploma'})).getByRole('link',{name:'Open IELTS preparation academy'})).toHaveAttribute('href','/student/ielts');
});
it('switches between cards and compact list without losing search or module actions',()=>{
 mount();
 fireEvent.change(screen.getByLabelText('Find my course or module'),{target:{value:'NET101'}});
 fireEvent.click(screen.getByRole('button',{name:'Compact list'}));
 expect(screen.getByRole('button',{name:'Compact list'})).toHaveAttribute('aria-pressed','true');
 expect(screen.getByLabelText('Find my course or module')).toHaveValue('NET101');
 expect(screen.getByRole('link',{name:'Open module for Network design'})).toHaveAttribute('href','/student/module?module=m1');
 expect(screen.queryByText('Business planning')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Cards'}));
 expect(screen.getByRole('button',{name:'Cards'})).toHaveAttribute('aria-pressed','true');
});

it('distinguishes an unmatched enrolment from an invitation to apply',()=>{
 state.tables.programmes=[{id:'p1',title:'Protected draft',awarding_body:'UNIPATHWAY_DRAFT'}];
 mount();
 expect(screen.getByRole('link',{name:'Ask about course access'})).toHaveAttribute('href','/student/support');
 expect(screen.queryByText('Protected draft')).toBeNull();
 expect(screen.queryByText('Your courses will appear here')).toBeNull();
});
it('connects a learner without active enrolments to admissions and support',()=>{
 state.tables.student_enrolments=[];
 mount();
 const nav=within(screen.getByRole('navigation',{name:'Enrolment help'}));
 expect(nav.getByText('Check my applications')).toHaveAttribute('href','/student/applications');
 expect(nav.getByText('Message my centre')).toHaveAttribute('href','/student/support');
});
