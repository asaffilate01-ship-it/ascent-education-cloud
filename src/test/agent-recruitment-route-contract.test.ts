import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
const read=(p:string)=>readFileSync(p,'utf8');
describe('Agent connected workspace contracts',()=>{
 it('opens both current and saved commission/onboarding links in the actual network workspace',()=>{
  const app=read('src/App.tsx');
  for(const path of ['/agent/network','/agent/referrals','/agent/financials','/agent/commissions','/agent/onboarding'])
   expect(app).toContain('<Route path="'+path+'" element={<AgentR><AgentNetworkWorkspace /></AgentR>} />');
 });
 it('includes every recorded application stage and limits the private projection',()=>{
  const s=read('src/pages/agent/AgentDashboard.tsx');
  for(const stage of ['lead','contacted','qualified','applied','under_review','conditional_offer','unconditional_offer','deposit_paid','enrolled','lost','deferred'])expect(s).toContain("key:'"+stage+"'");
  expect(s).toContain("select:'id,tenant_id,agent_id,student_name,email,phone,programme_name,stage,updated_at'");
  expect(s).toContain('Agent pipeline pages');
 });
 it('does not present inert marketing downloads as available',()=>{
  const s=read('src/pages/agent/AgentResources.tsx');
  expect(s).not.toContain('<Download');
  expect(s).toContain('not yet connected to an approved document library');
  expect(s).toContain('/agent/messages');
 });
});
