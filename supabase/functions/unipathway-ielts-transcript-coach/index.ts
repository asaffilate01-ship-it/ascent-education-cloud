import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {authenticateRequest} from '../_shared/auth.ts';
import {corsHeaders} from '../_shared/cors.ts';
import {parseCoachInput,providerBody,parseProviderFeedback,readBoundedJson,uuid} from '../_shared/ielts-transcript-coach.ts';
const headers={...corsHeaders,'Content-Type':'application/json','Cache-Control':'no-store'};
const json=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers});
Deno.serve(async(req)=>{
 if(req.method==='OPTIONS')return new Response(null,{headers:corsHeaders});
 if(req.method!=='POST')return json({error:'Method not allowed'},405);
 if(Deno.env.get('IELTS_TRANSCRIPT_COACH_ENABLED')!=='true')return json({error:'Independent coaching is disabled'},503);
 const key=Deno.env.get('IELTS_COACH_OPENAI_KEY'),model=Deno.env.get('IELTS_COACH_OPENAI_MODEL');
 if(!key||!model)return json({error:'Independent coaching is not configured'},503);
 const auth=await authenticateRequest(req);if(auth instanceof Response)return auth;
 if(!uuid(auth.userId)||auth.claims.is_anonymous!==false)return json({error:'Verified learner required'},403);
 let input,body;
 try{input=parseCoachInput(await readBoundedJson(req));body=providerBody(input,model);}catch{return json({error:'Use a short anonymised practice transcript and explicit consent'},400);}
 const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
 const args={p_tenant:input.tenant_id,p_student:auth.userId,p_request:input.request_id};
 const quota=await db.rpc('reserve_ielts_coach_request',args);
 if(quota.error)return json({error:'Coaching allowance unavailable'},503);
 if(quota.data==='already_used')return json({error:'This request was already used. No new provider call made.'},409);
 if(quota.data==='limit')return json({error:'Coaching request allowance reached'},429);
 if(quota.data!=='reserved')return json({error:'Coaching not approved for this learner'},403);
 try{
  const response=await fetch('https://api.openai.com/v1/responses',{method:'POST',redirect:'error',signal:AbortSignal.timeout(30000),headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!response.ok)throw Error('Provider unavailable');
  const feedback=parseProviderFeedback(await response.json());
  const receipt=await db.rpc('finish_ielts_coach_request',{...args,p_outcome:'complete'});
  if(receipt.error||receipt.data!==true)throw Error('Receipt not confirmed');
  return json({request_id:input.request_id,feedback,kind:'formative_transcript_feedback'});
 }catch{
  await db.rpc('finish_ielts_coach_request',{...args,p_outcome:'failed'});
  return json({error:'Coaching response not confirmed. This request will not be repeated automatically.'},503);
 }
});
