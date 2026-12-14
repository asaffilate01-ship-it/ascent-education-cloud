import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import JanuaryWorksheetLibrary from '@/components/learning/JanuaryWorksheetLibrary';
import {communityPromptFor} from '@/lib/learning/communityPrompts';
const download=vi.hoisted(()=>vi.fn());
vi.mock('@/lib/downloadText',()=>({downloadText:download}));
afterEach(()=>{cleanup();vi.clearAllMocks();});
it('previews and exports only the learner-facing discussion draft in the existing academic resource library',()=>{
 render(<JanuaryWorksheetLibrary initialLessonId="jan-ielts-task1-general"/>);
 const panel=screen.getByRole('article',{name:'Worksheet preparation'});
 fireEvent.click(within(panel).getByText('Original discussion activity'));
 const entry=communityPromptFor('jan-ielts-task1-general')!;
 expect(within(panel).getByText(entry.prompt)).toBeInTheDocument();
 fireEvent.click(within(panel).getByRole('button',{name:'Download discussion prompt draft'}));
 expect(download).toHaveBeenCalledTimes(1);
 expect(download.mock.calls[0][0]).toBe('unipathway-jan-ielts-task1-general-discussion-draft.txt');
 expect(download.mock.calls[0][1]).toContain(entry.prompt);
 expect(download.mock.calls[0][1]).not.toContain(entry.tutorReview);
});
