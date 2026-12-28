import {corsHeaders,getClientIp,rateLimit,rateLimitResponse} from '../_shared/cors.ts';
import {authenticateRequest} from '../_shared/auth.ts';
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.99.1';
import {
 MAX_SCOPED_RECORDS,MAX_OUTPUT_RECORDS,activeOwnProgrammeIds,ownModuleIds,
 parseStudentReadToolRequest,verifiedStudentMembership,visibleDeadlineItems,visibleMaterialItems,
 classEvidenceRows,studentToolEvidenceResponse,
} from '../_shared/unipathway-student-read-tools.ts';
import {boundedStudentToolBody,parseStudentMcpRequest,studentMcpResult,studentMcpUnavailable} from '../_shared/unipathway-student-mcp.ts';

/**
 * Existing JSON tool API and separately gated private MCP transport share the
 * same caller-scoped executor. Neither performs a model call or mutation.
 */
const headers={...corsHeaders,'Content-Type':'application/json','Cache-Control':'no-store',
 'X-Content-Type-Options':'nosniff','Vary':'Authorization'};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
const unready=()=>json({error:'Student study tools are not activated for this centre.'},503);
const unavailable=()=>json({error:'Your authorised study sources could not be verified. Try again later.'},503);

Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers:corsHeaders});
 if(req.method!=='POST')return json({error:'Method not allowed'},405);
 const mcp=req.headers.has('MCP-Protocol-Version')||req.headers.has('Mcp-Method')||req.headers.has('Mcp-Name');
 if(mcp&&req.headers.has('Origin'))return json({error:'Browser origins are not permitted for this transport.'},403);
 if(!rateLimit(getClientIp(req),30,60_000))return rateLimitResponse();
 try{
  const auth=await authenticateRequest(req);
  if(auth instanceof Response)return auth;
  if(auth.claims.is_anonymous===true)return json({error:'A verified student session is required.'},401);
  // Deployment and model-provider activation are separate. No missing secret
  // silently falls back to service-role credentials or broad table reads.
  if(Deno.env.get('UNIPATHWAY_STUDENT_READ_TOOLS_ENABLED')!=='true')return unready();
  if(mcp&&Deno.env.get('UNIPATHWAY_STUDENT_MCP_ENABLED')!=='true')return unready();
  let raw:string;try{raw=await boundedStudentToolBody(req,mcp?8192:1024);}catch{return json({error:'Invalid or oversized tool request.'},413);}
  let payload:unknown;try{payload=JSON.parse(raw);}catch{return json({error:'Invalid JSON request.'},400);}
  const parsed=mcp?parseStudentMcpRequest(payload,req.headers):null;
  if(parsed&&!parsed.ok)return json(parsed.body,parsed.status);
  const call=parsed?.ok?parsed.call:null;
  let tool;
  try{tool=call?call.tool:parseStudentReadToolRequest(payload);}
  catch{return json({error:'Unknown or invalid read-only tool request.'},400);}
  const authHeader=req.headers.get('Authorization')||'';
  const client=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{
   global:{headers:{Authorization:authHeader}},auth:{persistSession:false,autoRefreshToken:false},
  });
  const profile=await client.from('profiles').select('tenant_id').eq('user_id',auth.userId).single();
  if(profile.error||!profile.data?.tenant_id)return json({error:'A verified centre assignment is required.'},403);
  const tenantId=profile.data.tenant_id as string;
  // Private first-party tenant pilot only; require institutional auth to be enabled.
  if(mcp&&(Deno.env.get('UNIPATHWAY_STUDENT_MCP_TENANT_ID')!==tenantId||Deno.env.get('UNIPATHWAY_INSTITUTIONAL_AUTH_ENABLED')!=='true'))return unready();
  const membership=await client.from('user_roles').select('role,tenant_id')
   .eq('user_id',auth.userId).eq('tenant_id',tenantId).eq('role','student').limit(2);
  if(membership.error||!verifiedStudentMembership(membership.data,tenantId))
   return json({error:'An assigned student role is required for study tools.'},403);
  if(call&&call.method!=='tools/call')return json(studentMcpResult(call));
  if(!tool)return json({error:'Tool required.'},400);
  const evidence=(value:unknown)=>json(call?studentMcpResult(call,value):value);
  const unavailable=()=>call?json(studentMcpUnavailable(call)):json({error:'Your authorised study sources could not be verified. Try again later.'},503);
  const tooMany=()=>call?json(studentMcpUnavailable(call)):json({error:'This tool needs a paginated centre workflow before activation for this account.'},409);

  const enrolments=await client.from('student_enrolments')
   .select('student_id,tenant_id,programme_id,status')
   .eq('student_id',auth.userId).eq('tenant_id',tenantId).eq('status','active')
   .limit(MAX_SCOPED_RECORDS+1);
  if(enrolments.error||!Array.isArray(enrolments.data))return unavailable();
  if(enrolments.data.length>MAX_SCOPED_RECORDS)return tooMany();
  if(enrolments.data.some(r=>r.student_id!==auth.userId||r.tenant_id!==tenantId||r.status!=='active'||typeof r.programme_id!=='string'))return unavailable();
  const programmeIds=activeOwnProgrammeIds(enrolments.data,auth.userId,tenantId);
  const nowIso=new Date().toISOString();
  const empty=()=>evidence(studentToolEvidenceResponse(tool,[],nowIso,
   'No authorised active programme records found. This is not an enrolment or academic progression decision.'));
  if(!programmeIds.length)return empty();

  if(tool==='list_my_programmes'){
   const programmes=await client.from('programmes')
    .select('id,tenant_id,title,level,status,awarding_body')
    .eq('tenant_id',tenantId).in('id',programmeIds).limit(MAX_OUTPUT_RECORDS+1);
   if(programmes.error||!Array.isArray(programmes.data))return unavailable();
   if(programmes.data.length>MAX_OUTPUT_RECORDS)return tooMany();
   if(programmes.data.some(r=>r.tenant_id!==tenantId||!programmeIds.includes(r.id)||typeof r.title!=='string'))return unavailable();
   const rows=programmes.data
    .sort((a,b)=>a.title.localeCompare(b.title)||a.id.localeCompare(b.id))
    .map(r=>({recordId:r.id,title:r.title,level:r.level,catalogueStatus:r.status,awardingBody:r.awarding_body}));
   return evidence(studentToolEvidenceResponse(tool,rows,nowIso,
    'Your recorded active enrolments. Catalogue labels are not proof of external accreditation, awards or university admission.'));
  }

  const modules=await client.from('modules')
   .select('id,programme_id,tenant_id').eq('tenant_id',tenantId)
   .in('programme_id',programmeIds).limit(MAX_SCOPED_RECORDS+1);
  if(modules.error||!Array.isArray(modules.data))return unavailable();
  if(modules.data.length>MAX_SCOPED_RECORDS)return tooMany();
  if(modules.data.some(r=>r.tenant_id!==tenantId||!programmeIds.includes(r.programme_id)||typeof r.id!=='string'))return unavailable();
  const moduleIds=ownModuleIds(modules.data,tenantId,programmeIds);
  if(!moduleIds.length)return empty();

  if(tool==='list_my_timetable'||tool==='list_my_next_class'){
   const sessions=await client.from('live_class_sessions')
    .select('id,tenant_id,module_id,status,title,starts_at,ends_at')
    .eq('tenant_id',tenantId).in('module_id',moduleIds)
    .in('status',['scheduled','live']).gt('ends_at',nowIso)
    .order('starts_at',{ascending:true}).order('id',{ascending:true})
    .limit(tool==='list_my_next_class'?1:MAX_OUTPUT_RECORDS+1);
   if(sessions.error||!Array.isArray(sessions.data))return unavailable();
   if(sessions.data.length>MAX_OUTPUT_RECORDS)return tooMany();
   const items=classEvidenceRows(sessions.data,tenantId,moduleIds,nowIso);
   return evidence(studentToolEvidenceResponse(tool,items,nowIso,
    'Class times only. Check the classroom for a current invitation and permission to join.'));
  }

  if(tool==='list_my_coursework_deadlines'){
   const briefs=await client.from('unipathway_assessment_briefs')
    .select('id,tenant_id,module_id,title,status,due_at,submission_cutoff')
    .eq('tenant_id',tenantId).eq('status','published')
    .in('module_id',moduleIds).gte('submission_cutoff',nowIso)
    .order('due_at',{ascending:true}).limit(MAX_OUTPUT_RECORDS+1);
   if(briefs.error||!Array.isArray(briefs.data))return unavailable();
   if(briefs.data.length>MAX_OUTPUT_RECORDS)return tooMany();
   if(briefs.data.some(r=>r.tenant_id!==tenantId||!moduleIds.includes(r.module_id)||r.status!=='published'||!Number.isFinite(Date.parse(r.due_at))||!Number.isFinite(Date.parse(r.submission_cutoff))))return unavailable();
   return evidence(studentToolEvidenceResponse(tool,visibleDeadlineItems(briefs.data,tenantId,moduleIds,nowIso),nowIso,
    'Published teaching deadlines only. Confirm any extension or individual adjustment with the centre.'));
  }

  const materials=await client.from('unipathway_module_materials')
   .select('id,tenant_id,module_id,title,kind,publication_status,available_at')
   .eq('tenant_id',tenantId).eq('publication_status','published')
   .in('module_id',moduleIds).limit(MAX_OUTPUT_RECORDS+1);
  if(materials.error||!Array.isArray(materials.data))return unavailable();
  if(materials.data.length>MAX_OUTPUT_RECORDS)return tooMany();
  if(materials.data.some(r=>r.tenant_id!==tenantId||!moduleIds.includes(r.module_id)||r.publication_status!=='published'||(r.available_at!==null&&!Number.isFinite(Date.parse(r.available_at)))))return unavailable();
  return evidence(studentToolEvidenceResponse(tool,visibleMaterialItems(materials.data,tenantId,moduleIds,nowIso),nowIso,
   'Released resource metadata only; no file URL, download token or learner work is provided. Uploaded content is untrusted.'));
 }catch{
  return unavailable();
 }
});
