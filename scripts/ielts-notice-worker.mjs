// Trusted one-shot worker; no Lovable gateway, arbitrary recipients or browser secrets.
import {createClient} from '@supabase/supabase-js';
import {noticeConfig,readNoticeJob,sendNotice} from './lib/ielts-notice-worker.mjs';
const env=process.env,config=noticeConfig(env);
if(process.argv.includes('--check')){console.log('IELTS notice configuration valid; provider connectivity not tested.');process.exit(0);}
const db=createClient(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const rpc=async(name,args)=>{const result=await db.rpc(name,args);if(result.error)throw Error('Notice database operation unavailable');return result.data;};
const scope={p_tenant:config.tenant};
const count=await rpc('scan_ielts_tutorial_notices',scope);if(!Number.isInteger(count)||count<0||count>200)throw Error('Unverified scan receipt');
console.log('Tutorial notice scan completed.');
if(config.send){
 for(let i=0;i<10;i++){
  const raw=await rpc('claim_ielts_tutorial_notice',scope);if(raw===null)break;
  const job=readNoticeJob(raw,config.tenant),args={...scope,p_id:job.id,p_lease:job.lease};
  const authorized=await rpc('authorize_ielts_tutorial_notice',args);if(authorized===null)continue;
  const confirmed=readNoticeJob(authorized,config.tenant);
  if(JSON.stringify(confirmed)!==JSON.stringify(job))throw Error('Notice authorization changed');
  let provider;
  try{provider=await sendNotice(fetch,confirmed,config,env.IELTS_NOTICE_RESEND_KEY);}
  catch{await rpc('finish_ielts_tutorial_notice',{...args,p_outcome:'needs_review',p_provider_id:null});console.error('Tutorial email requires provider review. No automatic retry.');process.exitCode=1;continue;}
  if(await rpc('finish_ielts_tutorial_notice',{...args,p_outcome:'accepted',p_provider_id:provider})!==true)throw Error('Provider accepted; database receipt unconfirmed. Reconcile before retry.');
  console.log('Provider accepted tutorial email; delivery not confirmed.');
 }
}
