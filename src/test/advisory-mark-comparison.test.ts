import {describe,it,expect} from 'vitest';
import {compareAdvisoryDraft,comparableSource,type ComparisonSource} from '@/lib/assessment/advisoryComparison';
import {ADVISORY_PROMPT_VERSION} from '../../supabase/functions/_shared/assessment-draft-validation';
const rubric=['A','B'].map(criterion_code=>({criterion_code,max_points:50,learning_outcome:'Explain',criterion_description:'Use evidence',scoring_guidance:'Score supported detail'}));
const source:ComparisonSource={tenant:'centre',attempt:'attempt',marker:'marker',reviewer:'qa',revision:2,markedAt:'2026-12-01T10:00:00Z',rubricVersion:'v2',evidence:'The submitted example explains the method.',rubric,human:[{code:'A',points:40},{code:'B',points:30}],humanTotal:70};
const draft={id:'draft',tenant_id:source.tenant,attempt_id:source.attempt,requested_by:source.marker,rubric_version:'v2',prompt_version:ADVISORY_PROMPT_VERSION,model_name:'approved:model@v1',created_at:'2026-12-01T09:00:00Z',criteria_results:rubric.map((r,i)=>({criterion_code:r.criterion_code,suggested_points:i===0?35:35,evidence_quote:'explains the method',rationale:'The evidence explains the required method.',missing_evidence:'More examples would help',feedback:'Add a second example with an explanation.'})),suggested_raw_score:70,feedback:'Review the submitted evidence and add more examples to improve the explanation.'};
describe('IQA advisory comparison',()=>{
 it('detects offsetting criterion differences even when overall scores agree',()=>{
  const r=compareAdvisoryDraft(source,draft);
  expect(r?.humanTotal).toBe(70);expect(r?.advisoryTotal).toBe(70);
  expect(r?.differingCriteria).toBe(2);expect(r?.absoluteCriterionDifference).toBe(10);
  expect(r?.rows.map(c=>c.difference)).toEqual([5,-5]);
 });
 it('rejects mismatched scope, marker, rubric, timestamps and score provenance',()=>{
  for(const patch of [{tenant_id:'foreign'},{attempt_id:'other'},{requested_by:'other'},{rubric_version:'v1'},{prompt_version:'legacy'},{created_at:'2026-12-01T11:00:00Z'},{suggested_raw_score:100},{model_name:''}])expect(compareAdvisoryDraft(source,{...draft,...patch})).toBeNull();
  expect(compareAdvisoryDraft(source,{...draft,criteria_results:[{...draft.criteria_results[0],evidence_quote:'invented'},draft.criteria_results[1]]})).toBeNull();
 });
 it('does not use a missing, incomplete, duplicate or non-independent human revision',()=>{
  expect(comparableSource({...source,reviewer:'marker'})).toBe(false);
  expect(comparableSource({...source,markedAt:undefined})).toBe(false);
  expect(comparableSource({...source,humanTotal:100})).toBe(false);
  expect(comparableSource({...source,human:[source.human[0],source.human[0]]})).toBe(false);
  expect(comparableSource({...source,human:[source.human[0]]})).toBe(false);
 });
});
