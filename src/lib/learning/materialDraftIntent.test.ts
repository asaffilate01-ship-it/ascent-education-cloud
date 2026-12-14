import {describe,it,expect} from 'vitest';
import {matchesMaterialDraftReceipt,validMaterialDraftFile,validMaterialClassSelection,type MaterialDraftIntent} from './materialDraftIntent';
const intent:MaterialDraftIntent={id:'draft-a',tenant_id:'centre-a',module_id:'m1',created_by:'tutor',title:'Practice notes',kind:'reading',object_path:'centre-a/m1/draft-a-notes.txt',class_session_id:'class-a',publication_status:'draft'};
describe('private draft intent verification',()=>{
 it('requires exact recorded metadata, not just an ID or a plausible success response',()=>{
  expect(matchesMaterialDraftReceipt({...intent,created_at:'2026-12-14T00:00:00Z'},intent)).toBe(true);
  expect(matchesMaterialDraftReceipt({id:intent.id},intent)).toBe(false);
  for(const field of Object.keys(intent)){
   expect(matchesMaterialDraftReceipt({...intent,[field]:'other'},intent)).toBe(false);
  }
  expect(matchesMaterialDraftReceipt(null,intent)).toBe(false);
  expect(matchesMaterialDraftReceipt([intent],intent)).toBe(false);
 });
 it('requires fresh class classification and the exact same module',()=>{
  const classes=[{id:'class-a',module_id:'m1',status:'scheduled'},{id:'class-b',module_id:'m2',status:'ended'},{id:'cancelled',module_id:'m1',status:'cancelled'}];
  expect(validMaterialClassSelection('m1','class-a',false,classes)).toBe(true);
  expect(validMaterialClassSelection('m2','class-a',false,classes)).toBe(false);
  expect(validMaterialClassSelection('m1','cancelled',false,classes)).toBe(false);
  expect(validMaterialClassSelection('m1','class-a',true,classes)).toBe(false);
  expect(validMaterialClassSelection('m1','',false,classes)).toBe(false);
  expect(validMaterialClassSelection('m1','',true,classes)).toBe(true);
  expect(validMaterialClassSelection('','',true,classes)).toBe(false);
 });
 it('validates supported nonempty private files without changing the 25MB limit',()=>{
  const accepted=['text/plain','application/pdf'];
  expect(validMaterialDraftFile({size:1,type:'text/plain'},accepted)).toBe(true);
  expect(validMaterialDraftFile({size:25*1024*1024,type:'application/pdf'},accepted)).toBe(true);
  for(const file of [null,{size:0,type:'text/plain'},{size:25*1024*1024+1,type:'text/plain'},{size:5,type:'application/x-msdownload'}])expect(validMaterialDraftFile(file,accepted)).toBe(false);
 });
});
