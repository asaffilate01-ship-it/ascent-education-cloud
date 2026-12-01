import {describe,it,expect} from 'vitest';
import {readStudyEvidence,studyEvidencePath} from '@/lib/studyEvidence';
import {studentToolEvidenceResponse} from '../../supabase/functions/_shared/unipathway-student-read-tools';
import {hasGatewayRole,boundedModelOptions} from '../../supabase/functions/_shared/omniqora-policy';
const tool='list_my_coursework_deadlines' as const;
const row={recordId:'brief-a',moduleId:'module-a',title:'Study task',dueAt:'2026-12-03T12:00:00Z',submissionCutoff:'2026-12-04T12:00:00Z'};
const result=studentToolEvidenceResponse(tool,[row],'2026-12-01T12:00:00Z','Published deadlines.');
describe('source-backed study tools',()=>{
 it('validates exact evidence and references before rendering, rejects partial or injected metadata',()=>{
  expect(readStudyEvidence(result,tool)).toEqual(result);
  for(const v of [{...result,complete:false},{...result,sourceRefs:[]},{...result,sourceRefs:[{recordType:'grades',recordId:'brief-a'}]},{...result,items:[{...row,signedUrl:'https://example.invalid/private'}]},{...result,extra:'unknown'}])expect(()=>readStudyEvidence(v,tool)).toThrow();
  expect(()=>readStudyEvidence(result,'list_my_programmes')).toThrow();
  expect(studyEvidencePath(tool,row)).toBe('/student/assignments?module=module-a');
 });
 it('does not grant centre AI privileges from unscoped or foreign staff memberships',()=>{
  expect(hasGatewayRole([{role:'lecturer',tenant_id:null}],'centre-a',['lecturer'])).toBe(false);
  expect(hasGatewayRole([{role:'lecturer',tenant_id:'centre-b'}],'centre-a',['lecturer'])).toBe(false);
  expect(hasGatewayRole([{role:'lecturer',tenant_id:'centre-a'}],'centre-a',['lecturer'])).toBe(true);
  expect(hasGatewayRole([{role:'superadmin',tenant_id:null}],'centre-a',['superadmin'])).toBe(true);
  expect(hasGatewayRole([{role:'superadmin',tenant_id:'centre-a'}],'centre-a',['superadmin'])).toBe(false);
  expect(hasGatewayRole([{role:'student',tenant_id:'centre-a'}],'centre-a',[])).toBe(false);
 });
 it('bounds model options before the provider or quota call',()=>{
  expect(boundedModelOptions({max_tokens:99999,temperature:0.2})).toEqual({maxOutputTokens:5500,temperature:0.2});
  for(const input of [{max_tokens:-1},{max_tokens:'100'},{max_tokens:0},{temperature:3},{temperature:null},{temperature:NaN}])expect(()=>boundedModelOptions(input)).toThrow();
 });
});
