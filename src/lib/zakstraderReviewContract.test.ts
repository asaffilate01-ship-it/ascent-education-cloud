import {describe,it,expect} from 'vitest';
import {REVIEW_VERSION,readSchemeReview,projectValidatedScheme} from '../../supabase/functions/_shared/zakstrader-review-contract';
const draft=()=>({id:'foundation',title:'Synthetic foundation',durationWeeks:4,fees:{PK:{online:100,inClass:200},UK:{online:5,inClass:10}},weeks:Array.from({length:4},(_,i)=>({week:i+1,theme:'Synthetic lesson theme',sessions:Array.from({length:3},(_,j)=>({id:'foundation-w'+(i+1)+'-s'+(j+1),session:j+1,moduleId:'ethics',tutorRole:'Lead financial markets tutor',lab:'Learn',durationMinutes:90,activity:['concept','guided','applied'][j]}))})),capstone:{title:'Synthetic review',task:'Fictional exercise',evidence:['Research','Journal','Risk assessment']}});
describe('Pakistan-only academic scheme review',()=>{
 it('projects one canonical course without fees or other market data',()=>{
  const result=projectValidatedScheme({courses:[draft()]},'foundation');
  expect(result?.version).toBe(REVIEW_VERSION);
  expect(result?.market).toBe('PK');
  expect(result?.weeks).toHaveLength(4);
  expect(result?.weeks.flatMap(w=>w.sessions)).toHaveLength(12);
  expect(JSON.stringify(result)).not.toMatch(/"fees"|"UK"|"online"|"inClass"/);
  expect(readSchemeReview(result,'foundation')).toEqual(result);
 });
 it('rejects wrong course, changed duration, order authority and injected identity',()=>{
  const result=projectValidatedScheme({courses:[draft()]},'foundation')!;
  expect(readSchemeReview(result,'crypto')).toBeNull();
  expect(readSchemeReview({...result,durationWeeks:36},'foundation')).toBeNull();
  expect(readSchemeReview({...result,executionAuthority:true},'foundation')).toBeNull();
  expect(readSchemeReview({...result,learnerId:'private'},'foundation')).toBeNull();
  expect(readSchemeReview({...result,market:'UK'},'foundation')).toBeNull();
  const bad=draft();bad.weeks[0].sessions[0].id='injected';
  expect(projectValidatedScheme({courses:[bad]},'foundation')).toBeNull();
 });
});
