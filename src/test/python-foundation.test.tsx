import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import PythonFoundationDesk from '@/components/learning/PythonFoundationDesk';
import {verifyPythonFoundation,pythonLearnerDraft,pythonTutorDraft} from '@/lib/learning/pythonFoundation';
const download=vi.hoisted(()=>vi.fn());
vi.mock('@/lib/downloadText',()=>({downloadText:download}));
afterEach(()=>{cleanup();vi.clearAllMocks();});
it('contains 24 unique course-specific sessions, three per week, with separate learner and tutor drafts',()=>{
 const course=verifyPythonFoundation();
 expect(course.sessions).toHaveLength(24);
 expect(new Set(course.sessions.map(s=>s.id)).size).toBe(24);
 expect(course.weeks.map(w=>course.sessions.filter(s=>s.week===w.week).length)).toEqual(Array(8).fill(3));
 expect(course.sessions.flatMap(s=>s.practice)).toHaveLength(48);
 for(const s of course.sessions){
  expect(pythonLearnerDraft(s)).toContain(s.code);
  expect(pythonLearnerDraft(s)).toContain(s.output);
  expect(pythonLearnerDraft(s)).not.toContain(s.tutorReview);
  expect(pythonTutorDraft(s)).toContain(s.tutorReview);
  expect(pythonTutorDraft(s)).toContain('not a formal grade');
 }
});
it('selects exact session, reveals worked output only on request and clears selection across weeks',()=>{
 render(<PythonFoundationDesk/>);
 fireEvent.click(screen.getByRole('button',{name:'Open Python pathway'}));
 const weeks=screen.getByRole('group',{name:'Python proposed weeks'});
 expect(within(weeks).getAllByRole('button')).toHaveLength(8);
 fireEvent.click(within(weeks).getByRole('button',{name:/Week 6/}));
 fireEvent.click(screen.getByRole('button',{name:'Preview session: CSV records in memory'}));
 const panel=screen.getByRole('article',{name:'Selected Python lesson draft'});
 expect(within(panel).getByRole('heading',{name:'CSV records in memory'})).toHaveFocus();
 expect(within(panel).queryByLabelText('Worked example output')).toBeNull();
 fireEvent.click(within(panel).getByRole('button',{name:'Reveal worked output'}));
 expect(within(panel).getByLabelText('Worked example output')).toHaveTextContent('2 35');
 fireEvent.click(within(panel).getByRole('button',{name:'Download Python learner draft'}));
 fireEvent.click(within(panel).getByRole('button',{name:'Download Python tutor draft'}));
 const s=verifyPythonFoundation().sessions.find(s=>s.id==='UP-PY-FND-W06-S2')!;
 expect(download.mock.calls[0]).toEqual(['up-py-fnd-w06-s2-learner-draft.txt',pythonLearnerDraft(s)]);
 expect(download.mock.calls[1]).toEqual(['up-py-fnd-w06-s2-tutor-review.txt',pythonTutorDraft(s)]);
 fireEvent.click(within(weeks).getByRole('button',{name:/Week 8/}));
 expect(screen.queryByRole('article',{name:'Selected Python lesson draft'})).toBeNull();
 expect(screen.getByRole('button',{name:'Preview session: Capstone implementation'})).toBeInTheDocument();
});
