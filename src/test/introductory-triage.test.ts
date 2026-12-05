import {describe,expect,it} from 'vitest';
import {introductoryTriage,parseIntroLead} from '@/lib/introductoryTriage';
import {introductoryEnquiryUrl,introductoryPrefill} from '@/lib/introductoryLearning';
import {campaignPrefill} from '@/lib/januaryCampaign';
function fixture(kind:'trial'|'visit'='trial',secure=true){
 const params=new URL(introductoryEnquiryUrl(kind,'ielts',kind==='visit'?'jhelum':'pakistan',kind==='visit'?'centre':'online','evening','google'),'https://unipathway.pk').searchParams;
 const message=campaignPrefill(params)!.message+introductoryPrefill(params)!.note;
 return {id:'lead-1',tenant_id:'centre-a',source:'contact_form',notes:'Subject: Course Enquiry\n\n'+(secure?'Applicant message: ':'')+message+(secure?'\n\nPrivacy notice acknowledged: yes':''),stage:'lead',student_name:'Test learner',counsellor:null,created_at:'2026-12-04T09:00:00Z'};
}
describe('introductory admissions triage',()=>{
 it('recognises both existing contact endpoints with allowlisted preferences',()=>{
  for(const secure of [true,false])expect(parseIntroLead(fixture('trial',secure))).toEqual({kind:'trial',programme:'IELTS preparation',delivery:'online',market:'pakistan',window:'Evening (Pakistan time)',channel:'google'});
  expect(parseIntroLead(fixture('visit'))).toMatchObject({kind:'visit',delivery:'centre',market:'jhelum'});
 });
 it('rejects duplicate fields, inconsistent format and unrecognised source',()=>{
  const row=fixture('visit');
  expect(parseIntroLead({...row,notes:row.notes+'\nRequest: Introductory lesson request.'})).toBeNull();
  expect(parseIntroLead({...row,notes:row.notes.replace('In class in Jhelum','Online across Pakistan')})).toBeNull();
  expect(parseIntroLead({...row,source:'referral'})).toBeNull();
  expect(parseIntroLead({...row,notes:row.notes.replace('Evening (Pakistan time)','unrecognised')})).toBeNull();
 });
 it('limits the work queue to early-stage requests in the selected centre, oldest first',()=>{
  const a=fixture();
  const rows=[{...a,id:'later',created_at:'2026-12-05T09:00:00Z'},{...a,id:'other-centre',tenant_id:'centre-b'},{...a,id:'closed',stage:'lost'},a];
  expect(introductoryTriage(rows,'centre-a').map(r=>r.application.id)).toEqual(['lead-1','later']);
  expect(introductoryTriage(rows,'')).toEqual([]);
 });
});

it('retains a valid historical requested date and ignores invalid or duplicated dates',()=>{
 const row=fixture();const note='\nPreferred introductory date (Pakistan time): 2027-01-08.';
 expect(parseIntroLead({...row,notes:row.notes+note})?.preferredDate).toBe('2027-01-08');
 expect(parseIntroLead({...row,notes:row.notes+note+note})?.preferredDate).toBeUndefined();
 expect(parseIntroLead({...row,notes:row.notes+note.replace('2027-01-08','2027-02-30')})?.preferredDate).toBeUndefined();
});
