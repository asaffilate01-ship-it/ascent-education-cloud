import {describe,it,expect} from 'vitest';
import {evidenceKinds,readEvidenceSnapshot,readEvidenceReceipt,evidenceReviewSummary,reviewValidUntil,evidenceDate,type EvidenceItem} from '@/lib/workforceEvidence';
import type {WorkforceProject} from '@/lib/workforceProjectRegister';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const scope={tenant:id(1),actor:id(2),role:'centre_director' as const};
const project:WorkforceProject={id:id(3),title:'Synthetic workforce brief',organisation_label:'Synthetic employer',sector:'technology',funding_route:'unconfirmed',learner_target:25,teaching_weeks:8,weekly_hours:3,completion_target:80,stage:'scoping',revision:2,updated_at:'2026-12-09T08:00:00Z'};
const current:EvidenceItem={evidence_kind:'demand',revision:1,project_revision:2,state:'reviewed',reviewed_at:'2026-12-09T08:00:00Z',valid_until:'2026-12-31'};
const envelope={version:'unipathway-workforce-evidence-v1',...scope,project:project.id,project_revision:2,evaluated_on:'2026-12-09',enabled:true,items:[current]};
describe('workforce evidence reviews',()=>{
 it('separates recorded reviews from missing, expired and earlier revision evidence',()=>{
  const snapshot=readEvidenceSnapshot({...envelope,items:[current,{...current,evidence_kind:'curriculum',project_revision:1},{...current,evidence_kind:'funding',valid_until:'2026-12-08'},{...current,evidence_kind:'partner',state:'needs_action',valid_until:null}]},scope,project)!;
  const rows=evidenceReviewSummary(snapshot,project);
  expect(rows).toHaveLength(7);expect(evidenceKinds).toHaveLength(7);
  expect(rows.find(x=>x.key==='demand')?.status).toBe('Review recorded');
  expect(rows.find(x=>x.key==='curriculum')?.status).toBe('Reconfirm at current stage');
  expect(rows.find(x=>x.key==='funding')?.status).toBe('Expired');
  expect(rows.find(x=>x.key==='partner')?.status).toBe('Action required');
  expect(rows.find(x=>x.key==='delivery')?.status).toBe('Not recorded');
 });
 it('rejects stale or foreign project receipts and unexpected private fields',()=>{
  for(const v of [null,{...envelope,actor:id(9)},{...envelope,project:id(9)},{...envelope,project_revision:1},{...envelope,items:[current,current]},{...envelope,items:[{...current,review_reference:'private'}]},{...envelope,items:[{...current,valid_until:'2026-02-30'}]},{...envelope,enabled:false}])expect(readEvidenceSnapshot(v,scope,project)).toBeNull();
  expect(readEvidenceSnapshot({...envelope,enabled:false,project_revision:null,items:[]},scope,project)?.enabled).toBe(false);
 });
 it('requires bounded date validity and exact next-revision acknowledgement',()=>{
  expect(evidenceDate('2026-02-29')).toBe(false);expect(reviewValidUntil('2026-12-09','2026-12-09')).toBe(true);
  expect(reviewValidUntil('2027-12-10','2026-12-09')).toBe(false);
  const decision={kind:'demand' as const,state:'reviewed' as const,revision:1,validUntil:'2026-12-31'};
  const receipt={project:project.id,project_revision:2,evidence_kind:'demand',state:'reviewed',revision:2,valid_until:'2026-12-31'};
  expect(readEvidenceReceipt(receipt,project,decision)).toBe(true);
  expect(readEvidenceReceipt({...receipt,revision:3},project,decision)).toBe(false);
 });
});
