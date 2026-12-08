import {describe,it,expect} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach} from 'vitest';
import BilingualAdmissionsGuide from './BilingualAdmissionsGuide';
import JhelumSlotPlanner from '../teaching/JhelumSlotPlanner';
afterEach(cleanup);
describe('Admissions and teaching planning',()=>{
 it('preserves selected public course and delivery values when switching to Urdu',()=>{
  render(<MemoryRouter><BilingualAdmissionsGuide/></MemoryRouter>);
  fireEvent.click(screen.getByText(/Course enquiry guide/));
  fireEvent.change(screen.getByLabelText('Study area'),{target:{value:'qualifications'}});
  fireEvent.change(screen.getByLabelText('Study format'),{target:{value:'online'}});
  const review=screen.getByRole('link',{name:'Review course enquiry'});
  const url=new URL(review.getAttribute('href')!,'https://unipathway.pk');
  expect(url.searchParams.get('area')).toBe('qualifications');
  expect(url.searchParams.get('mode')).toBe('online');
  expect(url.searchParams.has('campaign')).toBe(false);
  fireEvent.click(screen.getByRole('button',{name:'اردو'}));
  expect(screen.getByLabelText('کورس')).toHaveValue('qualifications');
  const wa=new URL(screen.getByRole('link',{name:'واٹس ایپ پر پیغام تیار کریں'}).getAttribute('href')!);
  expect(wa.hostname).toBe('wa.me');
  expect(wa.searchParams.get('text')).toContain('برطانوی تعلیمی اسناد');
 });
 it('checks planning assumptions without making a booking',()=>{
  render(<JhelumSlotPlanner/>);
  fireEvent.click(screen.getByText('Jhelum teaching slot planner'));
  fireEvent.click(screen.getByRole('button',{name:'Check proposed slot'}));
  expect(screen.getByRole('status')).toHaveTextContent('Confirm the tutor is available.');
  fireEvent.change(screen.getByLabelText('Planned classroom seats'),{target:{value:'10'}});
  fireEvent.change(screen.getByLabelText('Verified room capacity'),{target:{value:'10'}});
  for(const label of ['Tutor approved for subject and level','Tutor availability confirmed','Required equipment ready'])fireEvent.click(screen.getByLabelText(label));
  fireEvent.click(screen.getByRole('button',{name:'Check proposed slot'}));
  expect(screen.getByRole('status')).toHaveTextContent('Planning checks passed.');
  fireEvent.change(screen.getByLabelText('Planned classroom seats'),{target:{value:'11'}});
  fireEvent.click(screen.getByRole('button',{name:'Check proposed slot'}));
  expect(screen.getByRole('status')).toHaveTextContent('Physical seats exceed room capacity.');
 });
});
