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

 await db.exec("CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz,deleted_at timestamptz,is_anonymous boolean,banned_until timestamptz)");
 await db.query("INSERT INTO auth.users VALUES($1,'learner@example.invalid',now(),NULL,false,NULL),($2,'tutor@example.invalid',now(),NULL,false,NULL),($3,'other@example.invalid',NULL,NULL,false,NULL)",[student,tutor,student2]);
 await db.exec(readFileSync('scripts/activation/unipathway-ielts-tutorial-waitlist-forward.sql','utf8'));
 await db.exec(readFileSync('scripts/activation/unipathway-ielts-tutorial-notices-forward.sql','utf8'));
 const notices=(u,r,tenant=t)=>val(u,'SELECT public.get_ielts_tutorial_notices($1,$2) v',[tenant,r]);
 const pref=(u,r,rev,on)=>val(u,'SELECT public.set_ielts_notice_preference($1,$2,$3,$4) v',[t,r,rev,on]);
 const svc=async(sql,args=[]) => (await actor(null,sql,args,'service_role')).rows[0].v;
 const scan=()=>svc('SELECT public.scan_ielts_tutorial_notices($1) v',[t]);
 const claim=()=>svc('SELECT public.claim_ielts_tutorial_notice($1) v',[t]);
 const auth=job=>svc('SELECT public.authorize_ielts_tutorial_notice($1,$2,$3) v',[t,job.id,job.lease]);
 const finish=(job,state,provider)=>svc('SELECT public.finish_ielts_tutorial_notice($1,$2,$3,$4,$5) v',[t,job.id,job.lease,state,provider]);
 assert.equal((await notices(student,'student')).enabled,false);
 await assert.rejects(()=>pref(student,'student',0,true));
 await db.query('INSERT INTO unipathway_ielts_notice.gates VALUES($1,true,true)',[t]);
 assert.equal((await notices(student,'student')).verified_email,true);
 await assert.rejects(()=>pref(student2,'student',0,true));
 await assert.rejects(()=>pref(student,'lecturer',0,true));
 assert.equal((await pref(student,'student',0,true)).revision,1);
 await assert.rejects(()=>pref(student,'student',0,false));
 await assert.rejects(()=>notices(otherStudent,'student'));
 await assert.rejects(()=>actor(student,'SELECT * FROM unipathway_ielts_notice.events'));
 await assert.rejects(()=>val(student,'SELECT public.claim_ielts_tutorial_notice($1) v',[t]));
 await command(tutor,'lecturer',id(30),'publish',slot,0,[tutor,start,'in_class','speaking','Room A']);
 await command(student,'student',id(31),'book',slot,1);
 const studentNotice=(await notices(student,'student')).events[0];
 assert.equal(studentNotice.kind,'booked');assert.equal(studentNotice.email_state,'queued');
 assert.equal((await notices(tutor,'lecturer')).events[0].email_state,'not_requested');
 assert.equal((await notices(student2,'student')).events.length,0);
 await assert.rejects(()=>val(student2,'SELECT public.read_ielts_tutorial_notice($1,$2,$3) v',[t,'student',studentNotice.id]));
 assert.equal(await val(student,'SELECT public.read_ielts_tutorial_notice($1,$2,$3) v',[t,'student',studentNotice.id]),studentNotice.id);
 const job=await claim();assert.equal(job.recipient,'learner@example.invalid');assert.deepEqual(await auth(job),job);
 // Withdraw consent after the claim, before sending. No email dispatch.
 await pref(student,'student',1,false);assert.equal(await auth(job),null);assert.equal(await finish(job,'accepted','fake'),false);
 assert.equal((await notices(student,'student')).events[0].email_state,'suppressed');
 await pref(student,'student',2,true);
 await command(student,'student',id(32),'cancel',slot,2);
 const cancelled=await claim();assert.equal(cancelled.kind,'cancelled');
 assert.equal(await finish(cancelled,'accepted','provider_receipt_1'),true);
 assert.equal(await finish(cancelled,'accepted','provider_receipt_1'),false);
 // Availability notice and reminder are generated once, using actual matching records.
 await val(student,'SELECT public.manage_ielts_tutorial_waitlist($1,$2,$3,$4,$5,$6,$7) v',[t,id(33),'join',id(34),0,'writing','online']);
 const soon=(await db.query("SELECT (now()+interval '5 hours')::text s")).rows[0].s;
 await command(tutor,'lecturer',id(35),'publish',clash,0,[tutor,soon,'online','writing',null]);
 assert.equal(await scan(),1);assert.equal(await scan(),0);
 const availability=await claim();assert.equal(availability.kind,'availability');
 await command(student,'student',id(36),'book',clash,1);
 assert.equal(await auth(availability),null,'no stale availability mail after booking');
 assert.equal(await scan(),2);assert.equal(await scan(),0);
 const booking=await claim();assert.equal(booking.kind,'booked');
 // Address changed after consent: suppress rather than deliver to a different mailbox.
 await db.query("UPDATE auth.users SET email='changed@example.invalid' WHERE id=$1",[student]);
 assert.equal(await auth(booking),null);
 assert.equal((await notices(student,'student')).email_opt_in,false);
 assert.equal(await claim(),null);
 await pref(student,'student',3,true);
 await command(student,'student',id(37),'cancel',clash,2);
 const stale=await claim();await db.query("UPDATE unipathway_ielts_notice.events SET leased_at=now()-interval '11 minutes' WHERE id=$1",[stale.id]);
 assert.equal(await claim(),null);
 assert.equal((await notices(student,'student')).events.find(e=>e.id===stale.id).email_state,'needs_review');
 console.log('Tutorial notice privacy, opt-in, exact recipient binding, deduplication, reminders, stale suppression and uncertain-send checks passed.');
}finally{await db.close();}
