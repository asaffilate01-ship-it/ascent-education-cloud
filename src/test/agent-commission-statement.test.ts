import {describe,it,expect} from 'vitest';
import {readAgentStatement,pakistanStatementMonth,signedPaisa} from '@/lib/agentCommissionStatement';
const scope={tenant:'centre',actor:'agent',role:'agent',month:'2026-12'};
const row={id:'6f6b41a8-327a-4e84-9e7d-46983f30b802',agent_name:null,event_kind:'settlement',signed_pkr:'900.00',status:'approved',verified_at:'2026-11-30T20:00:00Z',reviewed:true};
const refund={...row,id:'6f6b41a8-327a-4e84-9e7d-46983f30b803',event_kind:'refund',signed_pkr:'-50.00'};
const snapshot={tenant:scope.tenant,actor:scope.actor,role:scope.role,month:'2026-12-01',enabled:true,count:2,items:[row,refund],totals:{approved:'850.00',paid:'0',pending:null,disputed:null}};
describe('Agent statements',()=>{
 it('uses Pakistan month boundaries and exact signed amounts',()=>{
  expect(pakistanStatementMonth(new Date(row.verified_at))).toBe('2026-12');
  expect(signedPaisa('-50.00')).toBe(-5000n);
  expect(readAgentStatement(snapshot,scope)?.totals?.approved).toBe('850.00');
 });
 it('fails closed on foreign scope, wrong status, signs, month, duplicates or totals',()=>{
  for(const patch of [{tenant:'foreign'},{actor:'other'},{role:'finance_officer'},{month:'2026-11-01'},{items:[row,row]},{items:[row,{...refund,signed_pkr:'50.00'}]},{items:[{...row,status:'pending_owner_approval'},refund]},{totals:{...snapshot.totals,approved:'900'}},{items:[{...row,agent_name:'Another agent'},refund]}])expect(readAgentStatement({...snapshot,...patch},scope)).toBeNull();
 });
 it('does not present missing services as zero income or retain unexpected fields',()=>{
  expect(readAgentStatement({...snapshot,enabled:false},scope)?.totals).toBeNull();
  const result=readAgentStatement({...snapshot,items:[{...row,student_user_id:'private'},refund]},scope);
  expect(result?.items[0]).not.toHaveProperty('student_user_id');
 });
});
