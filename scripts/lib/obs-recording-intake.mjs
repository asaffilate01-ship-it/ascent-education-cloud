import {createHash} from 'node:crypto';
export const MAX_RECORDING_BYTES=2*1024*1024*1024;
const uuid=/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
export function checkIntakeSession(session,tenant,sessionId,now=Date.now()){
 if(!uuid.test(tenant)||!uuid.test(sessionId)||!session||session.tenant_id!==tenant||session.id!==sessionId||!['local_classroom','microsoft_teams'].includes(session.provider)||session.status==='cancelled'||session.status==='deleted'||!Number.isFinite(Date.parse(session.ends_at))||Date.parse(session.ends_at)>now)throw Error('invalid_or_unended_session');
 return session;
}
export function validateMp4Probe(probe,bytes){
 if(!Number.isSafeInteger(bytes)||bytes<=0||bytes>MAX_RECORDING_BYTES)throw Error('invalid_recording_size');
 if(!probe||!Array.isArray(probe.streams)||!String(probe.format?.format_name||'').split(',').includes('mp4'))throw Error('invalid_mp4_container');
 const duration=Number(probe.format.duration);
 if(!Number.isFinite(duration)||duration<=0||duration>12*3600||Number(probe.format.size)!==bytes)throw Error('invalid_recording_duration_or_size');
 if(!probe.streams.some(s=>s.codec_type==='video'&&s.codec_name==='h264')||probe.streams.some(s=>!['video','audio'].includes(s.codec_type)||s.codec_type==='video'&&s.codec_name!=='h264'||s.codec_type==='audio'&&s.codec_name!=='aac'))throw Error('unsupported_recording_codec');
 return Math.ceil(duration);
}
export function localRecordingId(tenant,session,hash){
 if(!uuid.test(tenant)||!uuid.test(session)||!/^[a-f0-9]{64}$/.test(hash))throw Error('invalid_recording_identity');
 const h=createHash('sha256').update(JSON.stringify(['obs',tenant,session,hash])).digest('hex');
 return h.slice(0,8)+'-'+h.slice(8,12)+'-4'+h.slice(13,16)+'-8'+h.slice(17,20)+'-'+h.slice(20,32);
}
