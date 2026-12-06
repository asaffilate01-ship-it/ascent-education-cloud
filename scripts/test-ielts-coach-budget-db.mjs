// Synthetic PostgreSQL acceptance; never connects to hosted data or providers.
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite(),id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const t=id(1),other=id(2),manager=id(3),tutor=id(4),student=id(5),student2=id(6),otherStudent=id(7),otherManager=id(8),unapproved=id(9),module=id(10),slot=id(11),clash=id(12);
try{
 await db.exec("CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;CREATE SCHEMA auth;GRANT USAGE ON SCHEMA auth TO authenticated;CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;CREATE TABLE public.tenants(id uuid PRIMARY KEY,status text);CREATE TABLE public.profiles(user_id uuid PRIMARY KEY,tenant_id uuid,full_name text);CREATE TABLE public.user_roles(user_id uuid,tenant_id uuid,role text);CREATE TABLE public.ielts_study_plans(tenant_id uuid,student_id uuid);CREATE TABLE public.modules(id uuid PRIMARY KEY,tenant_id uuid,lecturer_id uuid);CREATE TABLE public.live_class_sessions(id uuid PRIMARY KEY,tenant_id uuid,module_id uuid,organiser_user_id uuid,status text,starts_at timestamptz,ends_at timestamptz,delivery_mode text,room_name text);CREATE TABLE public.live_class_invitations(tenant_id uuid,session_id uuid,user_id uuid,status text,expires_at timestamptz);");
 await db.query("INSERT INTO public.tenants VALUES($1,'active'),($2,'active')",[t,other]);
 for(const [u,tenant,role] of [[manager,t,'centre_director'],[tutor,t,'lecturer'],[student,t,'student'],[student2,t,'student'],[otherStudent,other,'student'],[otherManager,other,'centre_director'],[unapproved,t,'lecturer']]){
  await db.query('INSERT INTO public.profiles VALUES($1,$2,$3)',[u,tenant,'Synthetic '+role+' '+u.slice(-2)]);
  await db.query('INSERT INTO public.user_roles VALUES($1,$2,$3)',[u,tenant,role]);
  if(role==='student')await db.query('INSERT INTO public.ielts_study_plans VALUES($1,$2)',[tenant,u]);
 }
 await db.exec(readFileSync('scripts/activation/unipathway-ielts-tutorial-booking-forward.sql','utf8'));
 async function actor(u,sql,args=[],role='authenticated'){await db.query("SELECT set_config('test.uid',$1,false)",[u||'']);await db.exec('SET ROLE '+role);try{return await db.query(sql,args);}finally{await db.exec('RESET ROLE');}}
 const val=async(u,s,args)=> (await actor(u,s,args)).rows[0].v;
 const read=(u,role,tenant=t)=>val(u,'SELECT public.get_ielts_tutorial_workspace($1,$2) v',[tenant,role]);
 const approve=(u,role,req,person,kind,allow=true,tenant=t)=>val(u,'SELECT public.set_ielts_tutorial_participant($1,$2,$3,$4,$5,$6) v',[tenant,role,req,person,kind,allow]);
 const command=(u,role,req,act,s,rev,extra=[],tenant=t)=>val(u,'SELECT public.manage_ielts_tutorial_slot($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) v',[tenant,role,req,act,s,rev,...Array.from({length:5},(_,i)=>extra[i]??null)]);
 const start=(await db.query("SELECT (now()+interval '2 days')::text s")).rows[0].s;
 const next=(await db.query("SELECT (now()+interval '3 days')::text s")).rows[0].s;
 assert.equal((await read(manager,'centre_director')).enabled,false);
 await assert.rejects(()=>approve(manager,'centre_director',id(20),tutor,'lecturer'));
 await db.query('INSERT INTO unipathway_ielts_tutorial.gates VALUES($1,true),($2,true)',[t,other]);
 await assert.rejects(()=>read(otherStudent,'student',t));
 await assert.rejects(()=>read(student,'centre_director'));
 assert.equal((await read(student,'student')).eligible,false);
 await assert.rejects(()=>approve(student,'student',id(20),student,'student'));
 const approved=await approve(manager,'centre_director',id(20),tutor,'lecturer');
 assert.deepEqual(await approve(manager,'centre_director',id(20),tutor,'lecturer'),approved);
 await assert.rejects(()=>approve(manager,'centre_director',id(20),student,'student'));
 await approve(manager,'centre_director',id(21),student,'student');await approve(manager,'centre_director',id(22),student2,'student');
 await assert.rejects(()=>approve(manager,'centre_director',id(23),otherStudent,'student'));
 await assert.rejects(()=>actor(student,'SELECT * FROM unipathway_ielts_tutorial.participants'));
 await assert.rejects(()=>actor(null,'SELECT public.get_ielts_tutorial_workspace($1,$2)',[t,'student'],'anon'));
 await assert.rejects(()=>command(unapproved,'lecturer',id(24),'publish',slot,0,[unapproved,start,'in_class','speaking','Room A']));

 await db.exec("CREATE TABLE auth.users(id uuid PRIMARY KEY,deleted_at timestamptz,is_anonymous boolean,banned_until timestamptz)");
 await db.query('INSERT INTO auth.users VALUES($1,NULL,false,NULL),($2,NULL,false,NULL),($3,NULL,false,NULL)',[student,student2,otherStudent]);
 await db.exec(readFileSync('scripts/activation/unipathway-ielts-coach-budget-forward.sql','utf8'));
 const get=(u,r,tenant=t)=>val(u,'SELECT public.get_ielts_coach_workspace($1,$2) v',[tenant,r]);
 const permission=(u,r,person,rev,on)=>val(u,'SELECT public.approve_ielts_coach_learner($1,$2,$3,$4,$5) v',[t,r,person,rev,on]);
 const svc=async(sql,args=[]) => (await actor(null,sql,args,'service_role')).rows[0].v;
 const reserve=(u,req,tenant=t)=>svc('SELECT public.reserve_ielts_coach_request($1,$2,$3) v',[tenant,u,req]);
 const finish=(u,req,status)=>svc('SELECT public.finish_ielts_coach_request($1,$2,$3,$4) v',[t,u,req,status]);
 assert.equal((await get(student,'student')).enabled,false);assert.equal(await reserve(student,id(50)),'denied');
 await db.query('INSERT INTO unipathway_ielts_coach.gates VALUES($1,true,2,3),($2,true,2,3)',[t,other]);
 await db.query('UPDATE unipathway_ielts_coach.platform_gate SET enabled=true,monthly_requests=3');
 assert.equal((await get(student,'student')).eligible,false);
 await assert.rejects(()=>get(otherStudent,'student'));await assert.rejects(()=>permission(student,'student',student,0,true));await assert.rejects(()=>permission(manager,'centre_director',otherStudent,0,true));
 await permission(manager,'centre_director',student,0,true);await permission(manager,'centre_director',student2,0,true);
 assert.equal((await get(student,'student')).eligible,true);assert.deepEqual((await get(student,'student')).participants,[]);assert.equal((await get(manager,'centre_director')).participants.length,2);
 await assert.rejects(()=>val(student,'SELECT public.reserve_ielts_coach_request($1,$2,$3) v',[t,student,id(50)]));await assert.rejects(()=>actor(student,'SELECT * FROM unipathway_ielts_coach.requests'));
 assert.equal(await reserve(student,id(50)),'reserved');assert.equal(await reserve(student,id(50)),'already_used');assert.equal(await reserve(student2,id(50)),'denied');
 assert.equal(await finish(student,id(50),'failed'),true);assert.equal(await finish(student,id(50),'complete'),false);
 assert.equal(await reserve(student,id(51)),'reserved');assert.equal(await reserve(student,id(52)),'limit');assert.equal(await reserve(student2,id(53)),'reserved');assert.equal(await reserve(student2,id(54)),'limit');
 await permission(manager,'centre_director',student,1,false);assert.equal(await reserve(student,id(55)),'denied');
 await db.query('UPDATE unipathway_ielts_coach.platform_gate SET enabled=false');assert.equal(await reserve(student2,id(56)),'denied');
 console.log('IELTS coaching membership, independent approval, one-use request and budget gates passed.');
}finally{await db.close();}
