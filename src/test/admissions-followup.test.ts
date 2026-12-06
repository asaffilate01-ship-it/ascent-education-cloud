import {describe,expect,it} from 'vitest';
import {followUpQueue,matchesFollowUp} from '@/lib/admissionsFollowUp';
const now=Date.parse('2026-12-04T12:00:00Z');
const base={id:'a',tenant_id:'centre-a',stage:'lead',created_at:'2026-12-02T12:00:00Z',updated_at:'2026-12-04T11:00:00Z',counsellor:null};
describe('admissions follow-up priorities',()=>{
 it('uses creation for new leads and updates for other early stages',()=>{
  const rows=[base,{...base,id:'b',stage:'contacted',counsellor:'Counsellor'}];
  const queue=followUpQueue(rows,'centre-a',now);
  expect(queue.map(r=>[r.application.id,r.hours,r.aging,r.basis])).toEqual([['a',48,true,'created'],['b',1,false,'updated']]);
  expect(queue.filter(r=>matchesFollowUp(r,'unassigned')).map(r=>r.application.id)).toEqual(['a']);
 });
 it('does not infer an age from invalid or future timestamps',()=>{
  const queue=followUpQueue([{...base,id:'invalid',created_at:'bad'},{...base,id:'future',created_at:'2026-12-05T00:00:00Z'}],'centre-a',now);
  expect(queue.every(r=>r.hours===null&&!r.aging)).toBe(true);
  expect(queue.filter(r=>matchesFollowUp(r,'unknown'))).toHaveLength(2);
 });
 it('excludes other centres and closed or later-stage applications',()=>{
  const rows=[base,{...base,id:'foreign',tenant_id:'centre-b'},{...base,id:'closed',stage:'lost'},{...base,id:'enrolled',stage:'enrolled'},{...base,id:'later',stage:'applied'}];
  expect(followUpQueue(rows,'centre-a',now).map(r=>r.application.id)).toEqual(['a']);
  expect(followUpQueue(rows,'',now)).toEqual([]);
 });
});
