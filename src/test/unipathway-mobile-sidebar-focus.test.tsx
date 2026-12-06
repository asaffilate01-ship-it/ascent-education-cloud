import {act,cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {MemoryRouter} from 'react-router-dom';

const state=vi.hoisted(()=>({
 user:{
  id:'student-qa',tenantId:'centre-qa',role:'student' as const,roles:['student'] as string[],
  name:'Test learner',
 },
 setRole:vi.fn(),logout:vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/contexts/AuthContext',async original=>({
 ...await original<typeof import('@/contexts/AuthContext')>(),
 useAuth:()=>({user:state.user,setRole:state.setRole,logout:state.logout}),
}));
import DashboardSidebar from '@/components/layout/DashboardSidebar';

const mount=()=>render(<MemoryRouter initialEntries={['/student']}><DashboardSidebar/></MemoryRouter>);
beforeEach(()=>{vi.clearAllMocks();state.user.roles=['student'];state.user.tenantId='centre-qa';});
afterEach(cleanup);

it('keeps the closed mobile drawer invisible while leaving desktop navigation available',()=>{
 mount();
 const toggle=screen.getByRole('button',{name:'Open navigation'});
 const aside=document.getElementById('unipathway-dashboard-nav');
 expect(aside).not.toBeNull();
 expect(toggle).toHaveAttribute('aria-expanded','false');
 expect(toggle).toHaveAttribute('aria-controls','unipathway-dashboard-nav');
 expect(aside?.className).toContain('invisible lg:translate-x-0 lg:visible');
 expect(aside).not.toHaveAttribute('role','dialog');
 expect(aside?.querySelector('a[href="/student"]')).not.toBeNull();
});

it('opens keyboard-operable navigation and hides it again without deleting links',async()=>{
 mount();
 const toggle=screen.getByRole('button',{name:'Open navigation'});
 toggle.focus();
 fireEvent.click(toggle);
 expect(toggle).toHaveAttribute('aria-expanded','true');
 const dialog=screen.getByRole('dialog',{name:'Dashboard navigation'});
 expect(dialog).toHaveAttribute('aria-modal','true');
 expect(dialog.className).toContain('translate-x-0 shadow-2xl visible');
 const close=within(dialog).getByRole('button',{name:'Close navigation'});
 expect(close.className).toContain('min-h-11 min-w-11');
 fireEvent.click(close);
 await waitFor(()=>expect(toggle).toHaveAttribute('aria-expanded','false'));
 expect(dialog.className).toContain('invisible lg:translate-x-0 lg:visible');
 expect(dialog.querySelector('a[href="/student/assignments"]')).not.toBeNull();
});

it('keeps expandable specialist sections comfortably touch-sized and keyboard-visible',()=>{
 mount();
 const aside=document.getElementById('unipathway-dashboard-nav');
 const summaries=[...(aside?.querySelectorAll('summary')||[])];
 expect(summaries.length).toBeGreaterThanOrEqual(2);
 for(const summary of summaries){
  expect(summary.className).toContain('min-h-11');
  expect(summary.className).toContain('py-3');
  expect(summary.className).not.toContain('flex');
  expect(summary.className).toContain('focus-visible:ring-2');
 }
});

it('does not expose navigation for a role missing from verified memberships',()=>{
 state.user.roles=['lecturer'];
 mount();
 expect(screen.queryByRole('navigation',{name:'Workspace navigation'})).toBeNull();
 expect(screen.queryByRole('button',{name:'Open navigation'})).toBeNull();
});

it('clears stale navigation search when the assigned centre changes without a route change',async()=>{
 const view=mount();
 const input=screen.getByRole('searchbox',{name:'Find a page'});
 fireEvent.change(input,{target:{value:'materials'}});
 expect(input).toHaveValue('materials');
 state.user.tenantId='centre-two';
 view.rerender(<MemoryRouter initialEntries={['/student']}><DashboardSidebar/></MemoryRouter>);
 await waitFor(()=>expect(screen.getByRole('searchbox',{name:'Find a page'})).toHaveValue(''));
});

it('closes the drawer when choosing the same destination and releases scrolling',async()=>{
 mount();
 const toggle=screen.getByRole('button',{name:'Open navigation'});
 fireEvent.click(toggle);
 const dialog=screen.getByRole('dialog',{name:'Dashboard navigation'});
 expect(document.body.style.overflow).toBe('hidden');
 fireEvent.click(within(dialog).getByRole('link',{name:'Today'}));
 await waitFor(()=>expect(toggle).toHaveAttribute('aria-expanded','false'));
 expect(document.body.style.overflow).not.toBe('hidden');
});

it('closes the modal drawer when the persistent desktop sidebar becomes visible',async()=>{
 const handlers=new Set<()=>void>();
 const media={matches:false,media:'(min-width: 1024px)',onchange:null,addListener:vi.fn(),removeListener:vi.fn(),dispatchEvent:vi.fn(),addEventListener:(_type:string,handler:()=>void)=>handlers.add(handler),removeEventListener:(_type:string,handler:()=>void)=>handlers.delete(handler)};
 const match=vi.spyOn(window,'matchMedia').mockReturnValue(media as unknown as MediaQueryList);
 const view=mount();
 fireEvent.click(screen.getByRole('button',{name:'Open navigation'}));
 expect(document.body.style.overflow).toBe('hidden');
 act(()=>{media.matches=true;handlers.forEach(handler=>handler());});
 await waitFor(()=>expect(screen.queryByRole('dialog',{name:'Dashboard navigation'})).toBeNull());
 expect(document.body.style.overflow).not.toBe('hidden');
 view.unmount();match.mockRestore();
});

it('clears a failed page search and returns keyboard focus to the search field',()=>{
 mount();
 const search=screen.getByRole('searchbox',{name:'Find a page'});
 fireEvent.change(search,{target:{value:'unavailable page name'}});
 expect(screen.getByText('No matching pages. Try another name.')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Clear page search'}));
 expect(search).toHaveValue('');
 expect(search).toHaveFocus();
 expect(screen.getByRole('link',{name:'Today'})).toBeInTheDocument();
});
