import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import JanuaryWorksheetLibrary from '@/components/learning/JanuaryWorksheetLibrary';
import {januaryPresentations,learnerPresentationText} from '@/lib/learning/januaryPresentations';
import {januaryPackLessons} from '@/lib/learning/januaryTeachingPack';
import {januaryWorksheets} from '@/lib/learning/januaryWorksheets';
const download=vi.hoisted(()=>vi.fn());
vi.mock('@/lib/downloadText',()=>({downloadText:download}));
afterEach(()=>{cleanup();vi.clearAllMocks();});
describe('January presentation drafts',()=>{
 it('maps every original presentation to one existing lesson and worksheet, with separate tutor notes',()=>{
  expect(januaryPackLessons).toHaveLength(62);
  expect(januaryPresentations).toHaveLength(januaryPackLessons.length);
  expect(new Set(januaryPresentations.map(p=>p.lessonId)).size).toBe(januaryPackLessons.length);
  expect(januaryPresentations.map(p=>p.lessonId).sort()).toEqual(januaryPackLessons.map(l=>l.id).sort());
  for(const p of januaryPresentations){
   expect(januaryPackLessons.some(l=>l.id===p.lessonId)).toBe(true);
   expect(januaryWorksheets.some(w=>w.lessonId===p.lessonId)).toBe(true);
   expect(p.slides).toHaveLength(4);
   const text=learnerPresentationText(p.lessonId)!;
   for(const s of p.slides){expect(text).toContain(s.body);expect(text).not.toContain(s.tutorNote);}
  }
  expect(learnerPresentationText('unknown')).toBeNull();
  for(const id of ['jan-ielts-listen-map','jan-ielts-listen-forms','jan-ielts-timed-listening']){
   const script=januaryPresentations.find(p=>p.lessonId===id)!.slides[1].tutorNote;
   expect(script).toContain('Original');expect(learnerPresentationText(id)).not.toContain(script);
  }
  expect(learnerPresentationText('ielts-listening')).not.toContain('Thursday at eleven thirty');
  expect(januaryPresentations.find(p=>p.lessonId==='ielts-listening')?.slides[1].tutorNote).toContain('Thursday at eleven thirty');
 });
 it('filters the existing resource workspace, navigates slides and resets separate tutor notes',()=>{
  render(<JanuaryWorksheetLibrary/>);
  fireEvent.click(screen.getByText(/Original practice worksheets/));
  fireEvent.click(screen.getByLabelText(/Only resources with presentation drafts/));
  const select=screen.getByLabelText('Companion worksheet');
  expect(within(select).getAllByRole('option')).toHaveLength(14);
  fireEvent.change(select,{target:{value:'school-linear'}});
  const preview=screen.getByRole('region',{name:'Original teaching presentation'});
  expect(within(preview).getByRole('button',{name:'Previous slide'})).toBeDisabled();
  fireEvent.click(within(preview).getByRole('button',{name:'Show separate tutor note'}));
  expect(within(preview).getByLabelText('Tutor guidance')).toBeInTheDocument();
  fireEvent.click(within(preview).getByRole('button',{name:'Next slide'}));
  expect(within(preview).queryByLabelText('Tutor guidance')).toBeNull();
  expect(within(preview).getByText('Model a new problem')).toBeInTheDocument();
  fireEvent.click(within(preview).getByRole('button',{name:'Download slide-ready learner text'}));
  expect(download).toHaveBeenCalledExactlyOnceWith('unipathway-school-linear-slides-draft.txt',learnerPresentationText('school-linear'));
  fireEvent.change(select,{target:{value:'school-physics'}});
  expect(within(screen.getByRole('region',{name:'Original teaching presentation'})).getByText('Recall speed')).toBeInTheDocument();
 });
});
