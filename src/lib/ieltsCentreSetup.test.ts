import {describe,it,expect} from 'vitest';
import {readPreparationSetup,mayProbePreparation,readPreparationProbe} from './ieltsCentreSetup';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const tenant=id(1);
const programme={id:id(2),tenant_id:tenant,title:'IELTS Academic',course_number:'UP-IELTS-ACADEMIC',awarding_body:'OTHM',status:'active'};
const module={id:id(3),tenant_id:tenant,programme_id:programme.id,title:'Writing',code:'WR1',lecturer_id:id(4),status:'active'};
describe('IELTS centre setup',()=>{
 it('distinguishes label discovery, missing independent type and actual eligible probe',()=>{
  const empty=readPreparationSetup([],[],tenant);expect(empty.programmes).toEqual([]);expect(empty.labelled).toEqual([]);
  const wrong=readPreparationSetup([programme],[module],tenant);expect(wrong.labelled).toHaveLength(1);expect(wrong.independent).toHaveLength(0);expect(mayProbePreparation(wrong,module.id)).toBe(false);
  const ready=readPreparationSetup([{...programme,awarding_body:'INDEPENDENT_PREPARATION'}],[module],tenant);expect(mayProbePreparation(ready,module.id)).toBe(true);
  expect(mayProbePreparation(readPreparationSetup([{...programme,awarding_body:'INDEPENDENT_PREPARATION'}],[{...module,lecturer_id:null}],tenant),module.id)).toBe(false);
 });
 it('rejects malformed or foreign catalogue, duplicates and unresolved links',()=>{
  expect(()=>readPreparationSetup([{...programme,tenant_id:id(9)}],[module],tenant)).toThrow();
  expect(()=>readPreparationSetup([programme],[{...module,programme_id:id(9)}],tenant)).toThrow();
  expect(()=>readPreparationSetup([programme],[module,module],tenant)).toThrow();
  expect(()=>readPreparationSetup(null,[],tenant)).toThrow();
 });
 it('does not claim delivery readiness or organiser availability from legacy candidates',()=>{
  expect(readPreparationProbe({students:[],organisers:[]})).toEqual({eligibleLearners:0,connectedOrganisers:0,deliveryReady:false});
  expect(readPreparationProbe({students:[{id:id(4),name:'Synthetic learner'}],organisers:[],delivery_ready:true})).toEqual({eligibleLearners:1,connectedOrganisers:0,deliveryReady:true});
  expect(()=>readPreparationProbe({students:[{id:id(4),name:'Learner'},{id:id(4),name:'Duplicate'}],organisers:[]})).toThrow();
 });
});
