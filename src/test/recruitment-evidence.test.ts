import {describe,it,expect} from 'vitest';import {readEvidenceQueue,checkEvidenceReceipt,validEvidenceRef,evidenceProgress,matchesEvidenceFilter,type EvidenceCandidate,type EvidenceCheck} from '@/lib/recruitmentEvidence';
const id='11111111-1111-4111-8111-111111111111',row={id,tenant_id:'centre-a',candidate_name:'Synthetic applicant',created_at:'2026-12-03T10:00:00Z',enquiry_revision:2,checks:[]};
describe('recruitment evidence receipts',()=>{it('rejects inconsistent scope and duplicate candidates',()=>{expect(readEvidenceQueue({tenant_id:'centre-a',offset:0,rows:[row]},'centre-a',0)).toEqual([row]);for(const rows of [[row,row],[{...row,tenant_id:'centre-b'}],[{...row,checks:[{kind:'qualification',state:'confirmed'}]}]])expect(()=>readEvidenceQueue({tenant_id:'centre-a',offset:0,rows},'centre-a',0)).toThrow();});it('verifies status revision and bounded reference',()=>{expect(validEvidenceRef('HR-EVID-001')).toBe(true);expect(validEvidenceRef('https://example.test')).toBe(false);expect(()=>checkEvidenceReceipt({enquiry_id:id,kind:'qualification',revision:2,state:'confirmed'},id,'qualification',1,'confirm')).not.toThrow();expect(()=>checkEvidenceReceipt({enquiry_id:id,kind:'qualification',revision:1,state:'confirmed'},id,'qualification',1,'confirm')).toThrow();});});

describe('evidence review triage',()=>{
 const check=(kind:EvidenceCheck['kind'],state:EvidenceCheck['state'],recorded_by_me=false):EvidenceCheck=>({kind,state,recorded_by_me,evidence_ref:'HR-EVID-001',revision:1,updated_at:row.created_at});
 const candidate=(checks:EvidenceCheck[]):EvidenceCandidate=>({...row,checks});
 it('counts absent, assigned, colleague and follow-up work without marking it confirmed',()=>{
  const mixed=candidate([check('qualification','recorded'),check('reference','recorded',true)]);
  expect(evidenceProgress(mixed)).toEqual({confirmed:0,missing:1,awaitingMe:1,awaitingColleague:1,followUp:0});
  expect(matchesEvidenceFilter(mixed,'actionable')).toBe(true);
  expect(matchesEvidenceFilter(mixed,'waiting')).toBe(true);
  expect(matchesEvidenceFilter(mixed,'reviewed')).toBe(false);
  expect(evidenceProgress(candidate([check('experience','follow_up')])).followUp).toBe(1);
 });
 it('only marks a candidate reviewed when all three checks are confirmed',()=>{
  const reviewed=candidate([check('qualification','confirmed'),check('reference','confirmed'),check('experience','confirmed')]);
  expect(evidenceProgress(reviewed).confirmed).toBe(3);
  expect(matchesEvidenceFilter(reviewed,'reviewed')).toBe(true);
  expect(matchesEvidenceFilter(reviewed,'actionable')).toBe(false);
  expect(matchesEvidenceFilter(reviewed,'waiting')).toBe(false);
  expect(matchesEvidenceFilter(candidate([]),'all')).toBe(true);
  expect(matchesEvidenceFilter(candidate([]),'actionable')).toBe(true);
 });
});
