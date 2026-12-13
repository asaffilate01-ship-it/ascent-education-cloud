import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import JanuaryWorksheetLibrary from '@/components/learning/JanuaryWorksheetLibrary';
import {januaryWorksheets,worksheetHandout} from '@/lib/learning/januaryWorksheets';
import {januaryPackLessons,januaryTarget} from '@/lib/learning/januaryTeachingPack';
import {starterAreas} from '@/lib/learning/courseStarters';
afterEach(()=>{cleanup();vi.restoreAllMocks();});
describe('original January companion materials',()=>{
 it('preserves the verified teaching-pack identifiers and separates learner content from tutor guidance',()=>{
  expect(januaryPackLessons).toHaveLength(62);
  expect(januaryWorksheets).toHaveLength(januaryPackLessons.length);
  expect(new Set(januaryWorksheets.map(w=>w.lessonId)).size).toBe(januaryPackLessons.length);
  expect([...januaryWorksheets.map(w=>w.lessonId)].sort()).toEqual([...januaryPackLessons.map(l=>l.id)].sort());
  expect(starterAreas.map(a=>januaryWorksheets.filter(w=>januaryPackLessons.some(l=>l.id===w.lessonId&&l.area===a.id)).length)).toEqual([13,27,8,14]);
  for(const w of januaryWorksheets){
   expect(januaryTarget(w.lessonId)).toBeDefined();
   expect(w.reading.length).toBeGreaterThan(100);
   expect(w.tasks).toHaveLength(3);
   const handout=worksheetHandout(w.lessonId)!;
   expect(handout).toContain('LEARNER PRACTICE DRAFT');
   for(const task of w.tasks)expect(handout).toContain(task);
   for(const feedback of w.feedback)expect(handout).not.toContain(feedback);
   if(w.tutorScript)expect(handout).not.toContain(w.tutorScript);
  }
  expect(worksheetHandout('unknown')).toBeNull();
  for(const id of ['ielts-listening','jan-ielts-listen-map','jan-ielts-listen-forms','jan-ielts-timed-listening']){
   const w=januaryWorksheets.find(x=>x.lessonId===id)!;
   expect(w.tutorScript).toBeTruthy();expect(worksheetHandout(id)).not.toContain(w.tutorScript!);
  }
 });
 it('requires an explicit worksheet selection, separates guide and handout, resets on category changes and respects disabled controls',()=>{
  const view=render(<JanuaryWorksheetLibrary/>);
  fireEvent.click(screen.getByText(/Original practice worksheets/));
  expect(screen.queryByRole('button',{name:'Download learner worksheet draft'})).toBeNull();
  const area=screen.getByLabelText('Worksheet study area'),choice=screen.getByLabelText('Companion worksheet');
  fireEvent.change(area,{target:{value:'ielts'}});
  fireEvent.change(choice,{target:{value:'ielts-listening'}});
  const panel=screen.getByRole('article',{name:'Worksheet preparation'});
  const handout=within(panel).getByText('Learner handout preview').parentElement!;
  const guide=within(panel).getByText('Separate tutor feedback guide').parentElement!;
  expect(handout).not.toHaveTextContent('Tuesday at ten fifteen');
  expect(guide).toHaveTextContent('Tuesday at ten fifteen');
  expect(within(panel).getByRole('button',{name:'Download learner worksheet draft'})).toBeEnabled();
  view.rerender(<JanuaryWorksheetLibrary disabled/>);
  expect(within(panel).getByRole('button',{name:'Download learner worksheet draft'})).toBeDisabled();
  view.rerender(<JanuaryWorksheetLibrary/>);
  fireEvent.change(area,{target:{value:'accounting'}});
  expect(choice).toHaveValue('');
  expect(screen.queryByRole('article',{name:'Worksheet preparation'})).toBeNull();
 });
 it('filters the expanded materials by topic and proposed week, clearing stale selection',()=>{
  render(<JanuaryWorksheetLibrary/>);
  fireEvent.click(screen.getByText(/Original practice worksheets/));
  fireEvent.change(screen.getByLabelText('Worksheet study area'),{target:{value:'ielts'}});
  fireEvent.change(screen.getByLabelText('Proposed intake week'),{target:{value:'4'}});
  const select=screen.getByLabelText('Companion worksheet');
  const values=within(select).getAllByRole('option').map(option=>option.getAttribute('value'));
  expect(values).toContain('jan-ielts-task1-academic');
  expect(values).toContain('jan-ielts-task1-general');
  expect(values).not.toContain('ielts-listening');
  fireEvent.change(select,{target:{value:'jan-ielts-task1-academic'}});
  expect(screen.getByRole('article',{name:'Worksheet preparation'})).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Find practice by topic'),{target:{value:'zz-no-resource'}});
  expect(screen.queryByRole('article',{name:'Worksheet preparation'})).toBeNull();
  expect(select).toHaveValue('');
  fireEvent.click(screen.getByRole('button',{name:'Clear worksheet filters'}));
  expect(screen.getByLabelText('Proposed intake week')).toHaveValue('all');
  expect(within(select).getAllByRole('option')).toHaveLength(28);
 });
});
