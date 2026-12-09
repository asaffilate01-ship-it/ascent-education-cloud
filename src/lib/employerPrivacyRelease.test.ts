import {describe,it,expect,vi} from 'vitest';
vi.mock('@/lib/db',()=>({db:{rpc:vi.fn()}}));
import {db} from '@/lib/db';
import {readEmployerPrivacyRelease,employerPrivacyReady,EMPLOYER_PRIVACY_VERSION} from '@/lib/employerPrivacyRelease';
const scope={tenant:'centre',actor:'learner',role:'student' as const};
const receipt={version:EMPLOYER_PRIVACY_VERSION,...scope,ready:true};
describe('employer privacy release',()=>{
 it('accepts only the exact current authenticated scope and version',()=>{
  expect(readEmployerPrivacyRelease(receipt,scope)).toBe(true);
  for(const r of [null,true,{...receipt,ready:false},{...receipt,actor:'other'},{...receipt,tenant:'foreign'},{...receipt,role:'centre_director'},{...receipt,version:'old'},{...receipt,statement:'private'}])expect(readEmployerPrivacyRelease(r,scope)).toBe(false);
 });
 it('fails closed for unavailable RPC, malformed receipts and denied access',async()=>{
  const rpc=vi.mocked(db.rpc);
  rpc.mockRejectedValueOnce(Error('missing'));
  expect(await employerPrivacyReady(scope.tenant,scope.actor,scope.role)).toBe(false);
  rpc.mockResolvedValueOnce({data:receipt,error:{message:'denied'}});
  expect(await employerPrivacyReady(scope.tenant,scope.actor,scope.role)).toBe(false);
  rpc.mockResolvedValueOnce({data:receipt,error:null});
  expect(await employerPrivacyReady(scope.tenant,scope.actor,scope.role)).toBe(true);
 });
});
