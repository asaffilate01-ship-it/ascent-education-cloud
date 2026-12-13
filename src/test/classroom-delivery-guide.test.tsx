import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import JanuaryWorksheetLibrary from '@/components/learning/JanuaryWorksheetLibrary';
import {classroomDeliveryGuides,classroomDeliveryGuideFor} from '@/lib/learning/classroomDeliveryGuides';
import {januaryPackLessons} from '@/lib/learning/januaryTeachingPack';
import {worksheetHandout} from '@/lib/learning/januaryWorksheets';
const download=vi.hoisted(()=>vi.fn());
vi.mock('@/lib/downloadText',()=>({downloadText:download}));
afterEach(()=>{cleanup();vi.clearAllMocks();});
it('has 12 unique substantive staff delivery guides with existing lesson and worksheet references',()=>{
 expect(classroomDeliveryGuides).toHaveLength(12);
 expect(new Set(classroomDeliveryGuides.map(g=>g.lessonId)).size).toBe(12);
 for(const g of classroomDeliveryGuides){
  expect(januaryPackLessons.some(l=>l.id===g.lessonId)).toBe(true);
  const learner=worksheetHandout(g.lessonId)!;
  expect(learner).toBeTruthy();expect(learner).not.toContain(g.review);
  for(const text of [g.before,g.during,g.after,g.review])expect(text.length).toBeGreaterThan(75);
 }
 expect(classroomDeliveryGuideFor('unknown')).toBeUndefined();
});
it('filters resources and exports an explicitly tutor-only draft without changing the learner handout',()=>{
 render(<JanuaryWorksheetLibrary/>);
 fireEvent.click(screen.getByText(/Original practice worksheets/));
 fireEvent.click(screen.getByLabelText(/Only resources with tutor delivery guides/));
 fireEvent.change(screen.getByLabelText('Worksheet study area'),{target:{value:'ielts'}});
 const select=screen.getByLabelText('Companion worksheet');
 expect(within(select).getAllByRole('option')).toHaveLength(3);
 fireEvent.change(select,{target:{value:'ielts-listening'}});
 fireEvent.click(screen.getByText(/Tutor delivery guide · prepare/));
 expect(screen.getByText('Before the session')).toBeInTheDocument();
 expect(screen.getByText('Tutor-only review and feedback')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Download tutor-only delivery draft'}));
 expect(download).toHaveBeenCalledTimes(1);
 expect(download.mock.calls[0][0]).toBe('unipathway-ielts-listening-tutor-delivery-draft.txt');
 expect(download.mock.calls[0][1]).toContain('TUTOR-ONLY DELIVERY REVIEW DRAFT');
 expect(download.mock.calls[0][1]).toContain('Tuesday at ten fifteen');
 expect(worksheetHandout('ielts-listening')).not.toContain('room seven');
});
