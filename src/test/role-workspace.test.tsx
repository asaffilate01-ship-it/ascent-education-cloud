import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import RoleWorkspace from '@/pages/RoleWorkspace';
import {workspaceCatalog} from '@/lib/workspaceCatalog';
const mock=vi.hoisted(()=>({role:'student',assignedRoles:null as string[]|null}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:{id:'user',tenantId:'centre',role:mock.role,roles:mock.assignedRoles||[mock.role]}}),ROLE_HOME:{student:'/student',lecturer:'/lecturer',parent_guardian:'/parent',centre_director:'/director',superadmin:'/landlord'},ROLE_LABELS:{student:'Student',lecturer:'Lecturer',parent_guardian:'Parent'}}));
vi.mock('@/components/layout/DashboardLayout',()=>({default:({children}:{children:React.ReactNode})=><main>{children}</main>}));
vi.mock('@/components/StaffTaskBoard',()=>({default:()=>null}));
vi.mock('@/components/WorkspaceActions',()=>({default:()=>null}));
afterEach(cleanup);beforeEach(()=>{mock.role='student';mock.assignedRoles=null;});
it('connects the full student service directory to real routes',()=>{render(<MemoryRouter><RoleWorkspace/></MemoryRouter>);expect(screen.getByRole('link',{name:/Fees, paid and outstanding/})).toHaveAttribute('href','/student/finance');expect(screen.getByRole('link',{name:/Identity and certificates/})).toHaveAttribute('href','/onboarding');expect(screen.queryByRole('link',{name:/Platform accounts/})).toBeNull();fireEvent.change(screen.getByLabelText('Find a service'),{target:{value:'residential'}});expect(screen.getByRole('link',{name:/Residential periods/})).toHaveAttribute('href','/residential');expect(screen.queryByRole('link',{name:/Fees, paid/})).toBeNull();});
it('resets role-specific services and search when switching roles',()=>{const view=render(<MemoryRouter><RoleWorkspace/></MemoryRouter>);fireEvent.change(screen.getByLabelText('Find a service'),{target:{value:'fees'}});mock.role='lecturer';view.rerender(<MemoryRouter><RoleWorkspace/></MemoryRouter>);expect(screen.queryByRole('link',{name:/Fees, paid/})).toBeNull();expect(screen.getByRole('link',{name:/Coursework briefs/})).toHaveAttribute('href','/lecturer/assessments');});
it('keeps parent navigation limited to separately shared areas',()=>{mock.role='parent_guardian';render(<MemoryRouter><RoleWorkspace/></MemoryRouter>);expect(screen.getByRole('link',{name:/Results and progress/})).toHaveAttribute('href','/parent/progress');expect(screen.queryByRole('link',{name:/Identity and certificates/})).toBeNull();expect(screen.queryByRole('link',{name:/Fees, paid/})).toBeNull();});
it('has no dead application routes in any role directory',()=>{const app=readFileSync('src/App.tsx','utf8');for(const g of Object.values(workspaceCatalog).flat())for(const item of g.items)expect(app,`${item.label}: ${item.to}`).toContain(`path="${item.to}"`);});

it('combines service-area and text filters, announces counts and restores focus when cleared',()=>{
 render(<MemoryRouter initialEntries={['/workspace?module=math']}><RoleWorkspace/></MemoryRouter>);
 const input=screen.getByLabelText('Find a service');
 fireEvent.change(screen.getByLabelText('Service area'),{target:{value:'Learn'}});
 fireEvent.change(input,{target:{value:'  MATERIALS  '}});
 expect(screen.getByRole('link',{name:/Materials and recorded lessons/})).toHaveAttribute('href','/student/library?module=math');
 expect(screen.getByRole('status')).toHaveTextContent(/^1 of/);
 fireEvent.change(input,{target:{value:'zz-no-service'}});
 expect(screen.getByRole('heading',{name:'No services match this search'})).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Clear service filters'}));
 expect(input).toHaveFocus();expect(input).toHaveValue('');
 expect(screen.getByLabelText('Service area')).toHaveValue('all');
 expect(screen.getByRole('link',{name:/Fees, paid and outstanding/})).toHaveAttribute('href','/student/finance');
});
it('clears both service filters when the active role changes',()=>{
 const view=render(<MemoryRouter><RoleWorkspace/></MemoryRouter>);
 fireEvent.change(screen.getByLabelText('Service area'),{target:{value:'Learn'}});
 fireEvent.change(screen.getByLabelText('Find a service'),{target:{value:'classes'}});
 mock.role='parent_guardian';view.rerender(<MemoryRouter><RoleWorkspace/></MemoryRouter>);
 expect(screen.getByLabelText('Find a service')).toHaveValue('');
 expect(screen.getByLabelText('Service area')).toHaveValue('all');
 expect(screen.queryByRole('link',{name:/Identity and certificates/})).toBeNull();
 expect(screen.getByRole('link',{name:/Results and progress/})).toBeInTheDocument();
});

it('matches multiple service words in any order without broadening assigned role access',()=>{
 render(<MemoryRouter><RoleWorkspace/></MemoryRouter>);
 fireEvent.change(screen.getByLabelText('Find a service'),{target:{value:'recorded materials'}});
 expect(screen.getByRole('link',{name:/Materials and recorded lessons/})).toHaveAttribute('href','/student/library');
 expect(screen.queryByRole('link',{name:/Platform accounts/})).toBeNull();
});

it('focuses service discovery with slash outside editable fields, without interrupting typing',()=>{
 render(<MemoryRouter><RoleWorkspace/></MemoryRouter>);
 const input=screen.getByLabelText('Find a service');
 fireEvent.keyDown(document,{key:'/'});
 expect(input).toHaveFocus();
 input.blur();
 fireEvent.keyDown(input,{key:'/'});
 expect(input).not.toHaveFocus();
});

it('keeps a unique, complete five-area student directory with a direct Today dashboard link',()=>{
 const groups=workspaceCatalog.student;
 expect(groups.map(group=>group.title)).toEqual(['Today','Learn','Assessments','Progress','Support']);
 const paths=groups.flatMap(group=>group.items.map(item=>item.to));
 expect(paths).toContain('/student');
 expect(paths).toContain('/student/assignments');
 expect(paths).toContain('/student/grades');
 expect(paths).toContain('/student/support');
 expect(paths).toContain('/verify');
 expect(new Set(paths).size).toBe(paths.length);
 render(<MemoryRouter><RoleWorkspace/></MemoryRouter>);
 expect(screen.getByRole('link',{name:/Your learning dashboard/})).toHaveAttribute('href','/student');
 fireEvent.change(screen.getByLabelText('Service area'),{target:{value:'Assessments'}});
 expect(screen.getByRole('link',{name:/Grades, marks and feedback/})).toBeInTheDocument();
 expect(screen.queryByRole('link',{name:/Fees, paid/})).toBeNull();
});

it('hides the service directory and staff actions when an active role is no longer assigned',()=>{
 mock.role='centre_director';mock.assignedRoles=['student'];
 render(<MemoryRouter initialEntries={['/workspace']}><RoleWorkspace/></MemoryRouter>);
 expect(screen.getByRole('alert')).toHaveTextContent('active workspace role could not be verified');
 expect(screen.queryByRole('link',{name:/Back to my dashboard/})).toBeNull();
 expect(screen.queryByLabelText('Find a service')).toBeNull();
 expect(screen.queryByRole('link',{name:/Fees, paid/})).toBeNull();
});
it('restores the assigned role directory after a verified role selection',()=>{
 mock.role='centre_director';mock.assignedRoles=['student'];
 const view=render(<MemoryRouter initialEntries={['/workspace']}><RoleWorkspace/></MemoryRouter>);
 expect(screen.getByRole('alert')).toHaveTextContent('could not be verified');
 mock.assignedRoles=['student','centre_director'];
 view.rerender(<MemoryRouter initialEntries={['/workspace']}><RoleWorkspace/></MemoryRouter>);
 expect(screen.queryByRole('alert')).toBeNull();
 expect(screen.getByRole('heading',{name:'Find your next task'})).toBeInTheDocument();
});

it('filters favourites by verified membership and never follows a stored arbitrary path',()=>{
 sessionStorage.clear();
 const key=JSON.stringify(['workspace-favourites-v1','user','centre','student']);
 sessionStorage.setItem(key,JSON.stringify(['/landlord','https://example.invalid']));
 const view=render(<MemoryRouter><RoleWorkspace/></MemoryRouter>);
 fireEvent.click(screen.getByRole('button',{name:/Favourite Fees, paid and outstanding/}));
 fireEvent.click(screen.getByRole('button',{name:'Favourites (1)'}));
 expect(screen.getByRole('link',{name:/Fees, paid/})).toBeVisible();
 expect(screen.queryByRole('link',{name:/Identity and certificates/})).toBeNull();
 expect(view.container.querySelector('a[href="/landlord"]')).toBeNull();
 mock.role='lecturer';view.rerender(<MemoryRouter><RoleWorkspace/></MemoryRouter>);
 expect(screen.getByRole('button',{name:'Favourites (0)'})).toBeInTheDocument();
 sessionStorage.clear();
},15000);
