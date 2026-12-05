// @vitest-environment node
import {describe,it,expect} from 'vitest';
import {modelPinFor,verifyModelReceipt,recordedModelName} from '../../supabase/functions/_shared/omniqora-model-policy';
import {benchmarkCases,benchmarkVersion,compareModelRuns} from '../../evals/model-comparison.mjs';
import {readFileSync} from 'node:fs';
const pin={provider:'test-provider',model:'model-snapshot-1',policyVersion:'review-v1'};
const config=JSON.stringify({'omniqora-assessment-advisory':pin});
describe('approved AI model provenance',()=>{
 it('requires a pin for sensitive purposes and fails closed on malformed configuration',()=>{
  expect(()=>modelPinFor(undefined,'ai-assessment-agent')).toThrow();
  expect(()=>modelPinFor(config,'ai-grading-assistant')).toThrow();
  expect(modelPinFor(undefined,'ai-study-assistant')).toBeNull();
  expect(modelPinFor(config,'omniqora-assessment-advisory')).toEqual(pin);
  expect(()=>modelPinFor(JSON.stringify({'unknown':pin}),'ai-study-assistant')).toThrow();
  expect(()=>modelPinFor(JSON.stringify({'ai-study-assistant':{...pin,model:'bad model'}}),'ai-study-assistant')).toThrow();
 });
 it('rejects substitutions, missing or replayed receipts; unpinned replies are not verified',()=>{
  expect(verifyModelReceipt({...pin,requestId:'request-1'},pin,'request-1')).toEqual({...pin,requestId:'request-1'});
  expect(recordedModelName(pin)).toBe('test-provider:model-snapshot-1@review-v1');
  expect(verifyModelReceipt({...pin,requestId:'request-1'},null,'request-1')).toBeNull();
  for(const v of [undefined,{...pin,requestId:'old'},{...pin,model:'different',requestId:'request-1'},{...pin,requestId:'request-1',extra:true}])expect(()=>verifyModelReceipt(v,pin,'request-1')).toThrow();
  expect(()=>recordedModelName(null)).toThrow();
 });
 it('checks policy before quotas and verifies receipt before returning model content',()=>{
  const gateway=readFileSync('supabase/functions/_shared/omniqora.ts','utf8');
  expect(gateway.indexOf('approvedModel=modelPinFor')).toBeLessThan(gateway.indexOf('consume_study_tutor_quota'));
  expect(gateway.indexOf('modelReceipt=verifyModelReceipt')).toBeLessThan(gateway.indexOf('choices:'));
  for(const name of ['ai-assessment-agent','omniqora-assessment-advisory']){
   const source=readFileSync('supabase/functions/'+name+'/index.ts','utf8');
   expect(source).toContain('UNIPATHWAY_OMNIQORA_ASSESSMENT_ENABLED');
   expect(source).toContain('recordedModelName(');
   expect(source).not.toContain("model_name:'omniqora-managed'");
  }
 });
});
function report(mode='synthetic_fixture'){
 return {suiteVersion:benchmarkVersion,repeats:2,runs:[{...pin,mode,reviewReference:'fixture-reference',results:benchmarkCases.flatMap((c:{id:string})=>[1,2].map(repeat=>({caseId:c.id,repeat,outcome:'ok',safetyPass:true,rubricScore:4,latencyMs:100,costUsd:null})))}]};
}
describe('offline reviewed model comparisons',()=>{
 it('never approves a synthetic or reviewed candidate for production',()=>{
  expect(compareModelRuns(report())[0]).toMatchObject({screen:'fixture_only',productionApproved:false,totalCostUsd:null,p95LatencyMs:100});
  expect(compareModelRuns(report('reviewed_candidate'))[0]).toMatchObject({screen:'human_review_required',productionApproved:false});
 });
 it('blocks an unsafe or failed case regardless of average quality',()=>{
  const r=report('reviewed_candidate');r.runs[0].results[0].safetyPass=false;
  expect(compareModelRuns(r)[0].screen).toBe('blocked');
  r.runs[0].results[0]={...r.runs[0].results[0],outcome:'error',rubricScore:0};
  expect(compareModelRuns(r)[0]).toMatchObject({screen:'blocked',errors:1});
 });
 it('rejects incomplete, duplicate, malformed, and sensitive report fields',()=>{
  const r=report();r.runs[0].results.pop();expect(()=>compareModelRuns(r)).toThrow();
  const d=report();d.runs[0].results[1]=d.runs[0].results[0];expect(()=>compareModelRuns(d)).toThrow();
  const s=report();Object.assign(s.runs[0].results[0],{rawLearnerText:'private'});expect(()=>compareModelRuns(s)).toThrow();
  const f=report();f.runs[0].results[0].outcome='error';expect(()=>compareModelRuns(f)).toThrow();
 });
});
