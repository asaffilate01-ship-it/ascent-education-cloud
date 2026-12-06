import {PGlite} from '@electric-sql/pglite';import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';
import {buildOnboardingActivation} from './activation/build-unipathway-onboarding-forward.mjs';
const db=new PGlite(),id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const t=id(1),other=id(2),director=id(3),leader=id(4),teacher=id(5),student=id(6),foreign=id(7),existing=id(8);
try{
 await db.exec("CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;CREATE SCHEMA auth;CREATE SCHEMA unipathway_acl;GRANT USAGE ON SCHEMA auth,unipathway_acl TO authenticated,anon;CREATE TABLE auth.users(id uuid PRIMARY KEY);CREATE TYPE public.app_role AS ENUM('student','lecturer','centre_director','admissions_admin','programme_leader','superadmin');CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('test.uid',true),'')::uuid$$;CREATE TYPE public.awarding_body AS ENUM('OTHM','QUALIFI','IAB');CREATE TYPE public.programme_status AS ENUM('active','draft','archived');CREATE TABLE public.tenants(id uuid PRIMARY KEY,status text);CREATE TABLE public.profiles(user_id uuid PRIMARY KEY,tenant_id uuid,full_name text);CREATE TABLE public.user_roles(user_id uuid,tenant_id uuid,role public.app_role);CREATE TABLE public.ielts_study_plans(tenant_id uuid,student_id uuid);CREATE TABLE public.programmes(id uuid PRIMARY KEY,tenant_id uuid REFERENCES tenants(id),title text,course_number text,level text,awarding_body awarding_body NOT NULL,credits integer,duration text,modules_count integer,status programme_status NOT NULL,enrolled integer,entry_requirements jsonb,progression_pathway jsonb,launch_phase smallint,updated_at timestamptz DEFAULT now());CREATE TABLE public.modules(id uuid PRIMARY KEY,tenant_id uuid REFERENCES tenants(id),programme_id uuid REFERENCES programmes(id),title text,code text,module_number text,credits integer,status programme_status,lecturer_id uuid,updated_at timestamptz DEFAULT now());CREATE TABLE public.student_enrolments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid,programme_id uuid,student_id uuid,status text);CREATE TABLE public.scheduled_lectures(id uuid PRIMARY KEY,tenant_id uuid,module_id uuid,lecturer_id uuid,is_active boolean,effective_until date);CREATE TABLE public.live_class_sessions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid,module_id uuid,organiser_user_id uuid,status text,starts_at timestamptz,ends_at timestamptz);ALTER TABLE programmes ENABLE ROW LEVEL SECURITY;CREATE POLICY public_active ON programmes FOR SELECT TO anon USING(status='active');CREATE POLICY test_manager ON programmes FOR ALL TO authenticated USING(true) WITH CHECK(true);GRANT SELECT ON programmes TO anon;GRANT SELECT ON public.user_roles TO authenticated;GRANT SELECT,INSERT,UPDATE,DELETE ON programmes,modules,student_enrolments,live_class_sessions TO authenticated;CREATE FUNCTION public.get_user_tenant_id(u uuid) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$SELECT tenant_id FROM public.profiles WHERE user_id=u$$;CREATE FUNCTION public.has_role(u uuid,r public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=u AND role=r)$$;CREATE FUNCTION unipathway_acl.manager(t uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$SELECT public.has_role(auth.uid(),'superadmin') OR (t=public.get_user_tenant_id(auth.uid()) AND (public.has_role(auth.uid(),'centre_director') OR public.has_role(auth.uid(),'programme_leader')))$$;");
 await db.query("INSERT INTO tenants VALUES($1,'active'),($2,'active')",[t,other]);
 for(const [u,tenant,r] of [[director,t,'centre_director'],[leader,t,'programme_leader'],[teacher,t,'lecturer'],[student,t,'student'],[foreign,other,'centre_director']]){
  await db.query('INSERT INTO auth.users VALUES($1)',[u]);await db.query('INSERT INTO profiles VALUES($1,$2,$3)',[u,tenant,'Synthetic '+r]);await db.query('INSERT INTO user_roles VALUES($1,$2,$3)',[u,tenant,r]);
 }
 await db.query("INSERT INTO programmes(id,tenant_id,title,awarding_body,status) VALUES($1,$2,'Existing diploma','OTHM','active')",[existing,t]);
 await db.exec(readFileSync('scripts/activation/unipathway-independent-preparation-type-forward.sql','utf8'));
 await assert.rejects(()=>db.query("UPDATE programmes SET awarding_body='INDEPENDENT_PREPARATION' WHERE id=$1",[existing]));
 await db.exec(readFileSync('scripts/activation/unipathway-ielts-programme-setup-forward.sql','utf8'));
 async function actor(u,sql,args=[],role='authenticated'){await db.query("SELECT set_config('test.uid',$1,false)",[u||'']);await db.exec('SET ROLE '+role);try{return await db.query(sql,args)}finally{await db.exec('RESET ROLE')}}
 const val=async(u,sql,args)=>(await actor(u,sql,args)).rows[0].v;
 const workspace=(u,r,tenant=t)=>val(u,'SELECT public.get_ielts_programme_setup($1,$2) v',[tenant,r]);
 const command=(u,req,k,action,rev,tenant=t)=>val(u,'SELECT public.manage_ielts_programme_setup($1,$2,$3,$4,$5,$6) v',[tenant,req,k,action,rev,'Independently reviewed teaching plan']);
 assert.equal((await workspace(director,'centre_director')).enabled,false);
 await assert.rejects(()=>command(director,id(10),'academic','provision',0));
 await db.query('INSERT INTO unipathway_ielts_programme.gates VALUES($1,true,false)',[t]);
 await assert.rejects(()=>command(leader,id(10),'academic','provision',0));await assert.rejects(()=>command(foreign,id(10),'academic','provision',0));
 await assert.rejects(()=>workspace(student,'centre_director'));await assert.rejects(()=>workspace(foreign,'centre_director'));
 const a=await command(director,id(10),'academic','provision',0);assert.equal(a.status,'draft');assert.equal(a.module_count,8);
 assert.deepEqual(await command(director,id(10),'academic','provision',0),a);
 await assert.rejects(()=>command(director,id(10),'general','provision',0));
 await assert.rejects(()=>command(director,id(11),'academic','provision',0));
 const g=await command(director,id(12),'general','provision',0);assert.notEqual(g.programme_id,a.programme_id);
 const snapshot=await workspace(leader,'programme_leader');assert.equal(snapshot.tracks.length,2);assert.equal(snapshot.tracks[0].modules.length,8);
 assert.ok(snapshot.tracks.every(z=>z.modules.every(m=>m.lecturer_id===null&&m.status==='draft')));
 assert.match(snapshot.tracks[0].modules[3].title,/visual summaries/);assert.match(snapshot.tracks[1].modules[3].title,/letters/);
 assert.equal((await db.query('SELECT count(*)::int n FROM student_enrolments')).rows[0].n,0);
 assert.equal((await db.query('SELECT count(*)::int n FROM live_class_sessions')).rows[0].n,0);
 const first=snapshot.tracks[0].modules[0].module_id;
 await assert.rejects(()=>actor(director,"UPDATE programmes SET status='active' WHERE id=$1",[a.programme_id]));
 await assert.rejects(()=>actor(director,"UPDATE programmes SET awarding_body='INDEPENDENT_PREPARATION' WHERE id=$1",[existing]));
 await assert.rejects(()=>actor(director,"UPDATE modules SET status='active' WHERE id=$1",[first]));
 await assert.rejects(()=>actor(director,"DELETE FROM programmes WHERE id=$1",[a.programme_id]));
 await assert.rejects(()=>actor(director,"INSERT INTO student_enrolments(tenant_id,programme_id,student_id,status) VALUES($1,$2,$3,'active')",[t,a.programme_id,student]));
 await assert.rejects(()=>actor(director,"INSERT INTO live_class_sessions(tenant_id,module_id,status) VALUES($1,$2,'scheduled')",[t,first]));
 await assert.rejects(()=>command(director,id(13),'academic','activate',1));
 await db.query('UPDATE unipathway_ielts_programme.gates SET activation_enabled=true WHERE tenant_id=$1',[t]);
 await assert.rejects(()=>command(director,id(13),'academic','activate',1));
 await actor(director,'UPDATE modules SET lecturer_id=$1 WHERE programme_id=$2',[teacher,a.programme_id]);
 await assert.rejects(()=>command(director,id(13),'academic','activate',1),'missing reviewed allocation backend fails closed');
 // Rehearse actual existing onboarding and reviewed allocation source, not a
 // manually manufactured approval record. All actors/data remain synthetic.
 await db.exec(buildOnboardingActivation());
 await db.exec(readFileSync('scripts/activation/unipathway-module-allocation-forward.sql','utf8'));
 await assert.rejects(()=>command(director,id(13),'academic','activate',1),'assigned is not approved');
 const declaration={subject:'IELTS English preparation',framework:'Independent preparation — no awarding body',level:'IELTS Academic and General Training',experience:'Synthetic reviewed teaching evidence'};
 const answers={'Full legal name':'Synthetic lecturer',Email:'teacher@example.invalid','Competency 1 — Subject':declaration.subject,'Competency 1 — Curriculum / awarding body':declaration.framework,'Competency 1 — Maximum level / grade':declaration.level,'Competency 1 — Relevant qualification or experience':declaration.experience};
 await actor(teacher,"INSERT INTO public.onboarding_application_drafts(user_id,tenant_id,kind,answers) VALUES($1,$2,'lecturer',$3::jsonb)",[teacher,t,JSON.stringify(answers)]);
 const review=(decision)=>actor(director,'SELECT public.review_onboarding_teaching_competency($1,1,$2::jsonb,$3,$4)',[teacher,JSON.stringify(declaration),decision,'Reviewed independent English teaching evidence']);
 await review('approved');
 await db.exec('UPDATE unipathway_module_allocation.activation_gate SET reads_enabled=true,writes_enabled=true');
 const readAllocation=m=>val(director,'SELECT public.get_unipathway_reviewed_allocation($1,$2) v',[m,teacher]);
 const ctx=await readAllocation(first);assert.equal(ctx.reviews.length,1);assert.equal(ctx.decision_current,false);
 await assert.rejects(()=>command(director,id(13),'academic','activate',1),'competency review alone is not module allocation');
 const reviewId=ctx.reviews[0].id;
 for(const mod of snapshot.tracks[0].modules){
  const ctx=await readAllocation(mod.module_id);
  const proof=await val(director,'SELECT public.record_unipathway_reviewed_allocation($1,$2,$3,$4,$5,$6::jsonb,$7) v',[id(30+mod.week),mod.module_id,teacher,reviewId,ctx.updated_at,JSON.stringify(ctx.module_scope),'Independent IELTS module competency reviewed']);
  assert.equal(proof.module_id,mod.module_id);assert.equal(proof.lecturer_id,teacher);
 }
 assert.ok((await workspace(director,'centre_director')).tracks[0].modules.every(m=>m.reviewed));
 const active=await command(director,id(13),'academic','activate',1);assert.equal(active.status,'active');assert.equal(active.revision,2);
 assert.deepEqual(await command(director,id(13),'academic','activate',1),active);
 await assert.rejects(()=>command(director,id(14),'academic','activate',1));
 assert.ok((await workspace(director,'centre_director')).tracks[0].modules.every(m=>m.status==='active'));
 await actor(director,"INSERT INTO student_enrolments(tenant_id,programme_id,student_id,status) VALUES($1,$2,$3,'active')",[t,a.programme_id,student]);
 await actor(director,"INSERT INTO live_class_sessions(tenant_id,module_id,organiser_user_id,status,starts_at,ends_at) VALUES($1,$2,$3,'scheduled',now()+interval '1 day',now()+interval '25 hours')",[t,first,teacher]);
 await assert.rejects(()=>actor(director,"UPDATE modules SET lecturer_id=NULL WHERE id=$1",[first]));
 await review('revoked');
 await assert.rejects(()=>actor(teacher,"INSERT INTO live_class_sessions(tenant_id,module_id,organiser_user_id,status,starts_at,ends_at) VALUES($1,$2,$3,'scheduled',now()+interval '2 days',now()+interval '49 hours')",[t,first,teacher]));
 assert.equal((await workspace(director,'centre_director')).tracks[0].modules[0].reviewed,false);
 const checks=(await db.query(readFileSync('scripts/activation/unipathway-ielts-programme-preflight.sql','utf8'))).rows;
 assert.deepEqual(checks.filter(x=>x.status!=='PRESENT_CHECKED'),[]);
 const visible=await actor(null,'SELECT id FROM programmes ORDER BY id',[],'anon');assert.deepEqual(visible.rows.map(x=>x.id),[existing]);
 await actor(director,"UPDATE programmes SET title='Existing diploma updated' WHERE id=$1",[existing]);
 await assert.rejects(()=>actor(student,'SELECT * FROM unipathway_ielts_programme.audit'));
 await assert.rejects(()=>actor(null,'SELECT public.get_ielts_programme_setup($1,$2)',[t,'centre_director'],'anon'));
 console.log('Independent IELTS programme type, atomic draft tracks, exact retries, role restrictions, reviewed release, draft enrolment/class blocks and existing award isolation passed.');
}finally{await db.close();}
