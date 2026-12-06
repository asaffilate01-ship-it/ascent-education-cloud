import {describe,it,expect} from 'vitest';
import {readWaitWorkspace,waitReceipt,waitingStatus,type WaitRequest} from './ieltsWaitlist';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const t=id(1),u=id(2);
const row:WaitRequest={id:id(3),tenant_id:t,student_id:u,student_name:null,topic:'speaking',mode:'online',status:'waiting',revision:1,requested_at:'2026-12-06T12:00:00Z',expires_at:'2027-01-05T12:00:00Z',fulfilled_slot:null,matching_count:1};
const data={tenant_id:t,actor_id:u,role:'student',enabled:true,eligible:true,requests:[row]};
describe('tutorial waiting list',()=>{
 it('verifies scope, matching status and exact action receipts',()=>{
  expect(readWaitWorkspace(data,t,u,'student').requests).toEqual([row]);expect(waitingStatus(row,Date.parse('2027-01-06T12:00:00Z'))).toBe('expired');
  expect(waitReceipt({...row,revision:2,status:'withdrawn'},t,u,row.id,2,'speaking','online','withdrawn')).toBe(true);
  expect(waitReceipt({...row,revision:2,status:'withdrawn'},t,u,row.id,2,'writing','online','withdrawn')).toBe(false);
 });
 it('rejects foreign participants, leaked names, duplicates and unverified notices',()=>{
  for(const value of [{...data,requests:[{...row,student_id:id(9)}]},{...data,requests:[{...row,student_name:'Other learner'}]},{...data,requests:[row,row]},{...data,enabled:false},{...data,requests:[{...row,status:'fulfilled'}]},{...data,requests:[{...row,matching_count:-1}]}])expect(()=>readWaitWorkspace(value,t,u,'student')).toThrow();
 });
});
