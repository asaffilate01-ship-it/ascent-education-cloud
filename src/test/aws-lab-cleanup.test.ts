import {describe,it,expect,vi} from 'vitest';
import {readCleanupClaim,reconcileOwnedStreams} from '../../supabase/functions/_shared/aws-lab-cleanup';
const scope={tenant_id:'11111111-1111-4111-8111-111111111111',region:'eu-west-2',stack_name:'school',fleet_name:'lab'};
const claim=readCleanupClaim({...scope,session_id:'22222222-2222-4222-8222-222222222222',provider_user:'22222222222242228222222222222222',lease:'33333333-3333-4333-8333-333333333333'},scope);
const stream={Id:'provider-session-1',UserId:claim.provider_user,StackName:scope.stack_name,FleetName:scope.fleet_name,AuthenticationType:'API',State:'ACTIVE'};
describe('attempt-bound provider cleanup',()=>{
 it('expires only exact matching API streams after all pages verify',async()=>{
  const describe=vi.fn().mockResolvedValueOnce({Sessions:[stream],NextToken:'next'}).mockResolvedValueOnce({Sessions:[{...stream,Id:'expired',State:'EXPIRED'}]});
  const expire=vi.fn();expect(await reconcileOwnedStreams(claim,describe,expire)).toBe('pending');expect(expire).toHaveBeenCalledExactlyOnceWith('provider-session-1');
 });
 it('does not act on foreign or incomplete provider rows, even on later pages',async()=>{
  const expire=vi.fn();
  for(const foreign of [{...stream,Id:'other',UserId:'other'},{...stream,Id:'other',FleetName:'foreign'},{...stream,Id:'other',AuthenticationType:'SAML'}]){
   await expect(reconcileOwnedStreams(claim,vi.fn().mockResolvedValueOnce({Sessions:[stream],NextToken:'next'}).mockResolvedValueOnce({Sessions:[foreign]}),expire)).rejects.toThrow();
  }
  await expect(reconcileOwnedStreams(claim,async()=>({}),expire)).rejects.toThrow();
  expect(expire).not.toHaveBeenCalled();
 });
 it('returns absence only from an explicit complete empty snapshot',async()=>{
  const expire=vi.fn();expect(await reconcileOwnedStreams(claim,async()=>({Sessions:[]}),expire)).toBe('empty');expect(expire).not.toHaveBeenCalled();
  expect(()=>readCleanupClaim({...claim,provider_user:'foreign'},scope)).toThrow();
  expect(()=>readCleanupClaim({...claim,tenant_id:'foreign'},scope)).toThrow();
 });
});
