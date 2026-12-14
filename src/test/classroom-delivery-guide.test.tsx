import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import JanuaryWorksheetLibrary from '@/components/learning/JanuaryWorksheetLibrary';
import {classroomDeliveryGuides,classroomDeliveryGuideFor} from '@/lib/learning/classroomDeliveryGuides';
import {januaryPackLessons} from '@/lib/learning/januaryTeachingPack';
import {worksheetHandout} from '@/lib/learning/januaryWorksheets';
const download=vi.hoisted(()=>vi.fn());
vi.mock('@/lib/downloadText',()=>({downloadText:download}));
afterEach(()=>{cleanup();vi.clearAllMocks();});
it('has complete unique substantive staff delivery guides for all 62 existing lesson and worksheet references',()=>{
 expect(januaryPackLessons).toHaveLength(62);
 expect(classroomDeliveryGuides).toHaveLength(januaryPackLessons.length);
 expect(new Set(classroomDeliveryGuides.map(g=>g.lessonId)).size).toBe(januaryPackLessons.length);
 expect(classroomDeliveryGuides.map(g=>g.lessonId).sort()).toEqual(januaryPackLessons.map(l=>l.id).sort());
 for(const g of classroomDeliveryGuides){
  expect(januaryPackLessons.some(l=>l.id===g.lessonId)).toBe(true);
  const learner=worksheetHandout(g.lessonId)!;
  expect(learner).toBeTruthy();expect(learner).not.toContain(g.review);
  for(const text of [g.before,g.during,g.after,g.review])expect(text.length).toBeGreaterThan(75);
 }
 for(const id of ['jan-ielts-listen-map','jan-ielts-listen-forms','jan-ielts-timed-listening']){
  const guide=classroomDeliveryGuideFor(id)!;
  expect(guide.during).toMatch(/Tutor/);expect(worksheetHandout(id)).not.toContain(guide.during);
 }
 expect(classroomDeliveryGuideFor('unknown')).toBeUndefined();
});
it('filters resources and exports an explicitly tutor-only draft without changing the learner handout',()=>{
 render(<JanuaryWorksheetLibrary/>);
 fireEvent.click(screen.getByText(/Original practice worksheets/));
 fireEvent.click(screen.getByLabelText(/Only resources with tutor delivery guides/));
 fireEvent.change(screen.getByLabelText('Worksheet study area'),{target:{value:'ielts'}});
 const select=screen.getByLabelText('Companion worksheet');
 expect(within(select).getAllByRole('option')).toHaveLength(28);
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
