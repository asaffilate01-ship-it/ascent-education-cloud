import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {batch,checkedProposals,candidates} from '@/lib/learning/intakeReview';
import CandidateNotes from '@/pages/office/CandidateNotes';

const rpc=vi.hoisted(()=>vi.fn());
vi.mock('@/lib/db',()=>({db:{rpc}}));
afterEach(()=>{cleanup();vi.clearAllMocks()});
const p={tenant_id:'a',id:'p',course_number:'UP-L3-ACC',title:'Accounting',status:'active',awarding_body:'IAB'};
const m={tenant_id:'a',id:'m',programme_id:'p',code:'ACC301',title:'Bookkeeping',status:'active'};
const row={batch,tenant_id:'a',programme_id:'p',module_id:'m',programme_code:p.course_number,module_code:m.code,module_title:m.title,
 lesson_sections:['Opening · 10 min','Tutor explanation · 15 min','Paired exercise · 20 min','Tutor key','Evidence to retain'].map((label,i)=>({label,text:'Synthetic'+i})),room:'MAIN20',capacity:20,proposed_on:'2027-01-04',start_time:'09:00:00',end_time:'10:30:00'};
it('matches only the original programme, title, tenant, room and time',()=>{
 expect(checkedProposals([row],'a',[p],[m])).toEqual([row]);
 for(const change of [{module_code:'BUS407'},{tenant_id:'b'},{module_title:'Other'},{programme_id:'q'},{room:'unknown'},{capacity:10},{proposed_on:'2027-01-10'},{end_time:'09:30'},{lesson_sections:[]}]){
  expect(()=>checkedProposals([{...row,...change}],'a',[p],[m])).toThrow();
 }
 expect(()=>checkedProposals([row,row],'a',[p],[m])).toThrow();
 expect(()=>checkedProposals([row,{...row,module_id:'n',module_code:'ACC302',start_time:'09:30',end_time:'11:00'}],'a',[p],[m,{...m,id:'n',code:'ACC302'}])).toThrow();
 expect(Object.values(candidates).map(c=>c.reference)).toEqual(['601/9058/9','603/4781/8','603/4791/0']);
});
it('keeps application responses out of the checklist and saves only after confirmation',async()=>{
 rpc.mockResolvedValue({data:{tenant:'a',candidate:'id',notes:[]}});
 render(<MemoryRouter><CandidateNotes candidate="id" tenant="a" form={{education:'private response',cv:'private CV'}}/></MemoryRouter>);
 fireEvent.click(screen.getByText('Load notes'));
 fireEvent.click(await screen.findByText('Prepare verification note'));
 expect(rpc).toHaveBeenCalledTimes(1);
 const value=(screen.getByRole('textbox') as HTMLTextAreaElement).value;
 expect(value).toContain('Verification pending');
 expect(value).toContain('Teaching credentials');
 expect(value).not.toContain('private');
 fireEvent.click(screen.getByText('Save note'));
 expect(rpc).toHaveBeenLastCalledWith('january_tutor_notes',{p_id:'id',p_body:value});
});

it('passes shared-room proposals across programmes to review while preserving programme and centre checks',()=>{
 const otherProgramme={...p,id:'q',course_number:'UP-L4-BUS'};
 const otherModule={...m,id:'n',programme_id:'q',code:'BUS401',title:'Business'};
 const other={...row,programme_id:'q',programme_code:otherProgramme.course_number,module_id:'n',
  module_code:otherModule.code,module_title:otherModule.title,start_time:'09:30',end_time:'11:00'};
 const check=(second:typeof other)=>checkedProposals([row,second],'a',[p,otherProgramme],[m,otherModule]);
 expect(check(other)).toEqual([row,other]);
 expect(()=>check({...other,tenant_id:'b'})).toThrow();
 expect(()=>check({...other,capacity:10})).toThrow();
});

it('rejects a changed January source or destination and excludes the proposed room and time',async()=>{
 const {prepareLesson}=await import('@/lib/learning/lessonPreparation');
 const valid=prepareLesson('a',m.id,[p],[m],[row]);
 expect(valid.body).toContain('Synthetic0');
 expect(valid.body).not.toMatch(/Synthetic[134]/);
 expect(valid.retained).toBe(3);
 expect(valid.body).not.toMatch(/MAIN20|09:00|2027-01/);
 for(const changes of [{tenant_id:'b'},{programme_id:'other'},{module_id:'b'},{module_code:'BUS407'},{lesson_sections:[]}]){
 expect(()=>prepareLesson('a',m.id,[p],[m],[{...row,...changes}])).toThrow();
 }
 expect(()=>prepareLesson('a','other',[p],[m],[row])).toThrow();
 expect(()=>prepareLesson('a',m.id,[p],[m],[row,row])).toThrow();
});

it('records outstanding checks without granting credentials or membership',async()=>{
 rpc.mockResolvedValue({data:{tenant:'a',candidate:'id',notes:[]}});
 render(<MemoryRouter><CandidateNotes candidate="id" tenant="a" form={{cv:'do not copy'}}/></MemoryRouter>);
 fireEvent.click(screen.getByText('Load notes'));
 fireEvent.click(await screen.findByText('Record verification progress'));
 fireEvent.change(screen.getByLabelText('Availability and timetable conflicts'),{target:{value:'Request clarification'}});
 fireEvent.change(screen.getByLabelText('Next review action'),{target:{value:'Recheck proposed hours'}});
 fireEvent.click(screen.getByText('Prepare verification note'));
 const note=(screen.getByRole('textbox') as HTMLTextAreaElement).value;
 expect(note).toContain('Availability and timetable conflicts — Request clarification');
 expect(note).toContain('Centre membership and MFA — Pending');
 expect(note).toContain('Next action — Recheck proposed hours');
 expect(note).not.toContain('do not copy');
 expect(rpc).toHaveBeenCalledTimes(1);
});
