import {it,expect} from 'vitest';
import {intakeCoverage,needsReview,type Slot} from '@/lib/learning/intakeCoverage';
const row={module_id:'m',programme_id:'p',tenant_id:'c',module_code:'M',module_title:'Computing',programme_code:'UP-SCH-TECH',room:'MAIN20',capacity:20,proposed_on:'2027-01-04',start_time:'09:00',end_time:'10:30',lesson_sections:[],batch:'jan-2027-v1'};
const unit={tenant_id:'c',programme_id:'p',id:'m',lecturer_id:'a'};
const lesson={tenant_id:'c',id:'l',module_id:'m',status:'published'};
const slot:Slot={tenant_id:'c',id:'s',lecturer_id:'b',module_id:'n',room:' main20 ',day_of_week:1,effective_from:'2026-12-01',effective_until:null,start_time:'09:30',end_time:'11:00',is_active:true};
it('separates published counts, staffing and cross-school tutor conflicts',()=>{
 const result=intakeCoverage('c',[row,{...row,module_id:'n',programme_id:'q',room:'ROOM10B'}],[unit,{...unit,id:'n',programme_id:'q'}],[lesson],[]);
 expect(result.get('m')).toEqual({published:1,assigned:true,privateOutline:true,conflicts:1});
 expect(needsReview(result.get('n')!,'content')).toBe(true);
 expect(needsReview(result.get('m')!,'staff')).toBe(false);
});
it('checks room, module and tutor independently with local dates and half-open times',()=>{
 const count=(change:Partial<Slot>)=>intakeCoverage('c',[row],[unit],[],[{...slot,...change}]).get('m')!.conflicts;
 expect(count({})).toBe(1);
 expect(count({room:null,lecturer_id:'a'})).toBe(1);
 expect(count({room:null,module_id:'m'})).toBe(1);
 expect(count({day_of_week:2})).toBe(0);
 expect(count({effective_until:'2027-01-03'})).toBe(0);
 expect(count({start_time:'10:30'})).toBe(0);
 expect(intakeCoverage('c',[row],[{...unit,lecturer_id:null}],[],[{...slot,room:null,lecturer_id:null}]).get('m')!.conflicts).toBe(0);
});
it('withholds counts on missing, stale, duplicate or cross-centre records',()=>{
 expect(()=>intakeCoverage('c',[row],[],[],[])).toThrow();
 expect(()=>intakeCoverage('c',[row],[unit],[lesson,lesson],[])).toThrow();
 expect(()=>intakeCoverage('c',[row],[unit],[{...lesson,status:'draft'}],[])).toThrow();
 expect(()=>intakeCoverage('c',[row],[unit],[],[{...slot,tenant_id:'other'}])).toThrow();
 expect(()=>intakeCoverage('c',[row],[unit],[],[{...slot,start_time:'invalid'}])).toThrow();
});
