import {beforeEach,describe,it,expect,vi} from 'vitest';
import {verifyJanuaryReviewBoundary,publishJanuaryReviewedDraft} from '@/lib/learning/januaryReviewBoundary';
import type {Lesson} from '@/lib/structuredLessons';
const rpc=vi.hoisted(()=>vi.fn());
vi.mock('@/lib/db',()=>({db:{rpc}}));
const receipt={contract:'january-pack-review.v2',tenant_id:'centre',module_id:'module',draft_ready:true,publish_enabled:false};
describe('January pack server review boundary',()=>{
 beforeEach(()=>rpc.mockReset());
 it('fails closed for absent, unverified or foreign readiness receipts',async()=>{
  for(const result of [{error:{message:'missing RPC'},data:null},{data:{...receipt,tenant_id:'other'}},{data:{...receipt,module_id:'other'}},{data:{...receipt,draft_ready:false}},{data:{...receipt,contract:'unknown'}},{data:{...receipt,contract:'january-pack-review.v1',publish_enabled:true}}]){
   rpc.mockResolvedValueOnce(result);
   await expect(verifyJanuaryReviewBoundary('centre','module',false)).rejects.toThrow(/not verified/);
  }
 });
 it('allows verified draft preparation but requires explicit centre and tutor release for publish',async()=>{
  rpc.mockResolvedValue({data:receipt});
  await expect(verifyJanuaryReviewBoundary('centre','module',false)).resolves.toBeUndefined();
  await expect(verifyJanuaryReviewBoundary('centre','module',true)).rejects.toThrow(/assigned tutor/);
  rpc.mockResolvedValue({data:{...receipt,publish_enabled:true}});
  await expect(verifyJanuaryReviewBoundary('centre','module',true)).resolves.toBeUndefined();
 });
 it('dispatches only the saved revision through the atomic review RPC',async()=>{
  const lesson={id:'lesson',revision:7} as Lesson;
  rpc.mockResolvedValue({data:{id:'lesson',revision:8}});
  await publishJanuaryReviewedDraft('centre','module',lesson,'  Reviewed scope, answers and rights.  ');
  expect(rpc).toHaveBeenCalledExactlyOnceWith('publish_unipathway_january_pack',{t:'centre',m:'module',lid:'lesson',expected_revision:7,note:'Reviewed scope, answers and rights.'});
 });
});
