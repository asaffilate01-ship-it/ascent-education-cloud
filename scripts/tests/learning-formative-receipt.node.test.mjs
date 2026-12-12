import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {receiptPayload,receiptSigningBytes,acceptFormativeReceipt} from '../../supabase/functions/_shared/learning-formative-receipt.mjs';
const now=1796900000;
const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const key=await webcrypto.subtle.generateKey('Ed25519',false,['sign','verify']);
const other=await webcrypto.subtle.generateKey('Ed25519',false,['sign','verify']);
const claims={schema:'learning-formative-receipt-v1',issuer:'zakstrader-academy',audience:'skillfinch',keyId:'fixture-key',eventId:uuid(1),tenantRef:uuid(2),subjectRef:uuid(3),assignmentRef:uuid(4),consentRef:uuid(5),reviewRef:uuid(6),evidenceDigest:'a'.repeat(64),issuedAt:now,expiresAt:now+120,purpose:'tutor-reviewed-formative'};
const policy={enabled:true,issuer:claims.issuer,audience:claims.audience,keyId:claims.keyId,tenantRef:claims.tenantRef,subjectRef:claims.subjectRef,assignmentRef:claims.assignmentRef,consentRef:claims.consentRef,publicKey:key.publicKey};
const sign=async(c=claims,k=key.privateKey)=>{const payload=receiptPayload(c);const signature=Buffer.from(await webcrypto.subtle.sign('Ed25519',k,receiptSigningBytes(payload))).toString('base64url');return {payload,signature};};
const rejected={status:'rejected'};
test('only a signed, mapped, current and atomically accepted formative receipt succeeds',async()=>{
 const envelope=await sign();const seen=new Set();const once=async c=>{const k=c.issuer+':'+c.audience+':'+c.eventId;if(seen.has(k))return false;seen.add(k);return true;};
 const result=await acceptFormativeReceipt(envelope,policy,now,once);
 assert.deepEqual(result,{status:'accepted-formative-only',officialGrade:false,competencyAward:false,executionAuthority:false});
 assert.deepEqual(await acceptFormativeReceipt(envelope,policy,now,once),rejected);
});
test('fails closed on disabled policy, stale or future receipts, mismatched mapping and wrong key',async()=>{
 const envelope=await sign();let calls=0;const once=async()=>{calls++;return true;};
 for(const p of [{...policy,enabled:false},{...policy,audience:'unipathway'},{...policy,tenantRef:uuid(99)},{...policy,subjectRef:uuid(99)},{...policy,assignmentRef:uuid(99)},{...policy,consentRef:uuid(99)},{...policy,keyId:'other'},{...policy,publicKey:other.publicKey}])assert.deepEqual(await acceptFormativeReceipt(envelope,p,now,once),rejected);
 assert.deepEqual(await acceptFormativeReceipt(envelope,policy,now+120,once),rejected);
 assert.deepEqual(await acceptFormativeReceipt(envelope,policy,now-31,once),rejected);
 assert.equal(calls,0);
});
test('rejects tampering, unsigned local exports and noncanonical or extra claims',async()=>{
 const envelope=await sign();const once=async()=>{throw Error('must not accept');};
 assert.deepEqual(await acceptFormativeReceipt({...envelope,payload:receiptPayload({...claims,eventId:uuid(99)})},policy,now,once),rejected);
 assert.deepEqual(await acceptFormativeReceipt({schema:'zakstrader-formative-practice-v1',officialGrade:false},policy,now,once),rejected);
 assert.throws(()=>receiptPayload({...claims,officialGrade:true}));
 assert.throws(()=>receiptPayload({...claims,expiresAt:now+301}));
 assert.deepEqual(await acceptFormativeReceipt({...envelope,signature:envelope.signature+'='},policy,now,once),rejected);
});
test('no acceptance on revoked consent or uncertain durable storage',async()=>{
 const envelope=await sign();
 assert.deepEqual(await acceptFormativeReceipt(envelope,policy,now,async()=>false),rejected);
 assert.deepEqual(await acceptFormativeReceipt(envelope,policy,now,async()=>{throw Error('storage unavailable');}),rejected);
 assert.deepEqual(await acceptFormativeReceipt(envelope,policy,now),rejected);
});

test('all five known peers can be mapped but unknown or same-issuer audiences cannot',async()=>{const peers=['skillfinch','unipathway','zakstrader-academy','traindirekt','stemcoach'];for(const issuer of peers)for(const audience of peers){if(issuer===audience){assert.throws(()=>receiptPayload({...claims,issuer,audience}));continue;}const c={...claims,issuer,audience};const e=await sign(c);const p={...policy,issuer,audience};assert.deepEqual(await acceptFormativeReceipt(e,p,now,async()=>true),{status:'accepted-formative-only',officialGrade:false,competencyAward:false,executionAuthority:false});assert.deepEqual(await acceptFormativeReceipt(e,{...p,enabled:false},now,async()=>true),rejected);}assert.throws(()=>receiptPayload({...claims,issuer:'unknown'}));});
