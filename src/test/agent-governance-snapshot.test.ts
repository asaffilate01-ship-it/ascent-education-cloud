import {describe,expect,it} from 'vitest';
import {governanceId,readSubagentSnapshot,readFinanceSnapshot} from '@/lib/agentGovernanceSnapshot';

const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const scope={tenant:id(1),actor:id(2),role:'agent'};
const base={tenant:scope.tenant,actor:scope.actor,enabled:true};
const nomination={id:id(3),name:'Fictional agent',city:'Jhelum',parent_id:scope.actor,link_id:null,referral_count:null,recorded_enrolments:null};
const linked={...nomination,link_id:id(4),referral_count:3,recorded_enrolments:1};
const network={...base,nominations:[linked],linked_as_subagent:false};
const candidate={id:id(5),student_name:'Fictional learner',programme:'IELTS preparation',agent_id:id(6),enrolled_verified:true,contract_ready:false,attribution_locked:false};
const finance={...base,candidates:[candidate]};

describe('agent governance snapshot verification',()=>{
 it('accepts a verified linked nomination without revealing student-level data',()=>{
  expect(readSubagentSnapshot(network,scope)).toEqual({enabled:true,nominations:[linked],linked_as_subagent:false});
  expect(readSubagentSnapshot({...network,nominations:[nomination]},scope)?.nominations).toEqual([nomination]);
 });
 it('rejects another centre, actor, parent, missing count, or duplicate row',()=>{
  for(const value of [{...network,tenant:id(9)},{...network,actor:id(9)},{...network,nominations:[{...linked,parent_id:id(9)}]},{...network,nominations:[{...linked,referral_count:null}]},{...network,nominations:[linked,linked]}]){
   expect(readSubagentSnapshot(value,scope)).toBeNull();
  }
  expect(readSubagentSnapshot({...network,nominations:[{...linked,parent_id:id(9)}]},{...scope,role:'centre_director'})).not.toBeNull();
  expect(readSubagentSnapshot(network,{...scope,role:'finance_officer'})).toBeNull();
 });
 it('does not infer records from a disabled gate',()=>{
  expect(readSubagentSnapshot({...base,enabled:false,nominations:[linked]},scope)).toEqual({enabled:false,nominations:[],linked_as_subagent:false});
  expect(readFinanceSnapshot({...base,enabled:false,candidates:[candidate]},{...scope,role:'finance_officer'})).toEqual({enabled:false,candidates:[]});
 });
 it('validates actual finance booleans, bounded row count and role',()=>{
  const allowed={...scope,role:'finance_officer'};
  expect(readFinanceSnapshot(finance,allowed)).toEqual({enabled:true,candidates:[candidate]});
  expect(readFinanceSnapshot(finance,scope)).toBeNull();
  expect(readFinanceSnapshot({...finance,candidates:[{...candidate,contract_ready:'false'}]},allowed)).toBeNull();
  expect(readFinanceSnapshot({...finance,candidates:Array.from({length:102},(_,i)=>({...candidate,id:id(i+100)}))},allowed)).toBeNull();
  expect(readFinanceSnapshot({...finance,candidates:[candidate,candidate]},allowed)).toBeNull();
 });
 it('accepts only the UUID receipt returned by the governance commands',()=>{
  expect(governanceId(id(7))).toBe(true);
  for(const value of [null,undefined,true,'success','',{}])expect(governanceId(value)).toBe(false);
 });
});
