import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { AppStreamClient, CreateStreamingURLCommand, DescribeFleetsCommand } from 'npm:@aws-sdk/client-appstream';
import { authenticateRequest } from '../_shared/auth.ts';
import { corsHeaders, rateLimit } from '../_shared/cors.ts';
import {awsStreamingUserId,approvedStreamOrigin,fleetFitsSession,streamReceipt} from '../_shared/managed-lab-launch.ts';

/**
 * UniPathway AWS lab gateway: authenticated student-owned AppStream/
 * Amazon WorkSpaces Applications streaming URL.
 *
 * This is NOT an EC2 instance allocator and does not expose AWS credentials.
 * A dedicated, tested AWS fleet/stack and restricted IAM principal must exist
 * before AWS_LAB_ENABLED=true. No private AWS URL is stored in Supabase.
 * AWS Academy Learner Lab is separate (institutional invitation, no fake API).
 */
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{
 status,headers:{...corsHeaders,'Content-Type':'application/json','Cache-Control':'no-store'}
});
type Action='readiness'|'request_and_launch'|'launch_existing';
const uid=awsStreamingUserId;
const validId=(id:unknown):id is string=>typeof id==='string'&&
 /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
const awsReady=()=>Deno.env.get('AWS_LAB_ENABLED')==='true'
 && !!Deno.env.get('AWS_LAB_TENANT_ID')
 && !!Deno.env.get('AWS_LAB_STACK_NAME')
 && !!Deno.env.get('AWS_LAB_FLEET_NAME')
 && !!Deno.env.get('AWS_REGION')
 && !!Deno.env.get('AWS_ACCESS_KEY_ID')
 && !!Deno.env.get('AWS_SECRET_ACCESS_KEY')
 && !!Deno.env.get('AWS_LAB_STREAM_ORIGIN')
 && Deno.env.get('AWS_LAB_LIFECYCLE_ENABLED')==='true';

Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers:corsHeaders});
 if(req.method!=='POST')return json({error:'POST required'},405);
 try{
  const authenticated=await authenticateRequest(req);
  if(authenticated instanceof Response)return authenticated;
  const actor=authenticated.userId;
  if(!rateLimit('unipathway-lab:'+actor,8,60_000))
   return json({error:'Too many lab requests; wait one minute.'},429);
  const body=await req.json().catch(()=>null) as Record<string,unknown>|null;
  if(!body||typeof body!=='object'||Array.isArray(body))
   return json({error:'A valid JSON request is required'},400);
  const action=body.action as Action|undefined;
  if(!action||!['readiness','request_and_launch','launch_existing'].includes(action))
   return json({error:'Invalid lab gateway operation'},400);
  const allowed=action==='readiness'?['action']:action==='request_and_launch'?['action','offeringId','mode','classRunId']:['action','sessionId'];
  if(Object.keys(body).some(k=>!allowed.includes(k)))return json({error:'Unexpected lab request field'},400);

  // A student role and ordinary programme enrolment are not sufficient for a
  // paid technology lab. The per-student module grants must be deployed first.
  if(action!=='readiness'&&Deno.env.get('UNIPATHWAY_TECH_LAB_ENTITLEMENTS_ENABLED')!=='true')
   return json({error:'Course-specific technology lab entitlements are not yet activated.'},503);
  const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if(!url||!anon||!serviceKey)return json({error:'Lab service environment incomplete'},503);
  const admin=createClient(url,serviceKey,{auth:{persistSession:false}});
  const userClient=createClient(url,anon,{
   global:{headers:{Authorization:req.headers.get('Authorization')||''}},
   auth:{persistSession:false}
  });
  const {data:profile,error:profileError}=await admin.from('profiles')
   .select('tenant_id').eq('user_id',actor).maybeSingle();
  if(profileError||!profile?.tenant_id)return json({error:'Approved centre assignment required'},403);
  if(authenticated.claims.is_anonymous===true||!validId(actor))return json({error:'Verified account required'},403);
  const roles=await admin.from('user_roles').select('role,tenant_id').eq('user_id',actor).limit(100);
  const student=roles.data?.some(r=>r.role==='student'&&r.tenant_id===profile.tenant_id);
  const staff=roles.data?.some(r=>['lecturer','programme_leader','centre_director'].includes(r.role)&&r.tenant_id===profile.tenant_id||r.role==='superadmin'&&r.tenant_id===null);
  if(roles.error||(!student&&!staff))return json({error:'Verified centre learning or teaching role required'},403);
  const provider=await admin.from('lab_provider_configs').select('enabled,credential_status,budget_monthly').eq('tenant_id',profile.tenant_id).eq('provider','aws_managed').maybeSingle();
  const budgetApproved=!provider.error&&provider.data?.enabled===true&&provider.data.credential_status==='verified'&&Number.isFinite(Number(provider.data.budget_monthly))&&Number(provider.data.budget_monthly)>0;
  let origin='';try{origin=approvedStreamOrigin(Deno.env.get('AWS_LAB_STREAM_ORIGIN'));}catch{/* Missing or invalid config blocks launch. */}
  const configuredBase=awsReady()&&!!origin&&Deno.env.get('AWS_LAB_TENANT_ID')===profile.tenant_id&&budgetApproved&&Deno.env.get('UNIPATHWAY_TECH_LAB_ENTITLEMENTS_ENABLED')==='true';
  const workerHealth=async()=>{const r=await admin.rpc('uni_aws_worker_ready',{p_tenant:profile.tenant_id,p_region:Deno.env.get('AWS_REGION')!,p_stack:Deno.env.get('AWS_LAB_STACK_NAME')!,p_fleet:Deno.env.get('AWS_LAB_FLEET_NAME')!});return !r.error&&r.data===true;};
  const configured=configuredBase&&await workerHealth();
  if(action==='readiness')return json({aws_managed_configured:configured,code:configured?'configured':'connector_setup_required',
   note:'Requires centre configuration, recorded budget and a recent independent cleanup-worker check. Fleet limits are checked at launch; actual billing, capacity and connection require separate verification.'});
  if(!student)return json({error:'Enrolled student role required'},403);
  if(!configured)return json({error:'Approved centre AWS configuration required'},409);
  let sessionId:unknown=body.sessionId;
  if(action==='request_and_launch'){
   if(!validId(body.offeringId))return json({error:'Invalid course lab reference'},400);
   if(!['self_study','online','in_centre'].includes(String(body.mode||'')))
    return json({error:'Invalid lab attendance mode'},400);
   if(body.classRunId!==undefined&&body.classRunId!==null&&!validId(body.classRunId))
    return json({error:'Invalid lecture lab reference'},400);
   // Check AWS provider activation BEFORE reserving a lab session.
   if(!awsReady()||Deno.env.get('AWS_LAB_TENANT_ID')!==profile.tenant_id)
    return json({error:'AWS lab workspace is not yet activated for this centre'},409);
   const {data:offering,error:offeringError}=await admin.from('lms_lab_offerings')
    .select('id,tenant_id,module_id,template_id,published,launch_enabled')
    .eq('id',body.offeringId).maybeSingle();
   if(offeringError||!offering||offering.tenant_id!==profile.tenant_id
     ||!offering.published||!offering.launch_enabled)
    return json({error:'Lab is not approved for this centre'},403);
   const {data:moduleApproved,error:entitlementError}=await userClient.rpc(
    'check_my_unipathway_tech_lab',{p_module:offering.module_id});
   if(entitlementError||moduleApproved!==true)
    return json({error:'This learner does not have a current approved technology lab allocation.'},403);
   const {data:template,error:templateError}=await admin.from('lab_templates')
    .select('id,tenant_id,provider,active').eq('id',offering.template_id).maybeSingle();
   if(templateError||!template||template.provider!=='aws_managed'||!template.active||template.tenant_id!==profile.tenant_id)
    return json({error:'Direct launch is only available for a verified managed AWS lab'},409);
   const {data:cfg,error:cfgError}=await admin.from('lab_provider_configs')
    .select('enabled,credential_status').eq('tenant_id',profile.tenant_id)
    .eq('provider','aws_managed').maybeSingle();
   if(cfgError||!cfg?.enabled||cfg.credential_status!=='verified')
    return json({error:'AWS provider approval is incomplete'},409);
   const {data:reserved,error:reserveError}=await userClient.rpc(
    'request_unipathway_managed_lab',{
     p_offering:body.offeringId,p_mode:body.mode,
     p_class_run:body.classRunId||null
    });
   if(reserveError)return json({error:reserveError.message||'Lab access was denied'},403);
   sessionId=reserved;
  }
  if(!validId(sessionId))return json({error:'Invalid owned lab attempt'},400);
  const {data:session,error:sessionError}=await admin.from('lab_sessions')
   .select('id,tenant_id,student_id,template_id,offering_id,class_run_id,launch_mode,status,expires_at,stop_requested_at')
   .eq('id',sessionId).maybeSingle();
  if(sessionError||!session||session.student_id!==actor||session.tenant_id!==profile.tenant_id)
   return json({error:'No permitted lab session found'},403);
  if(!session.offering_id||!['provisioning','ready','active','paused'].includes(session.status)
     ||session.stop_requested_at || !session.expires_at
     ||!Number.isFinite(Date.parse(session.expires_at))||Date.parse(session.expires_at)<=Date.now())
   return json({error:'Lab attempt is inactive or expired'},409);
  const {data:offering,error:offeringError}=await admin.from('lms_lab_offerings')
   .select('id,template_id,module_id,tenant_id,published,launch_enabled,session_minutes')
   .eq('id',session.offering_id).maybeSingle();
  if(offeringError||!offering||offering.tenant_id!==profile.tenant_id
    ||session.template_id!==offering.template_id
    ||!offering.published||!offering.launch_enabled)
   return json({error:'Lab was withdrawn or is no longer active'},403);
  const {data:module,error:moduleError}=await admin.from('modules')
   .select('programme_id,tenant_id').eq('id',offering.module_id).maybeSingle();
  if(moduleError||!module||module.tenant_id!==profile.tenant_id)
   return json({error:'Lab course record unavailable'},403);
  const {data:labEntitlement,error:labEntitlementError}=await userClient.rpc(
   'check_my_unipathway_tech_lab',{p_module:offering.module_id});
  if(labEntitlementError||labEntitlement!==true)
   return json({error:'Your approved course-specific technology lab access is no longer current.'},403);
  const {data:enrolment,error:enrolError}=await admin.from('student_enrolments')
   .select('id').eq('tenant_id',profile.tenant_id).eq('student_id',actor)
   .eq('programme_id',module.programme_id).eq('status','active').limit(1);
  if(enrolError||!enrolment?.length)return json({error:'Active programme enrolment required'},403);
  const {data:template,error:templateError}=await admin.from('lab_templates')
   .select('provider,active,tenant_id').eq('id',session.template_id).maybeSingle();
  if(templateError||!template||!template.active||template.provider!=='aws_managed'
    ||template.tenant_id!==profile.tenant_id)
   return json({error:'Managed AWS lab provider not available'},409);
  const {data:cfg,error:cfgError}=await admin.from('lab_provider_configs')
   .select('enabled,credential_status').eq('tenant_id',profile.tenant_id)
   .eq('provider','aws_managed').maybeSingle();
  if(cfgError||!cfg?.enabled||cfg.credential_status!=='verified'
    ||!awsReady()||Deno.env.get('AWS_LAB_TENANT_ID')!==profile.tenant_id)
   return json({error:'Approved AWS managed lab is not configured'},409);

  // A relaunch is a read-only entitlement recheck, never a second reservation.
  const authorised=async()=>{
   const [entitled,currentOffering,currentRole,currentEnrolment]=await Promise.all([
    userClient.rpc('check_my_unipathway_tech_lab',{p_module:offering.module_id}),
    admin.from('lms_lab_offerings').select('id,tenant_id,module_id,template_id,published,launch_enabled,modes,session_minutes').eq('id',session.offering_id).maybeSingle(),
    admin.from('user_roles').select('role,tenant_id').eq('user_id',actor).eq('tenant_id',profile.tenant_id).eq('role','student').limit(1),
    admin.from('student_enrolments').select('id').eq('tenant_id',profile.tenant_id).eq('student_id',actor).eq('programme_id',module.programme_id).eq('status','active').limit(1)
   ]);
   const v=currentOffering.data;
   if(entitled.error||entitled.data!==true||currentOffering.error||!v||v.tenant_id!==profile.tenant_id||v.template_id!==session.template_id||v.module_id!==offering.module_id||!v.published||!v.launch_enabled||v.session_minutes!==offering.session_minutes||!Array.isArray(v.modes)||!v.modes.includes(session.launch_mode)||currentRole.error||!currentRole.data?.length||currentEnrolment.error||!currentEnrolment.data?.length)return false;
   if(session.launch_mode==='self_study')return session.class_run_id===null;
   if(!['online','in_centre'].includes(session.launch_mode)||!validId(session.class_run_id))return false;
   const [run,invite]=await Promise.all([
    admin.from('lab_class_runs').select('id,tenant_id,template_id,status,starts_at,ends_at').eq('id',session.class_run_id).maybeSingle(),
    admin.from('lms_lab_class_invitations').select('run_id,tenant_id,student_id,status').eq('run_id',session.class_run_id).eq('tenant_id',profile.tenant_id).eq('student_id',actor).eq('status','invited').maybeSingle()
   ]);
   const r=run.data,now=Date.now();
   return !run.error&&!!r&&r.tenant_id===profile.tenant_id&&r.template_id===session.template_id&&['scheduled','active'].includes(r.status)&&Number.isFinite(Date.parse(r.starts_at))&&Number.isFinite(Date.parse(r.ends_at))&&now>=Date.parse(r.starts_at)-20*60000&&now<=Date.parse(r.ends_at)+20*60000&&!invite.error&&!!invite.data;
  };
  if(!await authorised())return json({error:'Lab access or class invitation is no longer valid'},403);

  // Bind the provider identity to the immutable LMS attempt, not a learner-wide identity.
  // A separate worker can expire this attempt without touching another valid lab.
  const binding=await admin.rpc('prepare_uni_aws_lab_broker',{p_session:session.id,p_tenant:profile.tenant_id,p_student:actor,p_region:Deno.env.get('AWS_REGION')!,p_stack:Deno.env.get('AWS_LAB_STACK_NAME')!,p_fleet:Deno.env.get('AWS_LAB_FLEET_NAME')!});
  if(binding.error||binding.data!==session.id)return json({error:'Broker unavailable, already issuing a link or legacy attempt requires reconciliation'},409);
  // WorkSpaces Applications is an AWS-hosted streamed lab, not the public EC2 console.
  // The URL is a 60-second bearer capability: don't log or persist it.
  const client=new AppStreamClient({region:Deno.env.get('AWS_REGION')!,maxAttempts:2});
  let receipt:{url:string;validitySeconds:number}|undefined;
  let receiptDeadline=0;
  try{
   const fleetName=Deno.env.get('AWS_LAB_FLEET_NAME')!;
   const signal=AbortSignal.timeout(15000);
   const fleet=await client.send(new DescribeFleetsCommand({Names:[fleetName]}),{abortSignal:signal});
   if(fleet.Fleets?.length!==1||!fleetFitsSession(fleet.Fleets[0],fleetName,offering.session_minutes,session.expires_at))
    return json({error:'Fleet is not running with approved duration, idle and disconnect limits for the remaining lab window'},409);
   const outcome=await client.send(new CreateStreamingURLCommand({
    FleetName:Deno.env.get('AWS_LAB_FLEET_NAME')!,
    StackName:Deno.env.get('AWS_LAB_STACK_NAME')!,
    UserId:uid(session.id),
    Validity:60,
    SessionContext:'unipathway-lab:'+session.id
   }),{abortSignal:signal});
   const receivedAt=Date.now();
   receipt=streamReceipt(outcome.StreamingURL,outcome.Expires,origin,receivedAt);
   receiptDeadline=receivedAt+receipt.validitySeconds*1000;
  }catch{
   return json({error:'AWS streaming capacity or provider access unavailable; retry later'},503);
  }finally{client.destroy();}
  if(!receipt||!await authorised()||!await workerHealth())return json({error:'Lab access changed; no launch link returned'},403);
  // Never reset an already active/paused provider state or resurrect a stopped row.
  const stamp=new Date().toISOString();
  const {data:confirmed,error:updateError}=await admin.from('lab_sessions').update({
   ...(session.status==='provisioning'?{status:'ready'}:{}),broker_ready_at:stamp,
   last_activity_at:stamp
  }).eq('id',session.id).eq('student_id',actor).eq('tenant_id',profile.tenant_id).eq('status',session.status)
   .eq('offering_id',session.offering_id).eq('template_id',session.template_id).eq('expires_at',session.expires_at)
   .is('stop_requested_at',null).gt('expires_at',stamp).select('id').maybeSingle();
  if(updateError||confirmed?.id!==session.id)return json({error:'Lab access changed or could not be audited; no link returned'},409);
  // AWS-issued bearer capability remains valid until its own expiry; no provider shutdown is claimed.
  const remaining=Math.floor((receiptDeadline-Date.now())/1000);
  if(remaining<1)return json({error:'Provider link expired before confirmation; request a fresh link'},409);
  return json({status:'launch_url_issued',url:receipt.url,validitySeconds:remaining,
    sessionId:session.id,note:'Session link issued; actual AWS streaming connection and task completion are not yet verified.'});
 }catch{
  return json({error:'Lab gateway unavailable. Contact course administration.'},503);
 }
});
