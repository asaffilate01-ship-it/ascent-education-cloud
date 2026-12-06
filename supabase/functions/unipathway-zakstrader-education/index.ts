import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {authenticateRequest} from '../_shared/auth.ts';
import {corsHeaders,rateLimit,rateLimitResponse,getClientIp} from '../_shared/cors.ts';
import {educationCatalog,matchesEducationCatalog,EDUCATION_VERSION} from '../_shared/education-contract.ts';
import {boundedStudentToolBody} from '../_shared/unipathway-student-read-tools.ts';
const headers={...corsHeaders,'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
const unavailable=()=>json({error:'The education bridge has not been verified for this centre.'},503);
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers:corsHeaders});
 if(req.method!=='POST')return json({error:'Method not allowed'},405);
 if(!rateLimit(getClientIp(req),15,60000))return rateLimitResponse();
 try{
  if(Deno.env.get('UNIPATHWAY_ZAKSTRADER_EDUCATION_ENABLED')!=='true'||Deno.env.get('UNIPATHWAY_INSTITUTIONAL_AUTH_ENABLED')!=='true')return unavailable();
  const auth=await authenticateRequest(req);if(auth instanceof Response)return auth;
  if(auth.claims.is_anonymous!==false||auth.claims.aal!=='aal2')return json({error:'Verified institutional session required'},401);
  const raw=await boundedStudentToolBody(req,256);
  const body=JSON.parse(raw);
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==1||body.version!==EDUCATION_VERSION)return json({error:'Invalid education request'},400);
  const client=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:req.headers.get('Authorization')||''}},auth:{persistSession:false,autoRefreshToken:false}});
  const profile=await client.from('profiles').select('tenant_id').eq('user_id',auth.userId).single();
  const tenant=profile.data?.tenant_id;
  if(profile.error||!tenant||tenant!==Deno.env.get('UNIPATHWAY_ZAKSTRADER_EDUCATION_TENANT_ID'))return unavailable();
  const membership=await client.from('user_roles').select('role,tenant_id').eq('user_id',auth.userId).eq('tenant_id',tenant).eq('role','student').limit(2);
  if(membership.error||membership.data?.length!==1||membership.data[0].role!=='student'||membership.data[0].tenant_id!==tenant)return json({error:'Verified student membership required'},403);
  const key=Deno.env.get('ZAKSTRADER_EDUCATION_SHARED_SECRET')||'';
  const url=Deno.env.get('ZAKSTRADER_EDUCATION_URL')||'';
  if(!/^[a-f0-9]{64}$/.test(key)||url!=='https://uvseiopnzaihcdzzeduh.supabase.co/functions/v1/education-catalog')return unavailable();
  // Fixed, allowlisted destination. Never forward the learner JWT, tenant,
  // user identifier, entered text or any learning data to Zakstrader.
  const remote=await fetch(url,{method:'GET',headers:{'X-Education-Key':key,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(8000)});
  if(!remote.ok||!remote.body)return unavailable();
  const reader=remote.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let size=0,text='';
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>24000){await reader.cancel();return unavailable();}text+=decoder.decode(value,{stream:true});}text+=decoder.decode();}finally{reader.releaseLock();}
  if(!matchesEducationCatalog(JSON.parse(text)))return unavailable();
  return json(educationCatalog());
 }catch{return unavailable();}
});
