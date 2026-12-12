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
const modalDescriptor=Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype,'showModal');
const closeDescriptor=Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype,'close');
const showModal=vi.fn(function(this:HTMLDialogElement){this.setAttribute('open','');});
const closeModal=vi.fn(function(this:HTMLDialogElement){this.removeAttribute('open');});
// jsdom does not implement native top-layer dialog methods. Only model the
// open/close API here; real Chromium acceptance verifies focus and inertness.
beforeEach(()=>{
 vi.clearAllMocks();state.user.roles=['student'];state.user.tenantId='centre-qa';
 Object.defineProperty(HTMLDialogElement.prototype,'showModal',{configurable:true,value:showModal});
 Object.defineProperty(HTMLDialogElement.prototype,'close',{configurable:true,value:closeModal});
});
afterEach(()=>{
 cleanup();
 if(modalDescriptor)Object.defineProperty(HTMLDialogElement.prototype,'showModal',modalDescriptor);
 else Reflect.deleteProperty(HTMLDialogElement.prototype,'showModal');
 if(closeDescriptor)Object.defineProperty(HTMLDialogElement.prototype,'close',closeDescriptor);
 else Reflect.deleteProperty(HTMLDialogElement.prototype,'close');
});

it('keeps the closed mobile drawer invisible while leaving desktop navigation available',()=>{
 mount();
 const toggle=screen.getByRole('button',{name:'Open navigation'});
 const aside=document.getElementById('unipathway-dashboard-nav');
 expect(aside).not.toBeNull();
 expect(toggle).toHaveAttribute('aria-expanded','false');
 expect(toggle).toHaveAttribute('aria-controls','unipathway-dashboard-nav');
 expect(aside).toHaveClass('hidden','lg:flex');
 expect(aside?.tagName).toBe('ASIDE');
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
 expect(dialog.tagName).toBe('DIALOG');
 expect(dialog).toHaveAttribute('open');
 expect(showModal).toHaveBeenCalledTimes(1);
 expect(dialog.parentElement).toBe(document.body);
 expect(toggle.closest('div')?.inert).toBe(true);
 const close=within(dialog).getByRole('button',{name:'Close navigation'});
 expect(close.className).toContain('min-h-11 min-w-11');
 fireEvent.click(close);
 await waitFor(()=>expect(toggle).toHaveAttribute('aria-expanded','false'));
 expect(screen.queryByRole('dialog',{name:'Dashboard navigation'})).toBeNull();
 expect(closeModal).toHaveBeenCalledTimes(1);
 const aside=document.getElementById('unipathway-dashboard-nav');
 expect(aside).toHaveClass('hidden','lg:flex');
 expect(aside?.querySelector('a[href="/student/assignments"]')).not.toBeNull();
 expect(toggle.closest('div')?.inert).not.toBe(true);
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

it('handles native cancel and releases background inertness without removing the desktop links',async()=>{
 const view=mount();
 const toggle=screen.getByRole('button',{name:'Open navigation'});
 fireEvent.click(toggle);
 const dialog=screen.getByRole('dialog',{name:'Dashboard navigation'});
 expect(view.container.inert).toBe(true);
 fireEvent(dialog,new Event('cancel',{bubbles:false,cancelable:true}));
 await waitFor(()=>expect(toggle).toHaveAttribute('aria-expanded','false'));
 expect(screen.queryByRole('dialog',{name:'Dashboard navigation'})).toBeNull();
 expect(view.container.inert).not.toBe(true);
 expect(document.getElementById('unipathway-dashboard-nav')?.querySelector('a[href="/student"]')).not.toBeNull();
});
