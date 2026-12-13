import {describe,it,expect} from 'vitest';
import {savedTeachingWeek} from '@/lib/teachingPlan';
const slot={id:'s1',module_id:'m1',day_of_week:1,start_time:'09:00',end_time:'10:30',effective_from:'2026-12-01',effective_until:null,is_active:true};
describe('Pakistan-local teaching week',()=>{
 it('crosses Sunday UTC into Pakistan Monday and respects effective dates',()=>{
  const week=savedTeachingWeek([slot,{...slot,id:'s2',day_of_week:2,effective_until:'2026-12-13'},{...slot,id:'s3',day_of_week:7,is_active:false},{...slot,id:'s4',day_of_week:4,start_time:'11:00',end_time:'12:00'}],new Date('2026-12-13T20:30:00Z'));
  expect(week.map(d=>d.date)).toEqual(['2026-12-14','2026-12-15','2026-12-16','2026-12-17','2026-12-18','2026-12-19','2026-12-20']);
  expect(week.map(d=>d.slots.length)).toEqual([1,0,0,1,0,0,0]);
  expect(week.reduce((n,d)=>n+d.hours,0)).toBe(2.5);
 });
 it('supports week offsets across a year boundary and denies duplicate slot IDs',()=>{
  expect(savedTeachingWeek([],new Date('2026-12-28T08:00:00Z'),1)[0].date).toBe('2027-01-04');
  expect(()=>savedTeachingWeek([slot,slot])).toThrow(/Duplicate/);
  expect(()=>savedTeachingWeek([],new Date(),5)).toThrow(/Invalid/);
 });
});
