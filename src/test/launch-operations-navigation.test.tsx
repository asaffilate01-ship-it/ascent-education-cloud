import {afterEach,describe,expect,it} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import LaunchOperations from '@/components/progression/LaunchOperations';

afterEach(cleanup);
const now=Date.parse('2026-12-21T12:00:00Z');
const renderQueue=(role:string)=>render(<MemoryRouter><LaunchOperations checks={[]} integrations={[]} now={now} role={role}/></MemoryRouter>);
describe('January commissioning action queue',()=>{
 it('finds campus work by its authorised workspace label and discloses mandatory evidence',()=>{
  renderQueue('centre_director');
  fireEvent.change(screen.getByRole('searchbox'),{target:{value:'Recruitment evidence'}});
  const heading=screen.getByRole('heading',{name:'Centre registration, awarding-body evidence and staffing'});
  const card=heading.closest('article')!;
  expect(within(card).getByRole('link',{name:'Recruitment evidence'}).getAttribute('href')).toBe('/office/recruitment-evidence');
  expect(within(card).getByRole('link',{name:'Centre compliance evidence'}).getAttribute('href')).toBe('/director/compliance');
  expect(card.textContent).toContain('centre and qualification approvals · non-waivable pass');
  expect(card.textContent).toContain('nadra approved connection');
  expect(card.textContent).toContain('cctv security playback');
  fireEvent.click(screen.getByRole('button',{name:'Show all workstreams'}));
  expect(screen.getByRole('link',{name:'January planning review'}).getAttribute('href')).toBe('/admissions/trial-requests');
 });
 it('shows an owner only appropriate destinations',()=>{
  renderQueue('superadmin');
  expect(screen.getByRole('link',{name:'January planning review'}).getAttribute('href')).toBe('/landlord/january');
  expect(screen.queryByRole('link',{name:'Recruitment evidence'})).toBeNull();
  expect(screen.queryByRole('link',{name:'Case files and tasks'})).toBeNull();
 });
 it('cannot create privileged navigation from a learner role',()=>{
  renderQueue('student');
  expect(screen.queryByRole('navigation')).toBeNull();
 });
});
