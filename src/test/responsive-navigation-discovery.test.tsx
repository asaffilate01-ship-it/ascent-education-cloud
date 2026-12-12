import {afterEach,describe,it,expect,vi} from 'vitest';
import {cleanup,render,screen,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import MobileBottomNav,{BOTTOM_NAV,getBottomNavItems} from '@/components/MobileBottomNav';
import {activeWorkspaceTab,activeDashboardTab,isPublicMobilePath,isMobileTabActive} from '@/lib/mobileTabRoutes';
import {combineWorkspaceGroups} from '@/lib/workspaceDirectory';
import {workspaceCatalog} from '@/lib/workspaceCatalog';
const state=vi.hoisted(()=>({user:{role:'student',roles:['student']} as {role:string;roles:string[]},loading:false}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>state,ROLE_HOME:{student:'/student',lecturer:'/lecturer'}}));
afterEach(()=>{cleanup();state.user={role:'student',roles:['student']};state.loading=false;});
describe('responsive route and service navigation',()=>{
 it('recognises course, international, application and public verification routes without confusing protected pages',()=>{
  for(const route of ['/education-centre','/tuition','/tech-academy','/tenant/unipathway/courses','/verify','/wellbeing/anonymous'])expect(isPublicMobilePath(route)).toBe(true);
  for(const route of ['/student/courses','/director/admissions','/tenant/unipathway/admin','/lecturer/lessons','/workspace'])expect(isPublicMobilePath(route)).toBe(false);
  for(const route of ['/education-centre','/ielts-preparation','/tuition','/pakistan','/tenant/unipathway/courses'])expect(isMobileTabActive('/study',route)).toBe(true);
  expect(isMobileTabActive('/international-study','/europe/france')).toBe(true);
  expect(isMobileTabActive('/study','/europe/france')).toBe(false);
  expect(isMobileTabActive('/apply','/tenant/unipathway/apply/uk')).toBe(true);
 });
 it('picks a single relevant task tab, not the dashboard home for an arbitrary nested route',()=>{
  const student=BOTTOM_NAV.student.map(i=>i.path),lecturer=BOTTOM_NAV.lecturer.map(i=>i.path);
  expect(activeDashboardTab('student',student,'/student/lessons')).toBe('/student/courses');
  expect(activeDashboardTab('student',student,'/student/grades')).toBe('/student/grades');
  expect(activeDashboardTab('student',student,'/student/finance')).toBeUndefined();
  expect(activeDashboardTab('lecturer',lecturer,'/classroom/teaching/session')).toBe('/lecturer/classroom');
  expect(activeDashboardTab('lecturer',lecturer,'/student/lessons')).toBeUndefined();
 });
 it('selects an IELTS task tab for each academic role without treating navigation as permission',()=>{
  const cases=[
   ['student','/student/ielts','/student/courses'],
   ['lecturer','/lecturer/ielts','/lecturer/teaching'],
   ['centre_director','/director/ielts','/director/programmes'],
   ['programme_leader','/programme/ielts','/programme/modules'],
   ['programme_leader','/lecturer/class-scheduler','/programme/schedule'],
   ['exams_officer','/exams/ielts','/exams/session-plans'],
  ] as const;
  for(const [role,route,target] of cases){
   expect(activeDashboardTab(role,BOTTOM_NAV[role].map(i=>i.path),route)).toBe(target);
  }
  expect(activeDashboardTab('student',BOTTOM_NAV.student.map(i=>i.path),'/programme/ielts')).toBeUndefined();
 });
 it('keeps verified academic, finance and admissions sub-workflows attached to the relevant mobile task',()=>{
  const cases=[
   ['student','/student/attendance','/student/courses'],
   ['centre_director','/director/assessment-management','/director/programmes'],
   ['centre_director','/director/allocations','/director/admissions'],
   ['programme_leader','/programme/assessments','/programme/modules'],
   ['iqa_officer','/qa/sampling','/qa/assessment-approval'],
   ['admissions_admin','/admissions/documents','/admissions/applications'],
   ['admissions_admin','/admissions/allocations','/admissions/offers'],
   ['finance_officer','/finance/funding','/finance/invoices'],
  ] as const;
  for(const [role,route,target] of cases)expect(activeDashboardTab(role,BOTTOM_NAV[role].map(i=>i.path),route)).toBe(target);
  expect(activeDashboardTab('student',BOTTOM_NAV.student.map(i=>i.path),'/qa/appeals')).toBeUndefined();
 });
 it('discovers protected workspaces for the corresponding role without adding a new entitlement',()=>{
  const cases=[
   ['assessor','/assessor/queue'],
   ['programme_leader','/programme/assessments'],
   ['centre_director','/director/assessment-appeals'],
   ['iqa_officer','/qa/sampling'],
   ['admissions_admin','/admissions/documents'],
   ['finance_officer','/finance/payments'],
  ];
  for(const [role,to] of cases)expect(workspaceCatalog[role].flatMap(g=>g.items).some(i=>i.to===to)).toBe(true);
  expect(workspaceCatalog.student.flatMap(g=>g.items).some(i=>i.to==='/assessor/queue')).toBe(false);
 });
 it('renders a selected director Courses tab on the IELTS workspace',()=>{
  state.user={role:'centre_director',roles:['centre_director']};
  render(<MemoryRouter initialEntries={['/director/ielts']}><MobileBottomNav/></MemoryRouter>);
  const nav=screen.getByRole('navigation',{name:'Dashboard mobile tabs'});
  expect(within(nav).getByRole('link',{name:'Programmes'})).toHaveAttribute('aria-current','location');
  expect(nav.querySelectorAll('[aria-current]')).toHaveLength(1);
 });
 it('keeps only one role tab bar and preserves module context for relevant destinations',()=>{
  render(<MemoryRouter initialEntries={['/student/lessons?module=math&learner=private']}><MobileBottomNav/></MemoryRouter>);
  const nav=screen.getByRole('navigation',{name:'Dashboard mobile tabs'});
  expect(nav.className).toContain('lg:hidden');
  expect(within(nav).getByRole('link',{name:'Courses'})).toHaveAttribute('aria-current','location');
  expect(within(nav).getByRole('link',{name:'Tasks'})).toHaveAttribute('href','/student/assignments?module=math');
  expect(within(nav).getByRole('link',{name:'Home'})).toHaveAttribute('href','/student');
  expect(nav.querySelectorAll('[aria-current]')).toHaveLength(1);
 });
 it('does not render authenticated tabs on the public education centre or for an unverified role',()=>{
  const view=render(<MemoryRouter initialEntries={['/education-centre']}><MobileBottomNav/></MemoryRouter>);
  expect(screen.queryByRole('navigation')).toBeNull();view.unmount();
  state.user={role:'lecturer',roles:['student']};
  render(<MemoryRouter initialEntries={['/lecturer']}><MobileBottomNav/></MemoryRouter>);
  expect(screen.queryByRole('navigation')).toBeNull();
 });
 it('offers the complete services directory without removing any daily task tab',()=>{
  for(const role of Object.keys(BOTTOM_NAV) as (keyof typeof BOTTOM_NAV)[]){
   const items=getBottomNavItems(role,'/workspace');
   expect(items.filter(i=>i.path==='/workspace')).toHaveLength(1);
   expect(items.map(i=>i.path)).toEqual(expect.arrayContaining(BOTTOM_NAV[role].map(i=>i.path)));
  }
  render(<MemoryRouter initialEntries={['/workspace']}><MobileBottomNav/></MemoryRouter>);
  const nav=screen.getByRole('navigation',{name:'Dashboard mobile tabs'});
  expect(within(nav).getByRole('link',{name:'Services'})).toHaveAttribute('aria-current','page');
  expect(nav.querySelectorAll('[aria-current]')).toHaveLength(1);
 });
 it('keeps curated names and descriptions and deduplicates service paths across overlapping areas',()=>{
  const curated=[{title:'Learn',items:[{label:'Course guide',to:'/course',description:'Curated'}]}];
  const extra=[{title:'learn',items:[{label:'Other name',to:'/course',description:'Extra'},{label:'Labs',to:'/labs',description:'Lab tools'}]},{title:'Other',items:[{label:'Duplicate lab',to:'/labs',description:'Duplicate'}]}];
  expect(combineWorkspaceGroups(curated,extra)).toEqual([{title:'Learn',items:[...curated[0].items,extra[0].items[1]]}]);
  expect(curated[0].items).toHaveLength(1);
 });
});
describe('known service navigation context',()=>{
 it('selects Services for a known extra task but not a foreign, unknown or public route',()=>{
  const tabs=getBottomNavItems('student','/workspace').map(i=>i.path);
  const services=workspaceCatalog.student.flatMap(g=>g.items.map(i=>i.to));
  expect(activeWorkspaceTab('student',tabs,'/student/finance',services)).toBe('/workspace');
  expect(activeWorkspaceTab('student',tabs,'/student/assignments',services)).toBe('/student/assignments');
  expect(activeWorkspaceTab('student',tabs,'/director/finance',services)).toBeUndefined();
  expect(activeWorkspaceTab('student',tabs,'/not-a-route',services)).toBeUndefined();
  expect(activeWorkspaceTab('student',tabs,'/study',['/study'])).toBeUndefined();
 });
 it('renders an additional recognised service with the mobile Services tab selected',()=>{
  render(<MemoryRouter initialEntries={['/student/finance']}><MobileBottomNav/></MemoryRouter>);
  const nav=screen.getByRole('navigation',{name:'Dashboard mobile tabs'});
  expect(within(nav).getByRole('link',{name:'Services'})).toHaveAttribute('aria-current','location');
  expect(nav.querySelectorAll('[aria-current]')).toHaveLength(1);
 });
});
