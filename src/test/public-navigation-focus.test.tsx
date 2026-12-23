import {act,cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,expect,it} from 'vitest';
import PublicNav from '@/components/PublicNav';
import PublicBottomNav from '@/components/PublicBottomNav';
import {isPublicMobilePath} from '@/lib/mobileTabRoutes';
afterEach(cleanup);
it('returns keyboard focus to the desktop disclosure trigger on Escape',()=>{
 render(<MemoryRouter><PublicNav/></MemoryRouter>);
 const nav=screen.getByRole('navigation',{name:'Main navigation'});
 for(const name of ['Courses','Study Abroad']){
  const trigger=within(nav).getByRole('button',{name});
  fireEvent.click(trigger);
  expect(trigger).toHaveAttribute('aria-expanded','true');
  within(nav).getAllByRole('link').find(a=>a.textContent?.includes(name==='Courses'?'All study options':'All overseas destinations'))?.focus();
  fireEvent.keyDown(document,{key:'Escape'});
  expect(trigger).toHaveAttribute('aria-expanded','false');expect(trigger).toHaveFocus();
 }
});
it('lets mobile visitors recover an empty course search and close the menu by keyboard',()=>{
 render(<MemoryRouter><PublicNav/></MemoryRouter>);
 fireEvent.click(screen.getByRole('button',{name:'Open menu'}));
 const input=screen.getByRole('searchbox',{name:'Find a course or service'});
 fireEvent.change(input,{target:{value:'zzzz-no-course'}});
 fireEvent.click(screen.getByRole('button',{name:'Clear course search'}));
 expect(input).toHaveValue('');expect(input).toHaveFocus();
 fireEvent.keyDown(document,{key:'Escape'});
 expect(screen.queryByRole('navigation',{name:'Mobile navigation'})).toBeNull();
 expect(screen.getByRole('button',{name:'Open menu'})).toHaveFocus();
});

it('keeps public mobile tabs keyboard-visible with correct active state and accessible icon labels',()=>{
 render(<MemoryRouter initialEntries={['/germany']}><PublicBottomNav/></MemoryRouter>);
 const nav=screen.getByRole('navigation',{name:'Quick navigation'});
 const abroad=within(nav).getByRole('link',{name:'Abroad'});
 expect(abroad).toHaveAttribute('aria-current','page');
 expect(abroad.className).toContain('focus-visible:outline');
 expect(abroad.className).toContain('motion-reduce:transform-none');
 abroad.focus();
 expect(abroad).toHaveFocus();
 const apply=within(nav).getByRole('link',{name:'Apply'});
 expect(apply.className).toContain('focus-visible:outline');
 expect(apply).not.toHaveAttribute('aria-current');
 expect(within(nav).getAllByRole('link')).toHaveLength(5);
 expect(nav.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(5);
});


it('lets desktop visitors search all course options using reordered words and restore the default list',()=>{
 render(<MemoryRouter><PublicNav/></MemoryRouter>);
 const nav=screen.getByRole('navigation',{name:'Main navigation'});
 fireEvent.click(within(nav).getByRole('button',{name:'Courses'}));
 const panel=screen.getByRole('region',{name:'Course options'});
 const input=within(panel).getByRole('searchbox',{name:'Search course options'});
 fireEvent.change(input,{target:{value:'preparation IELTS'}});
 expect(within(panel).getByRole('link',{name:/IELTS preparation/})).toHaveAttribute('href','/ielts-preparation');
 fireEvent.change(input,{target:{value:'no-matching-course-123'}});
 expect(within(panel).getByText(/No matching course options/)).toBeInTheDocument();
 fireEvent.click(within(panel).getByRole('button',{name:'Clear course options'}));
 expect(input).toHaveValue('');expect(input).toHaveFocus();
});

it.each(['/study','/study?category=Funding#study-options'])('closes the mobile menu after selecting the same course route from %s',(initial)=>{
 render(<MemoryRouter initialEntries={[initial]}><PublicNav/></MemoryRouter>);
 fireEvent.click(screen.getByRole('button',{name:'Open menu'}));
 const navigation=screen.getByRole('navigation',{name:'Mobile navigation'});
 expect(screen.getByRole('button',{name:'Close menu'})).toHaveAttribute('aria-controls',navigation.id);
 fireEvent.click(within(navigation).getByRole('link',{name:'All courses'}));
 expect(screen.queryByRole('navigation',{name:'Mobile navigation'})).toBeNull();
 expect(screen.getByRole('button',{name:'Open menu'})).toHaveAttribute('aria-expanded','false');
});

it('closes a desktop disclosure when keyboard focus leaves the header without stealing focus',()=>{
 render(<MemoryRouter><PublicNav/><button type="button">Continue to page content</button></MemoryRouter>);
 const navigation=screen.getByRole('navigation',{name:'Main navigation'});
 fireEvent.click(within(navigation).getByRole('button',{name:'Courses'}));
 expect(screen.getByRole('region',{name:'Course options'})).toBeInTheDocument();
 const target=screen.getByRole('button',{name:'Continue to page content'});
 act(()=>target.focus());
 expect(screen.queryByRole('region',{name:'Course options'})).toBeNull();
 expect(target).toHaveFocus();
});

it.each([['/tech-academy','Courses'],['/europe/france','Study Abroad']])('identifies the current desktop section for %s',(path,label)=>{
 render(<MemoryRouter initialEntries={[path]}><PublicNav/></MemoryRouter>);
 const navigation=screen.getByRole('navigation',{name:'Main navigation'});
 expect(within(navigation).getByRole('button',{name:label})).toHaveAttribute('aria-current','location');
 expect(navigation.querySelectorAll('[aria-current]')).toHaveLength(1);
});

it.each(['/find-a-course','/online','/online/ielts','/jhelum','/jhelum/acca','/jhelum/open-day','/fees','/free-trial'])('keeps acquisition path %s public and highlights Courses',path=>{
 expect(isPublicMobilePath(path)).toBe(true);
 render(<MemoryRouter initialEntries={[path]}><PublicBottomNav/></MemoryRouter>);
 const nav=screen.getByRole('navigation',{name:'Quick navigation'});
 expect(within(nav).getByRole('link',{name:'Courses'})).toHaveAttribute('aria-current','page');
 expect(nav.querySelectorAll('[aria-current]')).toHaveLength(1);
});
it('makes enrolment actions directly reachable in both course menus',()=>{
 render(<MemoryRouter><PublicNav/></MemoryRouter>);
 const desktop=screen.getByRole('navigation',{name:'Main navigation'});
 fireEvent.click(within(desktop).getByRole('button',{name:'Courses'}));
 const panel=screen.getByRole('region',{name:'Course options'});
 const links=[['Online across Pakistan','/online'],['Jhelum centre','/jhelum'],['Compare course fees','/fees'],['Introductory lesson request','/free-trial'],['Centre visit request','/jhelum/open-day']];
 for(const [label,path] of links)expect(within(panel).getByRole('link',{name:label})).toHaveAttribute('href',path);
 fireEvent.keyDown(document,{key:'Escape'});
 fireEvent.click(screen.getByRole('button',{name:'Open menu'}));
 const mobile=screen.getByRole('navigation',{name:'Mobile navigation'});
 for(const [label,path] of links)expect(within(mobile).getByRole('link',{name:label})).toHaveAttribute('href',path);
});
it('recognises consultation as public without marking the Courses tab',()=>{
 expect(isPublicMobilePath('/consultation')).toBe(true);
 render(<MemoryRouter initialEntries={['/consultation']}><PublicBottomNav/></MemoryRouter>);
 const nav=screen.getByRole('navigation',{name:'Quick navigation'});
 expect(within(nav).getByRole('link',{name:'Abroad'})).toHaveAttribute('aria-current','page');
 expect(nav.querySelectorAll('[aria-current]')).toHaveLength(1);
});

it.each(['Open menu','Courses'])('offers the twelve schools directly in %s',async name=>{
 const {teachingSchools}=await import('@/lib/schoolRoutes');
 render(<MemoryRouter><PublicNav/></MemoryRouter>);
 fireEvent.click(screen.getByRole('button',{name}));
 const menu=name==='Courses'?screen.getByRole('region',{name:'Course options'}):screen.getByRole('navigation',{name:'Mobile navigation'});
 expect(menu.querySelectorAll('a[href^="/schools/"]')).toHaveLength(12);
 for(const {slug} of teachingSchools)expect(menu.querySelector('a[href="/schools/'+slug+'"]')).toBeTruthy();
 const input=within(menu).getByRole('searchbox');
 for(const [value,to] of [['PCAA','/schools/aviation'],['Quantminster','/trading-academy'],['NCFE','/qualifications'],['AAT','/schools/finance']]){
   fireEvent.change(input,{target:{value}});
   expect(menu.querySelector('a[href="'+to+'"]')).toBeTruthy();
 }
});
