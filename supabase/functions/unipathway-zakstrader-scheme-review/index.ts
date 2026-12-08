import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {authenticateRequest} from '../_shared/auth.ts';
import {corsHeaders,rateLimit,rateLimitResponse,getClientIp} from '../_shared/cors.ts';
import {boundedStudentToolBody} from '../_shared/unipathway-student-mcp.ts';
import {fetchAcademyScheme} from '../_shared/zakstrader-scheme.mjs';
import {REVIEW_VERSION,reviewProgrammeId,projectValidatedScheme} from '../_shared/zakstrader-review-contract.ts';

const headers={...corsHeaders,'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
const unavailable=()=>json({error:'The academic scheme is unavailable or not enabled for this centre.'},503);
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers:corsHeaders});
 if(req.method!=='POST')return json({error:'Method not allowed'},405);
 if(!rateLimit(getClientIp(req),10,60000))return rateLimitResponse();
 try{
  if(Deno.env.get('UNIPATHWAY_INSTITUTIONAL_AUTH_ENABLED')!=='true'||Deno.env.get('UNIPATHWAY_ZAKSTRADER_SCHEME_REVIEW_ENABLED')!=='true'||Deno.env.get('UNIPATHWAY_ZAKSTRADER_SCHEME_ENABLED')!=='true'||Deno.env.get('UNIPATHWAY_ZAKSTRADER_PROGRAMMES_ENABLED')!=='true')return unavailable();
  const auth=await authenticateRequest(req);if(auth instanceof Response)return auth;
  if(auth.claims.is_anonymous!==false||auth.claims.aal!=='aal2')return json({error:'Verified institutional session required'},401);
  let body:unknown;
  try{body=JSON.parse(await boundedStudentToolBody(req,512));}catch{return json({error:'Invalid academic review request'},400);}
  if(!body||typeof body!=='object'||Array.isArray(body))return json({error:'Invalid academic review request'},400);
  const b=body as Record<string,unknown>;
  if(Object.keys(b).length!==3||b.version!==REVIEW_VERSION||!reviewProgrammeId(b.programmeId)||(b.role!=='programme_leader'&&b.role!=='centre_director'))return json({error:'Invalid academic review request'},400);
  const client=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:req.headers.get('Authorization')||''}},auth:{persistSession:false,autoRefreshToken:false}});
  const profile=await client.from('profiles').select('tenant_id').eq('user_id',auth.userId).single();
  const tenant=profile.data?.tenant_id;
  if(profile.error||!tenant||tenant!==Deno.env.get('UNIPATHWAY_ZAKSTRADER_SCHEME_TENANT_ID'))return unavailable();
  const membership=await client.from('user_roles').select('role,tenant_id').eq('user_id',auth.userId).eq('tenant_id',tenant).eq('role',b.role).limit(2);
  if(membership.error||membership.data?.length!==1||membership.data[0].role!==b.role||membership.data[0].tenant_id!==tenant)return json({error:'Verified academic membership required'},403);
  // Fixed-origin adapter fetches an academic draft only. Never forward identity or JWT.
  const result=await fetchAcademyScheme((name:string)=>Deno.env.get(name));
  if(result.status!=='draft-not-published')return unavailable();
  const projection=projectValidatedScheme(result.scheme,b.programmeId);
  return projection?json(projection):unavailable();
 }catch{return unavailable();}
});
