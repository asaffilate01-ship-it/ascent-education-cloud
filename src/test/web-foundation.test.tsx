import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {runInNewContext} from 'node:vm';
import WebFoundationDesk from '@/components/learning/WebFoundationDesk';
import {webSessions,webWeeks} from '@/data/web-foundation-drafts';
import {verifyWebFoundation,webLearnerDraft,webTutorDraft} from '@/lib/learning/webFoundation';

const download=vi.hoisted(()=>vi.fn());
vi.mock('@/lib/downloadText',()=>({downloadText:download}));
afterEach(()=>{cleanup();vi.clearAllMocks();});
it('validates all 24 exact references, source examples and separate learner/tutor materials',()=>{
 const sessions=verifyWebFoundation();
 expect(sessions).toHaveLength(24);
 expect(webWeeks.map((_,i)=>sessions.filter(s=>s.week===i+1).length)).toEqual(Array(8).fill(3));
 expect(new Set(sessions.map(s=>s.id)).size).toBe(24);
 expect(sessions.flatMap(s=>s.practice)).toHaveLength(48);
 for(const row of sessions){
  expect(webLearnerDraft(row)).toContain(row.example);
  for(const task of row.practice)expect(webLearnerDraft(row)).toContain(task);
  expect(webLearnerDraft(row)).not.toContain(row.tutorReview);
  expect(webTutorDraft(row)).toContain(row.tutorReview);
  expect(webTutorDraft(row)).toContain(row.observation);
  expect(webTutorDraft(row)).toContain('not a formal grade');
 }
 expect(()=>verifyWebFoundation(sessions.slice(1))).toThrow();
 expect(()=>verifyWebFoundation([...sessions.slice(0,-1),sessions[0]])).toThrow();
});
it('checks exact console results from the four original checked-in JavaScript examples',()=>{
 // Trusted, reviewed source fixtures only. A VM is not a sandbox for arbitrary learner code.
 const examples=webSessions.filter(s=>s.kind==='javascript');
 expect(examples).toHaveLength(4);
 for(const row of examples){
  const logs:string[]=[];
  runInNewContext(row.example,{console:{log:(...values:unknown[])=>logs.push(values.map(String).join(' '))}},{timeout:1000});
  expect(logs.join('\n'),row.id).toBe(row.observation);
 }
});
it('opens exact sessions, shows source as text, separates tutor exports and clears stale selections',()=>{
 render(<WebFoundationDesk/>);
 fireEvent.click(screen.getByRole('button',{name:'Open web pathway'}));
 const select=screen.getByLabelText('Proposed web teaching week');
 expect(within(select).getAllByRole('option')).toHaveLength(8);
 fireEvent.change(select,{target:{value:'6'}});
 const trigger=screen.getByRole('button',{name:'Preview web session: DOM selection and safe text'});
 fireEvent.click(trigger);
 const panel=screen.getByRole('article',{name:'Selected web lesson draft'});
 expect(within(panel).getByRole('heading',{name:'DOM selection and safe text'})).toHaveFocus();
 expect(within(panel).getByLabelText('Worked web example source')).toHaveTextContent('textContent');
 expect(panel.querySelector('script')).toBeNull();
 expect(within(panel).queryByLabelText('Expected web observation')).toBeNull();
 fireEvent.click(within(panel).getByRole('button',{name:'Reveal expected observation'}));
 expect(within(panel).getByLabelText('Expected web observation')).toHaveTextContent('literal text');
 fireEvent.click(within(panel).getByRole('button',{name:'Download web learner draft'}));
 fireEvent.click(within(panel).getByRole('button',{name:'Download web tutor draft'}));
 const row=webSessions.find(s=>s.id==='UP-WEB-FND-W06-S1')!;
 expect(download.mock.calls).toEqual([[row.id.toLowerCase()+'-learner-draft.txt',webLearnerDraft(row)],[row.id.toLowerCase()+'-tutor-review.txt',webTutorDraft(row)]]);
 fireEvent.click(within(panel).getByRole('button',{name:'Close web session'}));
 expect(trigger).toHaveFocus();
 fireEvent.click(trigger);
 fireEvent.click(screen.getByRole('button',{name:'Next web week'}));
 expect(select).toHaveValue('7');
 expect(screen.queryByRole('article',{name:'Selected web lesson draft'})).toBeNull();
});
