import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DEMO_ROLES} from './unipathway-demo-guard.mjs';
import {demoFoundation,demoFoundationSummary} from './unipathway-demo-foundation.mjs';

/** Run only with the in-memory PGlite instance owned by the fresh-schema
 * rehearsal. This does not authenticate to or seed any hosted project.
 * Separate identities deliberately preserve the real separation of duties.
 */
export async function verifyDemoFoundation(db){
 const plan=demoFoundation(),[centre,other]=plan.centres,{byKey}=plan;
 assert.equal((await db.query('select count(*)::int n from auth.users')).rows[0].n,0,'Demo fixture requires a blank offline Auth scaffold');
 // These are reviewed but separately gated office activation scripts. Exercise
 // them in disposable memory, after the baseline schema preflight, never on live.
 await db.exec(readFileSync('scripts/activation/unipathway-office-roles-forward.sql','utf8'));
 await db.exec(readFileSync('scripts/activation/unipathway-office-access-forward.sql','utf8'));
 const available=(await db.query('select unnest(enum_range(null::public.app_role))::text role')).rows.map(r=>r.role);
 for(const role of DEMO_ROLES)assert.ok(available.includes(role),'Missing application role in rehearsed schema: '+role);
 let checks=0,phase='role fixture creation';
 const ok=(value,label)=>{assert.ok(value,label);checks++;};
 const login=async key=>{
  await db.exec('RESET ROLE');
  await db.query("select set_config('request.jwt.claim.sub',$1,true)",[byKey[key].id]);
  await db.exec('SET LOCAL ROLE authenticated');
 };
 const denied=async operation=>{
  await db.exec('SAVEPOINT denied');
  await assert.rejects(operation);
  await db.exec('ROLLBACK TO SAVEPOINT denied; RELEASE SAVEPOINT denied');checks++;
 };
 const value=async(sql,args=[])=>(await db.query(sql,args)).rows[0]?.value;
 const insertCentre=async c=>{
  // Existing signup trigger expects the baseline slug. Each fictional centre is
  // renamed once its actors have been created; explicit profile scope is checked.
  await db.query("insert into public.tenants(id,name,slug) values($1,$2,'unipathway')",[c.id,c.name]);
  for(const a of plan.actors.filter(a=>a.tenantId===c.id)){
   await db.query('insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values($1,$2,now(),$3::jsonb)',[a.id,a.email,JSON.stringify({fixture_namespace:plan.version})]);
   await db.query('update public.profiles set tenant_id=$1,full_name=$2 where user_id=$3',[c.id,a.name,a.id]);
   await db.query('delete from public.user_roles where user_id=$1',[a.id]);
   await db.query('insert into public.user_roles(user_id,role,tenant_id) values($1,$2,$3)',[a.id,a.role,a.roleTenantId]);
  }
  await db.query('update public.tenants set slug=$1 where id=$2',[c.slug,c.id]);
 };
 await db.exec('BEGIN');
 try{
  // The Lovable-managed database currently provides these table grants via
  // managed defaults. PGlite has no hosted default ACL. Reproduce the observed
  // privileges only inside this rolled-back fixture, keeping the actual RLS
  // policies and triggers intact. No hosted grant or migration is executed.
  await db.exec('GRANT SELECT,INSERT,UPDATE ON public.international_education_partners TO authenticated; GRANT SELECT ON public.international_education_partners TO anon');
  await insertCentre(centre);await insertCentre(other);
  const memberships=(await db.query('select user_id,role::text role,tenant_id from public.user_roles')).rows;
  for(const a of plan.actors){
   const rows=memberships.filter(r=>r.user_id===a.id);
   ok(rows.length===1&&rows[0].role===a.role&&rows[0].tenant_id===a.roleTenantId,'Independent role and centre membership: '+a.key);
  }
  phase='programme, learner and class fixtures';
  for(const p of plan.programmes){
   await db.query("insert into public.programmes(id,tenant_id,title,level,awarding_body,status) values($1,$2,$3,$4,$5,'active')",[p.id,centre.id,p.title,p.level,p.awardingBody]);
   await db.query('insert into public.modules(id,tenant_id,programme_id,title,lecturer_id) values($1,$2,$3,$4,$5)',[p.moduleId,centre.id,p.id,p.moduleTitle,byKey.lecturer.id]);
   await db.query('insert into public.student_enrolments(student_id,programme_id,tenant_id) values($1,$2,$3)',[p.learnerId,p.id,centre.id]);
   await db.query("insert into public.invoices(id,tenant_id,student_id,student_name,amount,paid,status) values($1,$2,$3,'Demo learner',$4,0,'pending')",[p.invoiceId,centre.id,p.learnerId,p.amount]);
   await db.query("insert into public.live_class_sessions(id,tenant_id,module_id,title,organiser_user_id,starts_at,ends_at) values($1,$2,$3,$4,$5,now()+interval '1 day',now()+interval '1 day 1 hour')",[p.classId,centre.id,p.moduleId,p.moduleTitle,byKey.lecturer.id]);
   await db.query('insert into public.live_class_invitations(tenant_id,session_id,user_id,invited_by) values($1,$2,$3,$4)',[centre.id,p.classId,p.learnerId,byKey.lecturer.id]);
  }
  phase='other centre and admission fixtures';
  await db.query("insert into public.programmes(id,tenant_id,title,level,awarding_body,status) values($1,$2,'Demo unrelated programme','3','OTHM','active')",[plan.foreignProgrammeId,other.id]);
  await db.query("insert into public.modules(id,tenant_id,programme_id,title) values($1,$2,$3,'Demo unrelated module')",[plan.foreignModuleId,other.id,plan.foreignProgrammeId]);
  await db.query('insert into public.student_enrolments(student_id,programme_id,tenant_id) values($1,$2,$3)',[byKey.foreign_student.id,plan.foreignProgrammeId,other.id]);
  await db.query("insert into public.applications(id,tenant_id,student_name,email,stage) values($1,$2,$3,$4,'unconditional_offer')",[plan.pendingApplicationId,centre.id,byKey.applicant.name,byKey.applicant.email]);
  phase='partner and employer fixtures';
  for(const p of plan.partners)await db.query('insert into public.international_education_partners(id,tenant_id,slug,name,partner_kind) values($1,$2,$3,$4,$5)',[p.id,centre.id,p.slug,p.name,p.kind]);
  for(const e of plan.employers)await db.query('insert into public.unipathway_employer_organisations(id,tenant_id,name,sector) values($1,$2,$3,$4)',[e.id,centre.id,e.name,e.sector]);
  await db.query("insert into public.international_education_partners(id,tenant_id,slug,name,partner_kind) values($1,$2,'demo-foreign','Demo unrelated institution','university')",[plan.foreignPartnerId,other.id]);
  await db.query("insert into public.unipathway_employer_organisations(id,tenant_id,name,sector) values($1,$2,'Demo unrelated employer','Technology')",[plan.foreignEmployerId,other.id]);
  phase='guardian link';
  await db.query('insert into public.parent_student_links(id,parent_id,student_id,tenant_id,verified) values($1,$2,$3,$4,true)',[plan.guardianLinkId,byKey.parent_guardian.id,byKey.student.id,centre.id]);
  const first=plan.programmes[0],second=plan.programmes[1];
  const ownModule=id=>value('select public.can_view_unipathway_module($1) value',[id]);
  phase='learner permission and cross-centre checks';
  await db.exec('RESET ROLE; SET LOCAL ROLE anon');
  ok((await db.query('select id from public.international_education_partners')).rows.length===0,'Anonymous table grant does not disclose protected partner records');
  await db.exec('RESET ROLE');
  await login('student');
  ok(await ownModule(first.moduleId),'Own enrolled module visible');
  ok(!(await ownModule(second.moduleId))&&!(await ownModule(plan.foreignModuleId)),'Peer and other-centre modules remain private');
  await denied(()=>db.query("insert into public.unipathway_employer_organisations(tenant_id,name,sector) values($1,'Unauthorised','Technology')",[centre.id]));
  await denied(()=>db.query("insert into public.international_education_partners(tenant_id,slug,name,partner_kind) values($1,'unauthorised','Unauthorised','university')",[centre.id]));
  await login('foreign_student');
  ok(await ownModule(plan.foreignModuleId)&&!(await ownModule(first.moduleId)),'Other centre sees only its enrolled module');
  await login('applicant');
  ok(!(await ownModule(first.moduleId)),'Applicant has no course access before handover');
  phase='admission handover';
  await login('admissions_admin');
  const options=await value('select public.get_unipathway_admission_options($1) value',[plan.pendingApplicationId]);
  ok(options.candidates.length===1&&options.programmes.length===3,'Actual admissions options expose matching identity and multiple programmes');
  const enrol=()=>value('select public.complete_unipathway_admission($1,$2,$3,$4,$5) value',[plan.pendingApplicationId,byKey.applicant.id,first.id,'unconditional_offer','Demo accepted offer and reviewed identity evidence']);
  const receipt=await enrol();ok(!!receipt&&await enrol()===receipt,'Real admission handover is idempotent');
  await login('applicant');
  ok(await ownModule(first.moduleId),'Real handover unlocks enrolled module');
  ok(!(await value('select public.can_join_unipathway_class($1) value',[first.classId])),'Enrolment does not grant another learner’s class invitation');
  phase='director partner creation';
  await login('centre_director');
  const employers=async()=> (await db.query('select id from public.unipathway_employer_organisations where tenant_id=$1',[centre.id])).rows;
  const partners=async()=> (await db.query('select id from public.international_education_partners where tenant_id=$1',[centre.id])).rows;
  ok((await employers()).length===3&&(await partners()).length===3,'Real partner directories contain multiple fictional records');
  ok((await db.query('select id from public.unipathway_employer_organisations where id=$1',[plan.foreignEmployerId])).rows.length===0,'Other-centre employer is hidden');
  ok((await db.query('select id from public.international_education_partners where id=$1',[plan.foreignPartnerId])).rows.length===0,'Other-centre partner is hidden');
  await db.query("insert into public.unipathway_employer_organisations(id,tenant_id,name,sector) values($1,$2,'Demo additional employer','Technology')",[plan.additionalEmployerId,centre.id]);
  await db.query("insert into public.international_education_partners(id,tenant_id,slug,name,partner_kind) values($1,$2,'demo-additional','Demo additional institution','university')",[plan.additionalPartnerId,centre.id]);
  ok((await employers()).length===4&&(await partners()).length===4,'Actual permitted create operations add another employer and institution');
  phase='office capability checks';
  for(const role of ['office_admin','hr_officer','secretary']){
   await login(role);
   const snapshot=await value('select public.get_my_unipathway_office_workspace($1) value',[role]);
   ok(snapshot.role===role&&snapshot.centreId===centre.id&&Array.isArray(snapshot.capabilities),'Real role-scoped office capability workspace: '+role);
   await denied(()=>db.query('select public.get_my_unipathway_office_workspace($1)',[role==='office_admin'?'hr_officer':'office_admin']));
  }
  phase='franchise candidate against complete historical schema';
  await db.exec('RESET ROLE');
  await db.exec(readFileSync('supabase/franchise/foundation.sql','utf8'));
  // Do not grant legacy membership helpers or role/profile read access to make
  // this test pass. The franchise predicates check the caller's current membership.
  ok(!(await db.query("select has_function_privilege('anon','unipathway_franchise_private.is_hq()','EXECUTE') value")).rows[0].value,'Anonymous callers cannot execute HQ authorization');
  ok(!(await db.query("select has_function_privilege('anon','unipathway_franchise_private.is_centre_director(uuid)','EXECUTE') value")).rows[0].value,'Anonymous callers cannot execute director authorization');
  await login('superadmin');
  const createPlan=(tenant)=>value("insert into public.uni_franchise_plans(tenant_id,revision,city,jurisdiction,package,operator_name,property_model,rent_minor,deposit_minor,setup_minor,centre_gross_minor,consultancy_minor,refunds_minor,taxes_minor,pass_through_minor,online_referrals_minor,staff_minor,lecturer_minor,hr_minor,other_minor) values($1,1,'Fictional','AJK','standard','Synthetic operator','hq_head_lease',0,0,0,100000,0,0,0,0,0,0,0,0,0) returning id value",[tenant]);
  const franchiseA=await createPlan(centre.id),franchiseB=await createPlan(other.id);
  ok(!!franchiseA&&!!franchiseB,'Global HQ can append plans for two verified centres');
  await login('centre_director');
  ok((await db.query('select id from public.uni_franchise_plans')).rows.length===1,'Actual centre role sees one franchise plan');
  const submitEvidence=(tenant,planId)=>value("insert into public.uni_franchise_evidence(tenant_id,plan_id,check_key,evidence_ref,valid_until) values($1,$2,'property_legal','synthetic-ref',current_date+30) returning id value",[tenant,planId]);
  const franchiseEvidence=await submitEvidence(centre.id,franchiseA);
  ok(!!franchiseEvidence,'Actual director submits scoped evidence');
  await denied(()=>submitEvidence(other.id,franchiseB));
  await denied(()=>createPlan(centre.id));
  await login('foreign_director');
  ok((await db.query('select id from public.uni_franchise_plans')).rows[0]?.id===franchiseB,'Second centre sees its own plan only');
  ok((await db.query('select id from public.uni_franchise_evidence')).rows.length===0,'Second centre cannot see first centre evidence');
  await login('student');
  ok((await db.query('select id from public.uni_franchise_plans')).rows.length===0,'Student cannot see franchise plans');
  await login('superadmin');
  ok(!!await value("insert into public.uni_franchise_reviews(tenant_id,plan_id,submission_id,decision,review_ref) values($1,$2,$3,'accepted_for_planning','synthetic-review') returning id value",[centre.id,franchiseA,franchiseEvidence]),'Independent HQ planning review');
  await login('centre_director');
  ok((await db.query('select id from public.uni_franchise_reviews')).rows.length===1,'Director can see own centre review');
  const returnSql="insert into public.uni_franchise_monthly_returns(tenant_id,plan_id,month_start,revision,evidence_ref,classroom_minor,hybrid_minor,consultancy_minor,physical_refunds_minor,physical_excluded_minor,online_minor,online_refunds_minor,online_excluded_minor,rent_minor,staff_minor,lecturer_minor,hr_minor,utilities_minor,other_minor) values($1,$2,(date_trunc('month',current_date)-interval '1 month')::date,1,'fictional-return',100000,0,0,0,0,20000,0,0,10000,0,0,0,0,0) returning id,royalty_minor,agent_minor";
  const monthly=(await db.query(returnSql,[centre.id,franchiseA])).rows[0];
  ok(Number(monthly.royalty_minor)===20000&&Number(monthly.agent_minor)===1000,'Replayed schema derives separate monthly fees');
  await denied(()=>db.query(returnSql,[other.id,franchiseB]));
  await login('foreign_director');
  ok((await db.query('select id from public.uni_franchise_monthly_returns')).rows.length===0,'Monthly returns isolated in replayed schema');
  await login('superadmin');
  ok(!!await value("insert into public.uni_franchise_return_reviews(tenant_id,plan_id,return_id,decision,review_ref) values($1,$2,$3,'accepted_for_review','fictional-review') returning id value",[centre.id,franchiseA,monthly.id]),'Independent HQ manual return review');
  await login('centre_director');
  ok(!!await value("insert into public.uni_franchise_commercial_records(tenant_id,plan_id,record_kind,record_ref,version,amount_minor,basis) values($1,$2,'hr_service','fictional-rate',1,1000,'per_hour') returning id value",[centre.id,franchiseA]),'Director can submit centre service reference');
  await db.exec('RESET ROLE');
  await db.query("delete from public.user_roles where user_id=$1 and role='centre_director'",[byKey.centre_director.id]);
  await login('centre_director');
  ok((await db.query('select id from public.uni_franchise_plans')).rows.length===0,'Revoked membership loses franchise read access');
  await db.exec('RESET ROLE');
  console.log('Franchise candidate complete-history role rehearsal passed; hosted acceptance remains outstanding.');
  await db.exec('RESET ROLE');
  ok((await db.query("select count(*)::int n from public.student_enrolments where application_id=$1",[plan.pendingApplicationId])).rows[0].n===1,'One enrolment receipt, no duplicate writes');
  ok((await db.query('select count(*)::int n from public.invoices where student_id=$1',[byKey.applicant.id])).rows[0].n===0,'Handover did not fabricate a payment');
  console.log(JSON.stringify({...demoFoundationSummary(plan),verifiedChecks:checks,status:'passed',scope:'Actual schema, RLS and RPCs in offline memory; no hosted authentication or integration acceptance'}));
 }catch(error){
  // The offline fixture contains no personal information. Preserve the root SQL
  // error and phase instead of replacing it with the aborted transaction error.
  console.error(JSON.stringify({fixturePhase:phase,code:error.code,message:error.message}));
  throw error;
 }finally{
  await db.exec('ROLLBACK');
  await db.exec('RESET ROLE');
 }
}
