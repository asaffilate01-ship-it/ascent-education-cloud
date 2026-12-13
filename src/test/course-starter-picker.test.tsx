import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import CourseStarterPicker from '@/components/learning/CourseStarterPicker';
import {courseStarters,starterAreas,starterDraft} from '@/lib/learning/courseStarters';
import {januaryDraft} from '@/lib/learning/januaryTeachingPack';
import {lessonPreparationMarker} from '@/lib/learning/sharedTeachingObjectives';

afterEach(cleanup);
describe('original course starter library',()=>{
 it('covers the four January preparation areas with unique substantive, review-required drafts',()=>{
  expect(courseStarters).toHaveLength(24);
  expect(new Set(courseStarters.map(s=>s.id)).size).toBe(24);
  expect(starterAreas.map(a=>courseStarters.filter(s=>s.area===a.id).length)).toEqual([7,4,4,9]);
  for(const lesson of courseStarters){
   const draft=starterDraft(lesson.id)!;
   expect(draft.title.length).toBeLessThanOrEqual(200);
   expect(lesson.teaching.length).toBeGreaterThan(100);
   expect(draft.body).toContain(lessonPreparationMarker);
   expect(draft.body).toContain(lesson.objective);
   expect(draft.body).toContain(lesson.practice);
   expect(draft.body).toContain(lesson.review);
   expect(draft.body).toContain('not an official syllabus');
  }
  expect(starterDraft('unknown')).toBeNull();
 });
 it('requires an explicit choice and application, resets cross-area selection and respects disabled state',()=>{
  const apply=vi.fn();
  const view=render(<CourseStarterPicker disabled={false} onApply={apply}/>);
  fireEvent.click(screen.getByText(/Original course starter library/));
  const area=screen.getByLabelText('Starter study area'),lesson=screen.getByLabelText('Starter lesson');
  expect(apply).not.toHaveBeenCalled();
  fireEvent.change(lesson,{target:{value:'school-linear'}});
  expect(screen.getByRole('article',{name:'Starter preview'})).toHaveTextContent('Mathematics: linear equations');
  expect(apply).not.toHaveBeenCalled();
  fireEvent.change(area,{target:{value:'technology'}});
  expect(lesson).toHaveValue('');
  expect(screen.queryByRole('article',{name:'Starter preview'})).toBeNull();
  fireEvent.change(lesson,{target:{value:'tech-python'}});
  fireEvent.click(within(screen.getByRole('article',{name:'Starter preview'})).getByRole('button',{name:'Prepare editable draft'}));
  expect(apply).toHaveBeenCalledExactlyOnceWith(januaryDraft('tech-python'));
  view.rerender(<CourseStarterPicker disabled onApply={apply}/>);
  expect(screen.getByRole('button',{name:'Prepare editable draft'})).toBeDisabled();
  expect(area).toBeDisabled();expect(lesson).toBeDisabled();
 });
 it('shows the proposed track-specific module without claiming a live match or applying automatically',()=>{
  const apply=vi.fn();
  render(<CourseStarterPicker disabled={false} onApply={apply}/>);
  fireEvent.change(screen.getByLabelText('Starter study area'),{target:{value:'ielts'}});
  fireEvent.change(screen.getByLabelText('Starter lesson'),{target:{value:'jan-ielts-task1-general'}});
  const preview=screen.getByRole('article',{name:'Starter preview'});
  expect(preview).toHaveTextContent('UP-IELTS-GENERAL-W04');
  expect(preview).toHaveTextContent('Not verified live');
  expect(preview).not.toHaveTextContent('UP-IELTS-ACADEMIC-W04');
  expect(apply).not.toHaveBeenCalled();
  fireEvent.click(within(preview).getByRole('button',{name:'Prepare editable draft'}));
  expect(apply).toHaveBeenCalledExactlyOnceWith(januaryDraft('jan-ielts-task1-general'));
 });
});
