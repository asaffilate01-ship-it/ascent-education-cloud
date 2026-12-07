import {describe,expect,it} from 'vitest';
import {agentReferralReviewPath} from '@/lib/agentReferralHandoff';
const id='6f6b41a8-327a-4e84-9e7d-46983f30b802';
describe('Accepted referral handoff',()=>{
 it('preserves the exact linked application and agent source filter for verified admissions roles',()=>{
  for(const role of ['centre_director','admissions_admin'])expect(agentReferralReviewPath(role,{state:'accepted',application_id:id})).toBe('/admissions/documents?source=agent&application='+id);
 });
 it('does not expose application desk links to agents or infer missing or unapproved handoffs',()=>{
  for(const role of ['agent','student','finance_officer','superadmin'])expect(agentReferralReviewPath(role,{state:'accepted',application_id:id})).toBeNull();
  for(const state of ['submitted','declined','unknown'])expect(agentReferralReviewPath('admissions_admin',{state,application_id:id})).toBeNull();
  for(const invalid of [null,'not an id','/director',undefined])expect(agentReferralReviewPath('admissions_admin',{state:'accepted',application_id:invalid})).toBeNull();
 });
});
