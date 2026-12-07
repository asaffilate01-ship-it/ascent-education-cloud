import {describe,expect,it} from 'vitest';
import {admissionsTaskDraft} from '@/lib/admissionsTaskHandoff';
const id='6f6b41a8-327a-4e84-9e7d-46983f30b802';
const application={id,tenant_id:'centre-a',stage:'lead',source:'contact_form',notes:'A private message',student_name:'Private Learner',email:'private@example.invalid'};
describe('admissions task handoff',()=>{
 it('uses only the authorised application reference and not personal details or notes',()=>{
  const draft=admissionsTaskDraft(application,'centre-a');
  expect(draft?.title).toBe('Review admissions follow-up');
  expect(draft?.detail).toContain(id);
  expect(draft?.detail).toContain('does not book an appointment');
  for(const value of [application.student_name,application.email,application.notes])expect(JSON.stringify(draft)).not.toContain(value);
 });
 it('prepares a private contact and interview task for a referred learner',()=>{
  const referral=admissionsTaskDraft({...application,source:'agent_referral'},'centre-a');
  expect(referral?.title).toBe('Review agent referral and arrange follow-up');
  expect(referral?.detail).toContain('guardian contact permission');
  expect(referral?.detail).toContain('interview if agreed');
  expect(referral?.detail).toContain(id);
  expect(referral?.detail).not.toContain(application.email);
  expect(referral?.detail).not.toContain(application.notes);
 });
 it('rejects a foreign centre, unknown application reference and closed or later stages',()=>{
  expect(admissionsTaskDraft(application,'centre-b')).toBeNull();
  expect(admissionsTaskDraft(application,'')).toBeNull();
  expect(admissionsTaskDraft({...application,id:'unsafe'},'centre-a')).toBeNull();
  expect(admissionsTaskDraft({...application,stage:'enrolled'},'centre-a')).toBeNull();
  expect(admissionsTaskDraft({...application,stage:'lost'},'centre-a')).toBeNull();
 });
});
