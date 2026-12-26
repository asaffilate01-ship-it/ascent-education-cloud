import {describe,it,expect,vi} from 'vitest';
import {render,screen,cleanup,fireEvent} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {roleDashboardGuide,otherWorkspaceRoles,moreDashboardIcons} from '@/lib/dashboardRoleExperience';
import {KNOWN_UNIPATHWAY_ROLES} from '@/lib/roleMembership';
import {DASHBOARD_SHORTCUTS,DASHBOARD_MORE_SHORTCUTS} from '@/lib/dashboardNavigation';
import {classJoinState,pakistanClassTime} from '@/lib/classroomExperience';
const account=vi.hoisted(()=>({role:'student',roles:['student'] as string[]}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:account}),ROLE_HOME:{student:'/student',lecturer:'/lecturer',agent:'/agent',superadmin:'/landlord',centre_director:'/director'}}));
import WorkspaceShortcuts from '@/components/layout/WorkspaceShortcuts';
describe('dashboard experience',()=>{
 it('shows the appropriate student and teacher next actions',()=>{
  account.role='student';account.roles=['student'];render(<MemoryRouter initialEntries={['/student']}><WorkspaceShortcuts/></MemoryRouter>);
  expect(screen.getByRole('link',{name:/Live classes/})).toHaveAttribute('href','/student/classroom');
  expect(screen.queryByRole('link',{name:/Schedule a class/})).not.toBeInTheDocument();cleanup();
  account.role='lecturer';account.roles=['lecturer'];render(<MemoryRouter initialEntries={['/lecturer']}><WorkspaceShortcuts/></MemoryRouter>);
  expect(screen.getByRole('link',{name:/Schedule a class/})).toHaveAttribute('href','/lecturer/class-scheduler');cleanup();
 });
 it('does not offer a dormant lecturer role or previous dashboard shortcuts after switching roles',()=>{
  account.role='student';account.roles=['student','lecturer'];
  const view=render(<MemoryRouter initialEntries={['/student']}><WorkspaceShortcuts/></MemoryRouter>);
  expect(screen.getByRole('link',{name:/Assignments/})).toBeInTheDocument();
  account.role='lecturer';account.roles=['student'];
  view.rerender(<MemoryRouter initialEntries={['/student']}><WorkspaceShortcuts/></MemoryRouter>);
  expect(screen.queryByRole('navigation',{name:'Dashboard quick actions'})).toBeNull();
  cleanup();
 });
 it('handles class join windows and ended sessions',()=>{
  const s={starts_at:'2026-10-25T10:00:00Z',ends_at:'2026-10-25T11:00:00Z',status:'scheduled'};
  expect(classJoinState(s,Date.parse('2026-10-25T09:39:00Z'))).toBe('scheduled');
  expect(classJoinState(s,Date.parse('2026-10-25T09:40:00Z'))).toBe('open');
  expect(classJoinState({...s,status:'ended'},Date.parse(s.starts_at))).toBe('ended');
  expect(classJoinState({...s,starts_at:'invalid'},Date.now())).toBe('unavailable');
  expect(pakistanClassTime(s.starts_at)).toMatch(/3:00/);
 });
});

it('defines a role-specific workflow guide for all 21 roles without adding privileges',()=>{
 expect(Object.keys(roleDashboardGuide).sort()).toEqual([...KNOWN_UNIPATHWAY_ROLES].sort());
 for(const role of KNOWN_UNIPATHWAY_ROLES){
  expect(roleDashboardGuide[role].icons.length).toEqual(DASHBOARD_SHORTCUTS[role].length);
  expect(moreDashboardIcons[role]?.length||0).toEqual(DASHBOARD_MORE_SHORTCUTS[role]?.length||0);
  expect(roleDashboardGuide[role].summary.length).toBeGreaterThan(10);
 }
 expect(otherWorkspaceRoles({role:'student',roles:['student','lecturer','lecturer']})).toEqual(['lecturer']);
 expect(otherWorkspaceRoles({role:'student',roles:['lecturer']})).toEqual([]);
});

it('preserves service pins for the current role only',()=>{
 account.role='lecturer';account.roles=['lecturer'];
 const mount=()=>render(<MemoryRouter initialEntries={['/lecturer']}><WorkspaceShortcuts/></MemoryRouter>);
 mount();
 fireEvent.change(screen.getByLabelText(/Pin a service/),{target:{value:'/schedule'}});
 expect(screen.getByRole('link',{name:'Omniqora timetable review'})).toHaveAttribute('href','/schedule');
 cleanup();
 account.role='student';account.roles=['student','lecturer'];
 render(<MemoryRouter initialEntries={['/student']}><WorkspaceShortcuts/></MemoryRouter>);
 expect(screen.queryByRole('navigation',{name:'Pinned services'})).toBeNull();
 cleanup();
 account.role='lecturer';account.roles=['lecturer'];mount();
 fireEvent.click(screen.getByRole('button',{name:'Unpin Omniqora timetable review'}));
 expect(screen.queryByRole('navigation',{name:'Pinned services'})).toBeNull();
 cleanup();
});
