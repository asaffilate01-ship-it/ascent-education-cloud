import {corsHeaders, rateLimit, rateLimitResponse, getClientIp} from '../_shared/cors.ts';
import {authenticateRequest} from '../_shared/auth.ts';
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';

// Compatibility endpoint for reference-only reservations. Never enrol or invite employees.
const reply=(status:number,body:Record<string,unknown>)=>new Response(JSON.stringify(body),{
 status,headers:{...corsHeaders,'Content-Type':'application/json','Cache-Control':'no-store'}
});
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers:corsHeaders});
 if(req.method!=='POST')return reply(405,{error:'POST required'});
 if(!rateLimit(getClientIp(req),10,60000))return rateLimitResponse();
 try{
  const auth=await authenticateRequest(req);
  if(auth instanceof Response)return auth;
  const body=await req.json().catch(()=>null);
  const {tenantId,offerId,revision,references}=body??{};
  if(!tenantId||!offerId||!Number.isSafeInteger(revision)||revision<0||
    !Array.isArray(references)||!references.length||references.length>100||
    references.some(code=>typeof code!=='string'||!/^[a-z0-9][a-z0-9_-]{2,39}$/i.test(code))||
    Object.keys(body).some(k=>!['tenantId','offerId','revision','references'].includes(k)))
   return reply(400,{error:'Provide centre, offer, revision and 1–100 employee codes only.'});
  const sb=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,
   {global:{headers:{Authorization:req.headers.get('Authorization')!}}});
  const {data,error}=await sb.rpc('manage_uni_corporate_training',{
   p_tenant:tenantId,p_offer:offerId,p_revision:revision,p_action:'reserve',p_refs:references
  });
  if(error||data?.actor!==auth.userId||data?.tenant!==tenantId||data?.offer!==offerId||
    data?.action!=='reserve'||data?.revision!==revision+1)
   return reply(409,{error:'Reservation unconfirmed. Refresh the register before retrying.'});
  return reply(200,{reserved:references.length,revision:data.revision,enrolled:0});
 }catch{return reply(503,{error:'Check the register before retrying.'})}
});
