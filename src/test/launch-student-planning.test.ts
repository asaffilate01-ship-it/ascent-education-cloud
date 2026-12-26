import {expect,it} from 'vitest';
import {budget,studyRates,restoreChoices,studyKey,practiceGuide} from '@/lib/studyPlanner';
import {feeDraft,reviewQueue} from '@/lib/courseReviewQueue';
const course={id:'one',tenant_id:'a',title:'SQL',price_pkr:null,approval_status:'draft',active:false,course_family:'technology',external_code:null,delivery_modes:['online']};
const review={id:'r',course_id:'one',tenant_id:'a',review_stage:'academic',status:'approved',reviewed_at:'2026-01-01',reviewer_id:'staff'};
it('rejects mixed centres, orphan reviews and duplicates',()=>{
 expect(()=>reviewQueue('b',[course],[])).toThrow();
 expect(()=>reviewQueue('a',[course,course],[])).toThrow();
 expect(()=>reviewQueue('a',[course],[{...review,tenant_id:'b'}])).toThrow();
 expect(()=>reviewQueue('a',[],[review])).toThrow();
});
it('holds conflicting decisions and keeps proposed prices private',()=>{
 const [row]=reviewQueue('a',[course],[review,review]);
 expect(row.gaps).toHaveLength(8);
 expect(row.priced).toBe(false);
 expect(feeDraft(row,'0','500','course')).toBeNull();
 expect(feeDraft(row,'400','500','year')).toBeNull();
 expect(feeDraft(row,'400','500','course')?.detail).toContain('Online PKR 400, in class PKR 500');
 expect(course.price_pkr).toBeNull();
 expect(reviewQueue('a',[course],[review])[0].gaps).toHaveLength(7);
});
const item={title:'IELTS',to:'/ielts-preparation',description:'IELTS',programme:'ielts' as const,option:'ielts8'};
it('keeps a bounded catalogue-only selection and conserves whole rupees',()=>{
 expect(restoreChoices(JSON.stringify([studyKey(item),studyKey(item),'bad']),[item])).toEqual([studyKey(item)]);
 expect(restoreChoices('not json',[item])).toEqual([]);
 expect(budget(14000,3)).toEqual([4667,4667,4666]);
 expect(()=>budget(-1,3)).toThrow();
 expect(studyRates(item)?.centre).toEqual(18000);
 expect(practiceGuide(item).steps.length).toBe(8);
 expect(studyRates({title:'Markets',to:'/trading',description:'',tradingId:'foundation'})).toBeNull();
});

import {roomChecks, type Device} from '@/lib/classroomDevices';
it('checks the current Pakistan day, device condition and room before rehearsal',()=>{
 const now=new Date('2027-01-10T19:05:00Z');
 const pc:Device={id:'a',tenant_id:'t',room_name:'A',label:'PC',asset_tag:'PC',kind:'computer',lifecycle:'active',condition:'working',note:'',checked_at:now.toISOString(),revision:1};
 const screen:Device={...pc,id:'b',kind:'display',checked_at:'2027-01-10T18:59:00Z'};
 expect(roomChecks([pc,screen],now,false)[0].missing).toEqual(['display']);
 expect(roomChecks([pc,{...screen,checked_at:now.toISOString()}],now,false)[0].missing).toEqual([]);
 expect(roomChecks([pc,{...screen,condition:'issue'}],now)[0].issues).toBe(1);
 expect(roomChecks([pc],now)[0].missing).toContain('camera');
 expect(()=>roomChecks([pc,{...screen,tenant_id:'other'}],now)).toThrow();
});
