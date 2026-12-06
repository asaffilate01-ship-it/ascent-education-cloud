import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import type { UserRole } from '@/types/platform';

const state = vi.hoisted(() => ({
  user: { id: 'learner', tenantId: 'centre', name: 'Learner One', role: 'student' as UserRole, roles: ['student'] as UserRole[] },
  toggleTheme: vi.fn(),
  setRole: vi.fn(),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: state.user, setRole: state.setRole }),
  ROLE_HOME: { student: '/student', lecturer: '/lecturer', centre_director: '/director' },
  ROLE_LABELS: { student: 'Student', lecturer: 'Lecturer', centre_director: 'Centre Director' },
}));
vi.mock('@/hooks/useTheme', () => ({ useTheme: () => ({ theme: 'light', toggleTheme: state.toggleTheme }) }));
vi.mock('@/components/layout/DashboardSidebar', () => ({ default: () => null }));
vi.mock('@/components/AdvancedSearch', () => ({ default: () => null }));
vi.mock('@/components/CommsBadge', () => ({ default: () => null }));
vi.mock('@/components/NotificationBell', () => ({ default: () => null }));

import DashboardLayout from '@/components/layout/DashboardLayout';
import WorkspaceOptions from '@/components/layout/WorkspaceOptions';
import SkipToContent from '@/components/SkipToContent';

beforeEach(() => {
  state.user = { id: 'learner', tenantId: 'centre', name: 'Learner One', role: 'student', roles: ['student'] };
  state.toggleTheme.mockClear();state.setRole.mockClear();
});
afterEach(cleanup);

describe('workspace context and keyboard utilities', () => {
  it('returns a learner on a shared lab route to the verified dashboard without inventing parent routes', () => {
    render(<MemoryRouter initialEntries={['/labs/tech?module=private-module']}><DashboardLayout title="Tech Lab"><p>Lab work</p></DashboardLayout></MemoryRouter>);
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumb).getByRole('link', { name: 'Student dashboard' })).toHaveAttribute('href', '/student');
    expect(within(breadcrumb).getAllByRole('link')).toHaveLength(1);
    expect(within(breadcrumb).getByText('Tech Lab')).toHaveAttribute('aria-current', 'page');
    expect(breadcrumb.querySelector('a[href="/labs"]')).toBeNull();
  });

  it('keeps a shared teaching record in the active lecturer workspace and hides unverified home links', () => {
    state.user.role = 'lecturer'; state.user.roles = ['student', 'lecturer'];
    const view = render(<MemoryRouter initialEntries={['/classroom/teaching/session-one']}><DashboardLayout title="Teaching room"><p>Class</p></DashboardLayout></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Lecturer dashboard' })).toHaveAttribute('href', '/lecturer');
    expect(document.querySelector('a[href="/classroom"]')).toBeNull();
    state.user.roles = ['student'];
    view.rerender(<MemoryRouter initialEntries={['/classroom/teaching/session-one']}><DashboardLayout title="Teaching room"><p>Class</p></DashboardLayout></MemoryRouter>);
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
  });

  it('offers saved learning and the theme control through a keyboard-operable options menu', async () => {
    render(<MemoryRouter><WorkspaceOptions /></MemoryRouter>);
    const trigger = screen.getByRole('button', { name: 'Workspace options' });
    trigger.focus(); fireEvent.keyDown(trigger, { key: 'Enter' });
    const menu = await screen.findByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: 'All services' })).toHaveAttribute('href', '/workspace');
    expect(within(menu).getByRole('menuitem', { name: 'Saved learning' })).toHaveAttribute('href', '/student/downloads');
    expect(within(menu).queryByRole('menuitem', { name: 'Switch to Lecturer' })).toBeNull();
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Switch to dark mode' }));
    expect(state.toggleTheme).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('closes utility options when the active role changes and only offers currently verified role actions', async () => {
    state.user.roles = ['student', 'lecturer'];
    const view = render(<MemoryRouter><WorkspaceOptions /></MemoryRouter>);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Workspace options' }), { key: 'Enter' });
    expect(await screen.findByRole('menuitem', { name: 'Switch to Lecturer' })).toBeInTheDocument();
    state.user.role = 'lecturer';
    view.rerender(<MemoryRouter><WorkspaceOptions /></MemoryRouter>);
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    fireEvent.keyDown(screen.getByRole('button', { name: 'Workspace options' }), { key: 'Enter' });
    const menu = await screen.findByRole('menu');
    expect(within(menu).queryByRole('menuitem', { name: 'Saved learning' })).toBeNull();
    fireEvent.keyDown(menu, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  });
});

describe('skip navigation', () => {
  it('focuses the route-owned main after navigation rather than the surrounding app frame', () => {
    const scroll = vi.fn();
    render(<><SkipToContent /><div id="app-content" tabIndex={-1}><nav><a href="/study">Courses</a></nav><main><h1>Find a course</h1></main></div></>);
    const main = screen.getByRole('main');
    main.scrollIntoView = scroll;
    fireEvent.click(screen.getByRole('link', { name: 'Skip to content' }));
    expect(main).toHaveFocus();
    expect(main).toHaveAttribute('tabindex', '-1');
    expect(scroll).toHaveBeenCalledOnce();
  });

  it('retains a focusable fallback for older routes without a main landmark', () => {
    render(<><SkipToContent /><div id="app-content" tabIndex={-1}>Legacy content</div></>);
    const frame = document.getElementById('app-content')!;
    frame.scrollIntoView = vi.fn();
    fireEvent.click(screen.getByRole('link', { name: 'Skip to content' }));
    expect(frame).toHaveFocus();
  });
});

it('switches directly to the selected verified role home, with no old module context',async()=>{
 state.user.roles=['student','lecturer'];
 function Current(){const l=useLocation();return <output>{l.pathname+l.search}</output>;}
 render(<MemoryRouter initialEntries={['/student/materials?module=old']}><WorkspaceOptions/><Current/></MemoryRouter>);
 fireEvent.keyDown(screen.getByRole('button',{name:'Workspace options'}),{key:'Enter'});
 fireEvent.click(await screen.findByRole('menuitem',{name:'Switch to Lecturer'}));
 expect(state.setRole).toHaveBeenCalledWith('lecturer');
 expect(screen.getByText('/lecturer')).toBeInTheDocument();
 expect(screen.queryByText('/student/materials?module=old')).toBeNull();
});
