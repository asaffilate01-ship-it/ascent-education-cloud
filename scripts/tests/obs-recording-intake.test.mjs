import test from 'node:test';import assert from 'node:assert/strict';
import {validateMp4Probe,checkIntakeSession,localRecordingId,MAX_RECORDING_BYTES} from '../lib/obs-recording-intake.mjs';
import {validateWorkerConfig} from '../lib/worker-config.mjs';
const tenant='11111111-2222-3333-4444-555555555555',id='11111111-2222-3333-4444-666666666666';
const session={id,tenant_id:tenant,provider:'local_classroom',status:'scheduled',ends_at:'2026-11-30T12:00:00Z'};
test('intake requires ended matching non-cancelled class',()=>{
 const now=Date.parse('2026-11-30T13:00:00Z');
 assert.equal(checkIntakeSession(session,tenant,id,now),session);
 for(const row of [{...session,tenant_id:id},{...session,status:'cancelled'},{...session,ends_at:'invalid'},{...session,ends_at:'2026-11-30T14:00:00Z'}])assert.throws(()=>checkIntakeSession(row,tenant,id,now));
});
test('validates MP4 probe metadata, duration, size and codecs',()=>{
 const p={format:{format_name:'mov,mp4,m4a,3gp,3g2,mj2',duration:'30.5',size:'100'},streams:[{codec_type:'video',codec_name:'h264'},{codec_type:'audio',codec_name:'aac'}]};
 assert.equal(validateMp4Probe(p,100),31);
 assert.throws(()=>validateMp4Probe(p,101));assert.throws(()=>validateMp4Probe(p,MAX_RECORDING_BYTES+1));
 assert.throws(()=>validateMp4Probe({...p,streams:[{codec_type:'audio',codec_name:'aac'}]},100));
 assert.throws(()=>validateMp4Probe({...p,format:{...p.format,duration:'999999'}},100));
});
test('content identity is deterministic and scoped to lesson',()=>{
 const hash='a'.repeat(64);assert.equal(localRecordingId(tenant,id,hash),localRecordingId(tenant,id,hash));assert.notEqual(localRecordingId(tenant,id,hash),localRecordingId(tenant,tenant,hash));
});
test('local intake requires explicit enablement but no Microsoft secrets',()=>{
 const env={SUPABASE_URL:'https://example.invalid',SUPABASE_SERVICE_ROLE_KEY:'test',UNIPATHWAY_TENANT_ID:tenant};
 assert.throws(()=>validateWorkerConfig('local-recordings',env),/LOCAL_RECORDING/);
 assert.equal(validateWorkerConfig('local-recordings',{...env,LOCAL_RECORDING_INGEST_ENABLED:'true'}).configuration,'valid');
});
