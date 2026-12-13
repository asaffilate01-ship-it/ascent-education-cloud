import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import ModuleOverview from '@/pages/learning/ModuleOverview';
import {courseworkState,loadModuleOverview} from '@/lib/moduleOverview';
const mock=vi.hoisted(()=>({tables:{} as Record<string,Record<string,unknown>[]>,fail:'',calls:[] as string[],user:{id:'student',tenantId:'centre'}}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:mock.user})}));
vi.mock('@/components/layout/DashboardLayout',()=>({default:({children}:{children:React.ReactNode})=><main>{children}</main>}));
vi.mock('@/lib/db',()=>({db:{from:(table:string)=>{mock.calls.push(table);let data=mock.tables[table]||[];const response=()=>({data,error:mock.fail===table?{message:'offline'}:null});const q={select:()=>q,eq:(key:string,value:unknown)=>{data=data.filter(r=>r[key]===value);return q;},in:(key:string,values:unknown[])=>{data=data.filter(r=>values.includes(r[key]));return q;},gte:()=>q,lte:()=>q,order:()=>q,limit:async(n:number)=>({...response(),data:data.slice(0,n)}),range:async(a:number,b:number)=>({...response(),data:data.slice(a,b+1)})};return q;}}}));
beforeEach(()=>{mock.calls=[];mock.fail='';mock.user={id:'student',tenantId:'centre'};mock.tables={
 modules:[{id:'m',title:'Maths',tenant_id:'centre',programme_id:'p',lecturer_id:'tutor'}],
 student_enrolments:[{id:'e',tenant_id:'centre',programme_id:'p',student_id:'student',status:'active'}],
 unipathway_assessment_briefs:[{id:'b',title:'Algebra evidence',tenant_id:'centre',module_id:'m',status:'published',due_at:'2099-01-01',submission_cutoff:'2099-02-01'}],
 live_class_sessions:[{id:'s',title:'Next algebra class',tenant_id:'centre',module_id:'m',status:'scheduled',starts_at:'2099-01-01',ends_at:'2099-01-02'}],
};});
afterEach(()=>{cleanup();vi.clearAllMocks();});
it('connects real module records and shows an unavailable section without inventing zero counts',async()=>{
 mock.fail='unipathway_learning_plans';render(<MemoryRouter initialEntries={['/student/module?module=m']}><ModuleOverview/></MemoryRouter>);
 await screen.findByText('Next algebra class');expect(screen.getByRole('link',{name:'Algebra evidence'})).toHaveAttribute('href','/student/assignments?module=m');
 const practice=screen.getByRole('region',{name:'Individual practice'});expect(within(practice).getByRole('alert')).toHaveTextContent('Could not verify');
 expect(within(practice).queryByText('Your tutor has not created a plan yet')).toBeNull();
 mock.tables.student_enrolments=[];fireEvent.click(screen.getByText('Refresh module'));
 await screen.findByText(/This module is unavailable/);expect(screen.queryByText('Next algebra class')).toBeNull();expect(screen.queryByText('Algebra evidence')).toBeNull();
});
it('does not request learning details for an unassigned lecturer or another centre',async()=>{
 expect((await loadModuleOverview('other-tutor','centre','m',true)).module).toBeNull();expect(mock.calls).toEqual(['modules']);mock.calls=[];
 expect((await loadModuleOverview('student','different-centre','m',false)).module).toBeNull();expect(mock.calls).toEqual(['modules']);
});
it('teacher overview omits learner result queries and links recording release to the archive',async()=>{
 const result=await loadModuleOverview('tutor','centre','m',true);expect(result.module?.title).toBe('Maths');
 expect(mock.calls).not.toContain('unipathway_assessment_released_results');expect(result.panels.find(p=>p.title==='Materials and recordings')?.items[0].to).toBe('/lecturer/lesson-archive?module=m');
});
it('offers the student lesson workspace without claiming a saved next lesson',async()=>{
 render(<MemoryRouter initialEntries={['/student/module?module=m']}><ModuleOverview/></MemoryRouter>);
 const workspace=await screen.findByRole('region',{name:'Module workspace'});
 expect(within(workspace).getByRole('link',{name:'Open lessons'})).toHaveAttribute('href','/student/lessons?module=m');
 expect(screen.queryByRole('link',{name:'Continue your next lesson'})).toBeNull();
 expect(screen.getByRole('link',{name:'Back to my courses'})).toHaveAttribute('href','/student/courses');
 expect(screen.getByRole('link',{name:'My course'})).toHaveAttribute('aria-current','page');
 expect(screen.getByRole('link',{name:'Today'})).not.toHaveAttribute('aria-current');
});
it('keeps lecturer preparation actions and destinations within the teaching module',async()=>{
 mock.user={id:'tutor',tenantId:'centre'};render(<MemoryRouter initialEntries={['/lecturer/module?module=m']}><ModuleOverview teacher/></MemoryRouter>);
 const workspace=await screen.findByRole('region',{name:'Module workspace'});
 expect(within(workspace).getByRole('link',{name:'Build and publish lessons'})).toHaveAttribute('href','/lecturer/lessons?module=m');
 expect(screen.queryByRole('link',{name:'Open lessons'})).toBeNull();expect(screen.queryByRole('region',{name:'Released results'})).toBeNull();
 for(const link of screen.getAllByRole('link'))expect(link.getAttribute('href')).toMatch(/^\/lecturer(?:\?|\/|$)/);
 expect(screen.getByRole('link',{name:'Module'})).toHaveAttribute('aria-current','page');
 expect(mock.calls).not.toContain('unipathway_assessment_released_results');
});
it('distinguishes submission, resubmission, overdue and closed windows',()=>{
 const b={id:'b',title:'Brief',status:'published',due_at:'2026-01-01',submission_cutoff:'2026-02-01'};
 const time=Date.parse('2026-01-10');expect(courseworkState(b,[],time)).toMatch(/^Overdue/);
 expect(courseworkState(b,[],Date.parse('2026-03-01'))).toMatch(/^Submission window closed/);
 expect(courseworkState(b,[{id:'a',brief_id:'b',attempt_no:1,status:'submitted'}],time)).toMatch(/^Submitted/);
 expect(courseworkState(b,[{id:'a',brief_id:'b',attempt_no:1,status:'resubmission_requested'}],time)).toMatch(/^Resubmission requested/);
});
it('prioritises open work above older closed assessments',async()=>{
 mock.tables.unipathway_assessment_briefs.push(...Array.from({length:6},(_,i)=>({id:`closed${i}`,title:`Closed work ${i}`,tenant_id:'centre',module_id:'m',status:'published',due_at:'2020-01-01',submission_cutoff:'2020-02-01'})));
 const result=await loadModuleOverview('student','centre','m',false);
 expect(result.panels.find(p=>p.title==='Coursework')?.items[0].title).toBe('Algebra evidence');
});
it('displays class and coursework instants in Pakistan time across a UTC date boundary',async()=>{
 mock.tables.live_class_sessions[0].starts_at='2026-11-29T20:30:00Z';
 mock.tables.unipathway_assessment_briefs[0].due_at='2026-11-29T21:00:00Z';
 const result=await loadModuleOverview('student','centre','m',false);
 expect(result.panels.find(panel=>panel.title==='Classes')?.items[0].detail).toBe('30 Nov 2026, 01:30 PKT · Scheduled');
 expect(result.panels.find(panel=>panel.title==='Coursework')?.items[0].detail).toContain('Due 30 Nov 2026, 02:00 PKT');
});
it('requires verification for ambiguous, impossible or reversed submission dates',()=>{
 const brief={id:'b',title:'Brief',status:'published',due_at:'2026-11-29T10:00:00Z',submission_cutoff:'2026-11-30T10:00:00Z'};
 for(const change of [
  {due_at:'2026-11-29T10:00:00'},
  {submission_cutoff:'2026-11-30T10:00:00'},
  {due_at:'2026-02-30T10:00:00Z'},
  {submission_cutoff:'2026-11-28T10:00:00Z'},
 ])expect(courseworkState({...brief,...change},[],Date.parse('2026-11-29T09:00:00Z'))).toMatch(/^Submission dates need verification/);
});

it('shows only verified current lesson revisions and a precise next lesson link',async()=>{
 mock.tables.unipathway_lessons=[
 {id:'l1',module_id:'m',tenant_id:'centre',status:'published',title:'Linear functions',position:1,revision:2},
 {id:'l2',module_id:'m',tenant_id:'centre',status:'published',title:'Quadratic functions',position:2,revision:1},
 {id:'l3',module_id:'m',tenant_id:'centre',status:'draft',title:'Private draft',position:3,revision:1},
 ];
 mock.tables.unipathway_lesson_progress=[
 {student_id:'student',lesson_id:'l1',revision:1,position_seconds:0,completed:true,updated_at:'2026-12-01T09:00:00Z'},
 {student_id:'student',lesson_id:'l2',revision:1,position_seconds:0,completed:true,updated_at:'2026-12-02T09:00:00Z'},
 {student_id:'other',lesson_id:'l1',revision:2,position_seconds:0,completed:true,updated_at:'2026-12-03T09:00:00Z'},
 ];
 render(<MemoryRouter initialEntries={['/student/module?module=m']}><ModuleOverview/></MemoryRouter>);
 const panel=await screen.findByRole('region',{name:'Lesson progress'});
 expect(within(panel).getByText(/1 of 2 current published lessons completed/)).toBeInTheDocument();
 expect(within(panel).getByText('Updated lesson — review current revision')).toBeInTheDocument();
 expect(within(panel).getByRole('link',{name:'Linear functions'})).toHaveAttribute('href','/student/lessons?module=m&lesson=l1');
 expect(within(panel).queryByText('Private draft')).toBeNull();
 mock.tables.unipathway_lesson_progress.push({student_id:'student',lesson_id:'l1',revision:3,position_seconds:0,completed:true,updated_at:'2026-12-04T09:00:00Z'});
 fireEvent.click(screen.getByRole('button',{name:'Refresh module'}));
 const refreshed=await screen.findByRole('region',{name:'Lesson progress'});
 expect(within(refreshed).getByRole('alert')).toHaveTextContent('Could not verify');
 expect(within(refreshed).queryByText(/1 of 2 current/)).toBeNull();
});
