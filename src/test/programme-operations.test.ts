import {expect,it} from 'vitest';
import {operationalActions,reviewPlan} from '@/lib/programmeOperations';
import type {Evidence} from '@/lib/deliveryEvidence';
import type {Preparation} from '@/lib/programmePreparation';

const units=['a','b'].map(id=>({id,tenant_id:'centre',title:id+' module',programme_id:'course-'+id,status:'draft',lecturer_id:null}));
const proposals=units.map(u=>({module_id:u.id,tenant_id:'centre',programme_id:u.programme_id,
 programme_code:'code-'+u.id,room:'Lab',proposed_on:'2027-01-11',start_time:'09:00',end_time:'10:30'}));
const course:Preparation={
 id:'course-a',code:'code-a',title:'Sample',school:'finance',status:'Private draft',
 modules:1,staffed:0,proposals:1,timetabled:0,active:0,published:0,specs:0,rights:0,
 briefs:0,registers:0,drafts:0,copies:0,exams:0,curriculum:0,placements:0,
};
const totals:Evidence['totals']={
 mailboxes:0,archived:0,enquiries:0,receipts:0,applicants:0,credentials:0,schools:0,catalogue:0,
 accreditation:0,creators:0,roles:2,checks:42,pending:42,accounts:0,templates:0,imports:0,marks:0,
 moderation:0,guardian:0,reports:0,audio_api:0,employers:0,opportunities:0,offers:0,seats:0,
 fund:0,franchise:0,lab_health:0,
};
const report:Evidence={tenant:'centre',site:'unipathway',totals,programmes:[course,{...course,code:'code-b'}]};

it('checks other programmes without returning their proposals or identities',()=>{
 const result=reviewPlan(report,course,units,proposals,[]);
 expect(result).toHaveLength(1);
 expect(result[0]).toMatchObject({id:'a',overlaps:1,linked:false,times:[]});
 expect(JSON.stringify(result)).not.toContain('course-b');
 expect(reviewPlan(report,course,units,[proposals[0],{...proposals[1],start_time:'10:30',end_time:'12:00'}],[])[0].overlaps).toBe(0);
});

it('identifies conflicting saved bookings and stale tutor links without returning staff IDs',()=>{
 const scheduled={...course,timetabled:1};
 const bookings=units.map(u=>({...proposals[0],id:'slot-'+u.id,module_id:u.id,lecturer_id:'lecturer-'+u.id,
  is_active:true,academic_year:'2026',semester:1,day_of_week:1,effective_from:'2027-01-01',effective_until:null}));
 const rows=reviewPlan({...report,programmes:[scheduled,{...scheduled,code:'code-b'}]},scheduled,units,proposals,bookings);
 expect(rows[0].times).toMatchObject([{mismatch:true,reasons:['Same room']}]);
 expect(rows[0].overlaps).toBe(3);
 expect(JSON.stringify(rows)).not.toContain('lecturer-');
});

it('blocks partial, stale, cross-centre and duplicate planning rows',()=>{
 for(const invalid of [units.slice(1),[units[0],units[0]],[units[0],{...units[1],tenant_id:'other'}],
  [units[0],{...units[1],lecturer_id:'changed'}]]){
  expect(()=>reviewPlan(report,course,invalid,proposals,[])).toThrow();
 }
 for(const invalid of [proposals.slice(1),[proposals[0],proposals[0]],
  [{...proposals[0],programme_id:'other'},proposals[1]],
  [{...proposals[0],tenant_id:'other'},proposals[1]],
  [{...proposals[0],proposed_on:'2027-02-30'},proposals[1]]]){
   expect(()=>reviewPlan(report,course,units,invalid,[])).toThrow();
 }
});

it('retains the exact encoded course destination and separates optional services',()=>{
 const actions=operationalActions({...course,id:'a&other=x'},totals);
 expect(actions.find(a=>a.path.includes('course-content'))?.path).toBe('/director/course-content?programme=a%26other%3Dx');
 expect(new Set(actions.map(a=>a.priority))).toEqual(new Set(['P0','P1','P2']));
});
