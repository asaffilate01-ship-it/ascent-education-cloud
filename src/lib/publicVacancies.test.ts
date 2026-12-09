import {describe,it,expect} from 'vitest';
import {readPublicVacancies,readVacancyReview,pakistanToday} from '@/lib/publicVacancies';
const id='00000000-0000-4000-8000-000000000001';
const row={id,title:'Synthetic public vacancy',employer_label:'Synthetic employer',city:'Jhelum',summary:'Fictional reviewed public role description.',kind:'job',expires_on:'2026-12-12',published_at:'2026-12-09T08:00:00Z'};
const envelope={version:'unipathway-public-vacancies-v1',items:[row]};
describe('public-only vacancy receipts',()=>{
 it('uses Pakistan-local date and hides expired projections',()=>{expect(pakistanToday(Date.parse('2026-12-08T20:30:00Z'))).toBe('2026-12-09');expect(readPublicVacancies(envelope,'2026-12-10')).toHaveLength(1);expect(readPublicVacancies(envelope,'2026-12-13')).toEqual([]);});
 it('rejects private fields, duplicates and invalid dates',()=>{for(const x of [{...envelope,items:[{...row,student_id:'private'}]},{...envelope,items:[{...row,approval_reference:'private'}]},{...envelope,items:[row,row]},{...envelope,items:[{...row,expires_on:'2026-02-30'}]}])expect(readPublicVacancies(x,'2026-12-09')).toBeNull();});
 it('rejects wrong centre or actor and unverified publication records',()=>{const scope={tenant:'centre',actor:'director'};const review={...scope,enabled:true,eligible:[{id,title:'Job',kind:'job',application_deadline:null}],posts:[]};expect(readVacancyReview(review,scope)?.eligible).toHaveLength(1);expect(readVacancyReview({...review,actor:'other'},scope)).toBeNull();expect(readVacancyReview({...review,enabled:false},scope)).toBeNull();});
});
