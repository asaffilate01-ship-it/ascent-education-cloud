import {it,expect} from 'vitest';
import {intakeCoverage,needsReview,type Slot} from '@/lib/learning/intakeCoverage';
const row={module_id:'m',programme_id:'p',tenant_id:'c',module_code:'M',module_title:'Computing',programme_code:'UP-SCH-TECH',room:'MAIN20',capacity:20,proposed_on:'2027-01-04',start_time:'09:00',end_time:'10:30',lesson_sections:[],batch:'jan-2027-v1'};
const unit={tenant_id:'c',programme_id:'p',id:'m',lecturer_id:'a'};
const lesson={tenant_id:'c',id:'l',module_id:'m',status:'published'};
const slot:Slot={tenant_id:'c',id:'s',lecturer_id:'b',module_id:'n',room:' main20 ',day_of_week:1,effective_from:'2026-12-01',effective_until:null,start_time:'09:30',end_time:'11:00',is_active:true};
it('separates published counts, staffing and cross-school tutor conflicts',()=>{
 const result=intakeCoverage('c',[row,{...row,module_id:'n',programme_id:'q',room:'ROOM10B'}],[unit,{...unit,id:'n',programme_id:'q'}],[lesson],[]);
 expect(result.get('m')).toEqual({published:1,assigned:true,privateOutline:true,conflicts:1,roomConflicts:0,tutorConflicts:1,moduleConflicts:0});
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

it.each([
 ['different tutors','a','b','MAIN20',1,0],
 ['one unassigned','a',null,'MAIN20',1,0],
 ['both unassigned',null,null,'MAIN20',1,0],
 ['shared tutor and room','a','a','MAIN20',1,1],
 ['shared tutor only','a','a','ROOM10A',0,1],
 ['no shared resource',null,null,'ROOM10A',0,0],
] as const)('checks both sides of overlapping proposals with %s',(_,first,second,room,roomConflicts,tutorConflicts)=>{
 const other={...row,module_id:'n',programme_id:'q',room,capacity:room==='MAIN20'?20:10,start_time:'09:30:00',end_time:'11:00:00'};
 const result=intakeCoverage('c',[row,other],[{...unit,lecturer_id:first},{...unit,id:'n',programme_id:'q',lecturer_id:second}],[],[]);
 for(const id of ['m','n']){
  const coverage=result.get(id)!;
  expect(coverage).toMatchObject({conflicts:roomConflicts||tutorConflicts,roomConflicts,tutorConflicts,moduleConflicts:0});
  expect(needsReview(coverage,'room')).toBe(!!roomConflicts);
  expect(needsReview(coverage,'tutor')).toBe(!!tutorConflicts);
  expect(needsReview(coverage,'overlap')).toBe(!!(roomConflicts||tutorConflicts));
 }
});

it('ignores adjacent proposals and different dates even with a shared tutor and room',()=>{
 for(const change of [{start_time:'10:30:00',end_time:'12:00:00'},{proposed_on:'2027-01-05'}]){
  const result=intakeCoverage('c',[row,{...row,module_id:'n',programme_id:'q',...change}],[unit,{...unit,id:'n',programme_id:'q'}],[],[]);
  expect([...result.values()].map(r=>r.conflicts)).toEqual([0,0]);
 }
});

it('counts a scheduled slot once across all reasons and adds separate proposal clashes',()=>{
 const other={...row,module_id:'n',programme_id:'q'};
 const result=intakeCoverage('c',[row,other],[unit,{...unit,id:'n',programme_id:'q',lecturer_id:null}],[],
  [{...slot,module_id:'m',lecturer_id:'a'}]);
 expect(result.get('m')).toMatchObject({conflicts:2,roomConflicts:2,tutorConflicts:1,moduleConflicts:1});
 expect(needsReview(result.get('m')!,'module')).toBe(true);
 expect(result.get('n')).toMatchObject({conflicts:2,roomConflicts:2,tutorConflicts:0,moduleConflicts:0});
});

it('rejects foreign proposals, assignments and lessons before reporting clashes',()=>{
 expect(()=>intakeCoverage('c',[{...row,tenant_id:'other'}],[unit],[],[])).toThrow();
 expect(()=>intakeCoverage('c',[row],[{...unit,tenant_id:'other'}],[],[])).toThrow();
 expect(()=>intakeCoverage('c',[row],[unit],[{...lesson,tenant_id:'other'}],[])).toThrow();
});
