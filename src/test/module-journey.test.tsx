import {afterEach,it,expect,vi} from 'vitest';
import {cleanup,render,screen,fireEvent} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import StudentCourses from '@/pages/student/StudentCourses';
import ModuleJourney from '@/components/assessment/ModuleJourney';
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:{id:'student',tenantId:'centre'}})}));
vi.mock('@/components/layout/DashboardLayout',()=>({default:({children}:{children:React.ReactNode})=><main>{children}</main>}));
vi.mock('@/hooks/useSupabaseQuery',()=>({useSupabaseQuery:(table:string)=>({loading:false,error:null,data:table==='student_enrolments'?[{programme_id:'p'}]:table==='programmes'?[{id:'p',title:'My course'},{id:'other',title:'Not enrolled'}]:[{id:'m',programme_id:'p',title:'Archived module',status:'archived'},{id:'secret',programme_id:'other',title:'Other module'}]})}));
afterEach(cleanup);
it('keeps module identity in every learning destination',()=>{render(<MemoryRouter><ModuleJourney moduleId="module-1"/></MemoryRouter>);fireEvent.click(screen.getByText('Classes and resources'));for(const label of ['Classes','Resources','Recordings','Submit work','Read feedback'])expect(screen.getByRole('link',{name:label}).getAttribute('href')).toContain('module=module-1');expect(screen.getByRole('link',{name:'Recordings'})).toHaveAttribute('href','/student/library?module=module-1&kind=recording');});
it('shows only enrolled modules and does not equate archiving with achievement',()=>{render(<MemoryRouter><StudentCourses/></MemoryRouter>);expect(screen.getAllByText('My course').length).toBeGreaterThan(0);expect(screen.queryByText('Not enrolled')).toBeNull();expect(screen.queryByText('Other module')).toBeNull();expect(screen.getByText(/Module status: archived/)).toBeInTheDocument();expect(screen.queryByText(/100%|Complete/)).toBeNull();});
it('connects lecturer preparation without linking to student results',()=>{render(<MemoryRouter><ModuleJourney moduleId="m" teacher/></MemoryRouter>);expect(screen.getByRole('link',{name:'Assignments'})).toHaveAttribute('href','/lecturer/assessments?module=m');fireEvent.click(screen.getByText('Preparation and resources'));expect(screen.getByRole('link',{name:'Materials'})).toHaveAttribute('href','/lecturer/materials?module=m');expect(screen.queryByRole('link',{name:'Results'})).toBeNull();});
it.each([
 ['/student','Today'],
 ['/student/lessons?module=m&lesson=saved-lesson','Next lesson'],
 ['/student/library?module=m','Resources'],
 ['/student/library?module=m&kind=all','Resources'],
 ['/student/library?module=m&kind=document','Resources'],
 ['/student/library?module=m&kind=recording','Recordings'],
])('marks only the current student destination for %s',(url,label)=>{
 const view=render(<MemoryRouter initialEntries={[url]}><ModuleJourney moduleId="m"/></MemoryRouter>);
 const current=view.container.querySelectorAll('[aria-current="page"]');expect(current).toHaveLength(1);expect(current[0]).toHaveTextContent(label);
 expect(screen.getByRole('link',{name:label})).toHaveAttribute('aria-current','page');
 if(label!=='Today')expect(screen.getByRole('link',{name:'Today'})).not.toHaveAttribute('aria-current');
 if(label==='Recordings'||label==='Resources')expect(screen.getByText('Classes and resources').closest('details')).toHaveAttribute('open');
});
it.each(['/student/lessons?module=another','/student/lessons','/lecturer/lessons?module=m'])('does not mark a different module or role as current for %s',url=>{
 const view=render(<MemoryRouter initialEntries={[url]}><ModuleJourney moduleId="m"/></MemoryRouter>);expect(view.container.querySelector('[aria-current]')).toBeNull();
});
it('marks the lecturer destination without activating the teaching home or student routes',()=>{
 const view=render(<MemoryRouter initialEntries={['/lecturer/materials?module=m']}><ModuleJourney moduleId="m" teacher/></MemoryRouter>);
 expect(view.container.querySelectorAll('[aria-current="page"]')).toHaveLength(1);expect(screen.getByRole('link',{name:'Materials'})).toHaveAttribute('aria-current','page');
 expect(screen.getByRole('link',{name:'Today’s teaching'})).not.toHaveAttribute('aria-current');
 for(const link of screen.getAllByRole('link'))expect(link.getAttribute('href')).toMatch(/^\/lecturer(?:\?|\/|$)/);
});
