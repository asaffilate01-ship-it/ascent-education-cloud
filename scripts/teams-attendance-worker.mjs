// Server-only. Run on a trusted host; one queued lesson per invocation.
import {createClient} from '@supabase/supabase-js';
import {validateWorkerConfig} from './lib/worker-config.mjs';
import {retrieveAttendance} from './lib/teams-attendance.mjs';
const env=process.env;validateWorkerConfig('recordings',env);
if(env.MS_ATTENDANCE_ENABLED!=='true')throw Error('Attendance worker is not enabled');
const db=createClient(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const rpc=async(name,args)=>{const r=await db.rpc(name,args);if(r.error)throw Error('database_operation_failed');return r.data;};
const signal=AbortSignal.timeout(300000);let token;
async function get(url){
 const u=new URL(url);if(u.origin!=='https://graph.microsoft.com'||!u.pathname.startsWith('/v1.0/users/')||u.username||u.password||u.hash)throw Error('unsafe_graph_url');
 if(!token){
  const r=await fetch('https://login.microsoftonline.com/'+env.MS_TENANT_ID+'/oauth2/v2.0/token',{method:'POST',redirect:'error',signal,body:new URLSearchParams({client_id:env.MS_CLIENT_ID,client_secret:env.MS_CLIENT_SECRET,scope:'https://graph.microsoft.com/.default',grant_type:'client_credentials'})});
  if(!r.ok)throw Error('microsoft_auth_'+r.status);
  token=(await r.json()).access_token;if(!token)throw Error('microsoft_auth_missing_token');
 }
 const r=await fetch(u.href,{headers:{Authorization:'Bearer '+token},redirect:'error',signal});if(!r.ok)throw Error('graph_'+r.status);return r.json();
}
const claim=await rpc('claim_uni_teams_attendance',{p_tenant:env.UNIPATHWAY_TENANT_ID});
if(!claim)console.log('No eligible attendance import queued.');
else{
 try{
  const rows=await retrieveAttendance(get,claim,{tenant:env.UNIPATHWAY_TENANT_ID,msTenant:env.MS_TENANT_ID});
  await rpc('finish_uni_teams_attendance',{p_session:claim.session.id,p_lease:claim.lease,p_rows:rows});
  console.log('Attendance evidence imported for staff review. No marks changed.');
 }catch(e){
  const code=/^[a-z0-9_]{1,80}$/.test(e.message||'')?e.message:'provider_failure';
  await rpc('finish_uni_teams_attendance',{p_session:claim.session.id,p_lease:claim.lease,p_error:code});
  console.error('Attendance import failed:',code);process.exitCode=1;
 }
}
