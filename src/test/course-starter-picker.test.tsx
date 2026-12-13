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

it('filters proposed weeks and opens an existing reference instead of creating another draft',()=>{
 const apply=vi.fn(),open=vi.fn();
 const draft=januaryDraft('jan-ielts-task1-academic')!;
 render(<CourseStarterPicker disabled={false} onApply={apply} onOpenExisting={open} existing={[{id:'stored',title:'Reviewed academic example',body:draft.body,status:'draft',revision:3}]}/>);
 fireEvent.change(screen.getByLabelText('Starter study area'),{target:{value:'ielts'}});
 fireEvent.change(screen.getByLabelText('Proposed teaching week'),{target:{value:'4'}});
 const select=screen.getByLabelText('Starter lesson');
 expect(within(select).getAllByRole('option')).toHaveLength(7);
 fireEvent.change(select,{target:{value:'jan-ielts-task1-academic'}});
 const preview=screen.getByRole('article',{name:'Starter preview'});
 expect(within(preview).queryByRole('button',{name:'Prepare editable draft'})).toBeNull();
 expect(within(preview).getByText(/Reviewed academic example · draft · version 3/)).toBeInTheDocument();
 fireEvent.click(within(preview).getByRole('button',{name:/Open existing lesson/}));
 expect(open).toHaveBeenCalledExactlyOnceWith('stored');expect(apply).not.toHaveBeenCalled();
 fireEvent.click(screen.getByLabelText('Hide starters already recorded in this module'));
 expect(select).toHaveValue('');expect(within(select).queryByRole('option',{name:draft.title})).toBeNull();
 fireEvent.change(screen.getByLabelText('Search lesson starters'),{target:{value:'no matching starter'}});
 expect(screen.getByText('No starter matches these filters. Change the area, week or search.')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Clear starter filters'}));
 expect(screen.getByLabelText('Proposed teaching week')).toHaveValue('all');
 expect(screen.getByLabelText('Hide starters already recorded in this module')).not.toBeChecked();
});
it('does not hide an archived reference, but blocks another draft when two live references are visible',()=>{
 const apply=vi.fn(),draft=januaryDraft('school-linear')!;
 const old={id:'old',title:'Archived version',body:draft.body,status:'archived' as const,revision:4};
 const live={id:'current',title:'Current draft',body:draft.body,status:'draft' as const,revision:1};
 const v=render(<CourseStarterPicker disabled={false} onApply={apply} existing={[old]}/>);
 fireEvent.change(screen.getByLabelText('Starter lesson'),{target:{value:'school-linear'}});
 expect(screen.getByRole('button',{name:'Prepare editable draft'})).toBeEnabled();
 v.rerender(<CourseStarterPicker disabled={false} onApply={apply} existing={[old,live,{...live,id:'duplicate'}]}/>);
 expect(screen.queryByRole('button',{name:'Prepare editable draft'})).toBeNull();
 expect(screen.getByText(/Multiple active lessons use this reference/)).toBeInTheDocument();
});
