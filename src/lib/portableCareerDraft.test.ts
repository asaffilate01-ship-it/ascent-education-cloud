import { describe,it,expect } from 'vitest';
import { makeCareerDraft,readCareerDraftText } from './portableCareerDraft';
const draft={role:'Junior accountant',summary:'Completed a practice reconciliation',skills:'Excel, SQL',evidence:'Prepared a synthetic ledger',education:'Accounting module'};
describe('XpertJobs manual career draft exchange',()=>{
 it('round-trips the exact XpertJobs career draft v1 format',()=>{
  const value=makeCareerDraft('unipathway',draft);
  expect(value).toEqual({format:'xpertjobs-career-draft.v1',source:'unipathway',draft});
  expect(readCareerDraftText(JSON.stringify(value))).toEqual(value);
 });
 it('rejects hidden identity fields, contact details and unknown source',()=>{
  const file=makeCareerDraft('unipathway',draft)!;
  expect(readCareerDraftText(JSON.stringify({...file,studentId:'private'}))).toBeNull();
  expect(makeCareerDraft('unipathway',{...draft,summary:'person@example.test'})).toBeNull();
  expect(readCareerDraftText(JSON.stringify({...file,source:'unknown'}))).toBeNull();
 });
});
