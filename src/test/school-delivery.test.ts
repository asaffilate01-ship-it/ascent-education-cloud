import {expect,it} from 'vitest';
import {teachingSchools} from '@/lib/schoolRoutes';
import {schoolDelivery} from '@/lib/learning/schoolDelivery';

const programme={id:'p',tenant_id:'a',course_number:'UP-L4-BUS',awarding_body:'OTHM',modules_count:2,status:'active'};
const unit={id:'m',tenant_id:'a',programme_id:'p',lecturer_id:'teacher'};
const lesson={module_id:'m',tenant_id:'a',status:'published'};
const slot={module_id:'m',tenant_id:'a',lecturer_id:'teacher',is_active:true,effective_from:'2026-12-01',effective_until:'2026-12-23'};
const today='2026-12-23';
it('counts private plans across twelve schools without counting them towards active delivery',()=>{
 const drafts=teachingSchools.map(s=>({...programme,id:s.slug,course_number:'UP-SCH-'+s.slug.toUpperCase(),awarding_body:'UNIPATHWAY_DRAFT'}));
 const rows=schoolDelivery('a',drafts,drafts.map(p=>({...unit,programme_id:p.id})),[],[],today);
 expect(rows).toHaveLength(12);
 for(const row of rows) expect(row).toMatchObject({active:0,total:0,drafts:1});
});
it('counts distinct modules, staffing, current teacher timetable and missing content',()=>{
 const result=schoolDelivery('a',[programme],[unit,{...unit,id:'n',lecturer_id:null}],[lesson,lesson],[slot,slot],today);
 expect(result.find(r=>r.school.slug==='business')).toMatchObject({active:1,total:2,mismatches:0,unstaffed:1,noSlot:1,noLesson:1});
});
it('rejects stale or mismatched slots and distinguishes missing evidence from failure',()=>{
 for(const bad of [{effective_until:'2026-12-22'},{effective_from:'2027-02-01'},{lecturer_id:'other'}]){
  const row=schoolDelivery('a',[programme],[unit],null,[{...slot,...bad}],today).find(r=>r.active);
  expect(row).toMatchObject({mismatches:1,noLesson:null,noSlot:1});
 }
 expect(schoolDelivery('a',[programme],[unit],[{...lesson,tenant_id:'b'}],null,today).find(r=>r.active))
   .toMatchObject({noLesson:null,noSlot:null});
});

import {careersContact,careersPrefill} from '@/lib/schoolRoutes';
it('routes only known school context to the employer or staff enquiry',()=>{
 for(const school of teachingSchools){
  for(const kind of ['employer','employment'] as const){
   const url=new URL(careersContact(new URLSearchParams({school:school.slug,email:'private',candidate:'person'}),kind),'https://example.org');
   expect([...url.searchParams.keys()]).toEqual(['careers','school']);
   expect(careersPrefill(url.searchParams)).toContain(school.title);
  }
 }
 expect(careersPrefill(new URLSearchParams('careers=employer&school=unknown'))).not.toContain('unknown');
 expect(careersPrefill(new URLSearchParams('careers=other'))).toBe('');
});
