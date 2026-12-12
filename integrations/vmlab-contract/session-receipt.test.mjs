import test from 'node:test';
import assert from 'node:assert/strict';
import { acceptSessionReceipt, sessionReceiptPayload, sessionReceiptSigningBytes } from './session-receipt.mjs';
const now = 2000000000;
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const keys = await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
const claims = { schema:'vmlab-session-receipt-v1',issuer:'vmlab',audience:'unipathway',keyId:'test-key',eventId:id(1),tenantRef:id(2),subjectRef:id(3),assignmentRef:id(4),attemptRef:id(5),sequence:1,state:'reserved',issuedAt:now,expiresAt:now+60 };
const policy = { enabled:true,issuer:claims.issuer,audience:claims.audience,keyId:claims.keyId,tenantRef:claims.tenantRef,subjectRef:claims.subjectRef,assignmentRef:claims.assignmentRef,attemptRef:claims.attemptRef,previousState:null,previousSequence:0,publicKey:keys.publicKey };
async function signed(c, key=keys.privateKey) {
  const payload=sessionReceiptPayload(c);
  return { payload, signature:Buffer.from(await crypto.subtle.sign('Ed25519',key,sessionReceiptSigningBytes(payload))).toString('base64url') };
}
const rejected = { status:'rejected' };
async function reject(c,p=policy){
  let commits=0;
  assert.deepEqual(await acceptSessionReceipt(await signed(c),p,now,()=>{commits++;return true;}),rejected);
  assert.equal(commits,0);
}
test('accepted status is scoped and grants no launch, grade or billing authority',async()=>{
  const e=await signed(claims); let received;
  const r=await acceptSessionReceipt(e,policy,now,c=>{received=c;return true;});
  assert.deepEqual(r,{status:'accepted-status-only',state:'reserved',sequence:1,launchAuthority:false,gradeAuthority:false,billingAuthority:false});
  assert.equal(received.attemptRef,claims.attemptRef);assert.ok(Object.isFrozen(received));
});
test('all three registered audiences are independently bound',async()=>{
  for(const audience of ['unipathway','skillfinch','traindirekt']) {
    const e=await signed({...claims,audience});
    assert.equal((await acceptSessionReceipt(e,{...policy,audience},now,()=>true)).status,'accepted-status-only');
    if(audience!=='unipathway') assert.deepEqual(await acceptSessionReceipt(e,policy,now,()=>true),rejected);
  }
});
test('disabled, cross-tenant, wrong learner, wrong assignment, wrong attempt, wrong key and wrong issuer fail closed',async()=>{
  for(const field of ['tenantRef','subjectRef','assignmentRef','attemptRef']) await reject({...claims,[field]:id(99)});
  await reject(claims,{...policy,enabled:false});await reject(claims,{...policy,keyId:'other'});await reject(claims,{...policy,issuer:'other'});
});
test('stale, expired and future receipts fail closed',async()=>{
  await reject({...claims,issuedAt:now-301,expiresAt:now-1});await reject({...claims,issuedAt:now-60,expiresAt:now});await reject({...claims,issuedAt:now+31,expiresAt:now+90});
});
test('signature and payload tampering do not reach commit',async()=>{
  const e=await signed(claims);const other=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
  const tampered={...e,payload:sessionReceiptPayload({...claims,eventId:id(9)})};
  for(const envelope of [tampered,await signed(claims,other.privateKey),{...e,signature:e.signature+'='},{...e,extra:1}]) assert.deepEqual(await acceptSessionReceipt(envelope,policy,now,()=>assert.fail('unexpected commit')),rejected);
});
test('strict schema disallows extra fields, URLs and unrecognised states',()=>{
  for(const value of [{...claims,url:'https://invalid.example'},{...claims,state:'__proto__'},{...claims,audience:'other'},{...claims,sequence:0},{...claims,expiresAt:now+301}]) assert.throws(()=>sessionReceiptPayload(value));
});
test('sequence and transition boundaries prevent skipped and reopened sessions',async()=>{
  await reject({...claims,sequence:2});await reject({...claims,state:'connected'});
  await reject({...claims,sequence:2,state:'connected'},{...policy,previousSequence:1,previousState:'reserved'});
  await reject({...claims,sequence:2,state:'ready'},{...policy,previousSequence:1,previousState:'terminated'});
  let previousState='reserved',previousSequence=1;
  for(const state of ['provisioning','ready','connected','stop_requested','terminated']){
    const e=await signed({...claims,eventId:id(10+previousSequence),sequence:previousSequence+1,state});
    const r=await acceptSessionReceipt(e,{...policy,previousState,previousSequence},now,()=>true);
    assert.equal(r.status,'accepted-status-only');previousState=state;previousSequence++;
  }
});
test('durable replay/revocation callback must commit; rejection or failure is not success',async()=>{
  const e=await signed(claims);const seen=new Set();
  const once=c=>{if(seen.has(c.eventId))return false;seen.add(c.eventId);return true;};
  assert.equal((await acceptSessionReceipt(e,policy,now,once)).status,'accepted-status-only');
  assert.deepEqual(await acceptSessionReceipt(e,policy,now,once),rejected);
  assert.deepEqual(await acceptSessionReceipt(e,policy,now,()=>{throw Error('database unavailable');}),rejected);
  assert.deepEqual(await acceptSessionReceipt(e,policy,now),rejected);
});
