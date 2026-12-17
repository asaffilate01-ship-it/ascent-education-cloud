// Trusted institutional ingestion host only. Never deploy secrets to classroom devices or browsers.
import {createClient} from '@supabase/supabase-js';
import {Upload} from 'tus-js-client';
import {createReadStream,createWriteStream} from 'node:fs';
import {lstat,mkdtemp,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {Transform} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {validateWorkerConfig} from './lib/worker-config.mjs';
import {checkIntakeSession,validateMp4Probe,localRecordingId,MAX_RECORDING_BYTES} from './lib/obs-recording-intake.mjs';
const env=process.env;
const [sessionId,input,approval,...extra]=process.argv.slice(2);
let temp;
async function run(){
 const offline=sessionId==='--check-local';
 if(offline){
  if(!input||approval||extra.length)throw Error('usage_check_local_mp4_only');
 }else{
 validateWorkerConfig('local-recordings',env);
 if(approval!=='--confirm-authorised-recording'||extra.length||!input||!sessionId)throw Error('usage_session_mp4_and_explicit_approval_required');
 }
 async function prepareUpload(){
 const origin=new URL(env.SUPABASE_URL),tenant=env.UNIPATHWAY_TENANT_ID;
 const db=createClient(origin.origin,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const checked=r=>{if(r.error)throw Error('database_or_storage_operation_failed');return r.data;};
 const loadSession=async()=>checkIntakeSession(checked(await db.from('live_class_sessions').select('id,tenant_id,provider,status,ends_at').eq('id',sessionId).eq('tenant_id',tenant).maybeSingle()),tenant,sessionId);
 await loadSession();
 return {origin,tenant,db,checked,loadSession};
 }
 const upload=offline?null:await prepareUpload();
 const source=await lstat(input);
 if(!source.isFile()||source.isSymbolicLink()||source.size<=0||source.size>MAX_RECORDING_BYTES||!/\.mp4$/i.test(input))throw Error('invalid_source_mp4');
 temp=await mkdtemp(join(tmpdir(),'unipathway-obs-'));
 const file=join(temp,'capture.mp4'),hash=createHash('sha256');let bytes=0;
 const signal=AbortSignal.timeout(45*60*1000);
 await pipeline(createReadStream(input),new Transform({transform(chunk,encoding,callback){
  bytes+=chunk.length;if(bytes>MAX_RECORDING_BYTES)return callback(Error('recording_exceeds_limit'));hash.update(chunk);callback(null,chunk);
 }}),createWriteStream(file,{mode:0o600,flags:'wx'}),{signal});
 if(bytes!==source.size||(await stat(file)).size!==bytes)throw Error('recording_changed_during_copy');
 // ffprobe sees only the isolated local file. Never supply institutional secrets to the child.
 const probe=await promisify(execFile)('ffprobe',['-v','error','-protocol_whitelist','file','-show_format','-show_streams','-of','json',file],{timeout:30000,maxBuffer:1024*1024,env:{PATH:env.PATH||'/usr/bin:/bin'}});
 const metadata=JSON.parse(probe.stdout);
 const duration=validateMp4Probe(metadata,bytes),digest=hash.digest('hex');
 if(!upload){
  const audioTracks=metadata.streams.filter(s=>s.codec_type==='audio').length;
  console.log(JSON.stringify({durationSeconds:duration,bytes,audioTracks,sha256:digest,uploaded:false}));
  if(!audioTracks)throw Error('missing_audio_review_capture');
  return;
 }
 const {origin,tenant,db,checked,loadSession}=upload;
 const id=localRecordingId(tenant,sessionId,digest),path=tenant+'/'+sessionId+'/'+id+'.mp4';
 const existing=checked(await db.from('live_class_artifacts').select('id,tenant_id,session_id,storage_reference').eq('id',id).maybeSingle());
 if(existing){if(existing.tenant_id!==tenant||existing.session_id!==sessionId||existing.storage_reference!==path)throw Error('artifact_identity_conflict');console.log('Identical recording already registered; no changes.');return;}
 await loadSession();
 const storageHost=origin.hostname.endsWith('.supabase.co')?origin.hostname.replace('.supabase.co','.storage.supabase.co'):origin.hostname;
 await new Promise((resolve,reject)=>{
  const stream=createReadStream(file);
  const transfer=new Upload(stream,{endpoint:'https://'+storageHost+'/storage/v1/upload/resumable',uploadSize:bytes,chunkSize:6*1024*1024,retryDelays:[0,1000,3000,5000],removeFingerprintOnSuccess:true,
   headers:{authorization:'Bearer '+env.SUPABASE_SERVICE_ROLE_KEY,'x-upsert':'false'},
   metadata:{bucketName:'unipathway-class-media',objectName:path,contentType:'video/mp4',cacheControl:'0'},
   onError:()=>{cleanup();reject(Error('private_upload_failed'));},onSuccess:()=>{cleanup();resolve();}});
  const abort=()=>{void transfer.abort();cleanup();reject(Error('upload_timeout'));};
  const cleanup=()=>{signal.removeEventListener('abort',abort);stream.destroy();};
  if(signal.aborted){abort();return;}signal.addEventListener('abort',abort,{once:true});transfer.start();
 });
 await loadSession();
 checked(await db.from('live_class_artifacts').insert({id,tenant_id:tenant,session_id:sessionId,artifact_type:'recording',storage_reference:path,publication_status:'draft',available_at:null,metadata:{ingestion_status:'verified',source:'approved_obs',sha256:digest,bytes,duration_seconds:duration}}));
 console.log('Private OBS recording registered as a draft; separate review and release required.');
}
try{await run();}catch(e){const code=/^[a-z0-9_]{1,80}$/.test(e.message||'')?e.message:'intake_failed_check_configuration_and_private_orphans';console.error(code);process.exitCode=1;}
finally{if(temp)await rm(temp,{recursive:true,force:true});}
