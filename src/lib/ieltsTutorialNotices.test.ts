import {describe,it,expect} from 'vitest';
import {readNoticeWorkspace,preferenceReceipt} from './ieltsTutorialNotices';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const tenant=id(1),actor=id(2),event={id:id(3),tenant_id:tenant,source_id:id(4),kind:'booked',created_at:'2026-12-06T12:00:00Z',read_at:null,email_state:'queued'};
const snap={tenant_id:tenant,actor_id:actor,role:'student',enabled:true,eligible:true,email_enabled:true,verified_email:true,email_opt_in:true,revision:1,events:[event]};
describe('IELTS tutorial notices',()=>{
 it('accepts exact scope and receipts',()=>{expect(readNoticeWorkspace(snap,tenant,actor,'student').events).toEqual([event]);expect(preferenceReceipt({...snap,revision:2,email_opt_in:false},tenant,actor,'student',2,false)).toBe(true);});
 it('rejects stale/foreign/invalid scope',()=>{for(const v of [{...snap,actor_id:id(9)},{...snap,events:[{...event,tenant_id:id(9)}]},{...snap,events:[event,event]},{...snap,enabled:false},{...snap,verified_email:false},{...snap,events:[{...event,email_state:'delivered'}]}])expect(()=>readNoticeWorkspace(v,tenant,actor,'student')).toThrow();expect(preferenceReceipt(snap,tenant,actor,'student',2,true)).toBe(false);});
});
