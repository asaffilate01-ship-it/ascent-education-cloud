import {describe,expect,it} from 'vitest';
import {programmeEnrolmentCounts} from '@/lib/learning/programmeEnrolmentCounts';
const programmes=[{id:'p1',tenant_id:'t1',enrolled:50},{id:'p2',tenant_id:'t1',enrolled:30}];
const enrolment={id:'e1',tenant_id:'t1',programme_id:'p1',status:'active'};
describe('programme enrolment evidence',()=>{
 it('counts current enrolment rows and leaves other programmes at zero regardless of stored counters',()=>{
  const result=programmeEnrolmentCounts('t1',programmes,[enrolment]);
  expect(result?.total).toBe(1);expect([...result!.counts]).toEqual([['p1',1],['p2',0]]);
 });
 it('preserves a verified empty result',()=>expect(programmeEnrolmentCounts('t1',programmes,[])?.total).toBe(0));
 it('rejects foreign, duplicate, inactive and unknown programme rows',()=>{
  for(const rows of [[{...enrolment,tenant_id:'t2'}],[enrolment,enrolment],[{...enrolment,status:'withdrawn'}],[{...enrolment,programme_id:'unknown'}]])expect(programmeEnrolmentCounts('t1',programmes,rows)).toBeNull();
  expect(programmeEnrolmentCounts('t1',[programmes[0],programmes[0]],[])).toBeNull();
 });
});
