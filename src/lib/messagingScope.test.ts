import {describe,it,expect} from 'vitest';
import {scopedInboxMessage,scopedInboxSnapshot,mergeInboxMessages} from './messagingScope';
const base={id:'m1',conversation_id:'c1',sender_id:'u2',sender_name:'Lecturer',content:'Hello',created_at:'2026-12-10T10:00:00Z',read:false,attachment_path:null,attachment_name:null};
describe('private inbox scope and history',()=>{
 it('rejects stale or foreign conversation rows, malformed dates and private attachments from other scopes',()=>{
  expect(scopedInboxMessage(base,'c1','u1','t1')?.conversation_id).toBe('c1');
  expect(scopedInboxMessage(base,'c2','u1','t1')).toBeNull();
  for(const path of ['t2/c1/u2/file','t1/c2/u2/file','t1/c1/u1/file','t1/c1/u2/../file','t1/c1/u2/','t1/c1/u2/file/extra'])expect(scopedInboxMessage({...base,attachment_path:path},'c1','u1','t1')).toBeNull();
  expect(scopedInboxMessage({...base,created_at:'not a time'},'c1','u1','t1')).toBeNull();
  expect(scopedInboxMessage({...base,attachment_path:'t1/c1/u2/file',attachment_name:'notes.pdf'},'c1','u1','t1')?.attachment_name).toBe('notes.pdf');
 });
 it('withholds an entire unverified snapshot instead of mixing conversations',()=>{
  expect(()=>scopedInboxSnapshot([base,{...base,id:'m2',conversation_id:'c2'}],'c1','u1','t1')).toThrow();
  expect(()=>scopedInboxSnapshot([base,base],'c1','u1','t1')).toThrow();
 });
 it('deduplicates buffered realtime events and retains chronological history',()=>{
  const prior=scopedInboxSnapshot([base],'c1','u1','t1');
  const latest=scopedInboxSnapshot([{...base,id:'m2',created_at:'2026-12-10T10:01:00Z'}],'c1','u1','t1');
  expect(mergeInboxMessages(prior,[...latest,...prior],'c1').map(m=>m.id)).toEqual(['m1','m2']);
  const foreign=scopedInboxSnapshot([{...base,conversation_id:'c2'}],'c2','u1','t1');
  expect(()=>mergeInboxMessages(prior,foreign,'c1')).toThrow();
 });
});
