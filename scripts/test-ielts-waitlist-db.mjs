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

 await db.exec(readFileSync('scripts/activation/unipathway-ielts-tutorial-waitlist-forward.sql','utf8'));
 const w=id(60),w2=id(61);
 const waiting=(u,role,tenant=t)=>val(u,'SELECT public.get_ielts_tutorial_waitlist($1,$2) v',[tenant,role]);
 const request=(u,req,action,entry,rev,topic='speaking',mode='in_class',tenant=t)=>val(u,'SELECT public.manage_ielts_tutorial_waitlist($1,$2,$3,$4,$5,$6,$7) v',[tenant,req,action,entry,rev,topic,mode]);
 assert.deepEqual((await waiting(student,'student')).requests,[]);
 await assert.rejects(()=>request(otherStudent,id(62),'join',w,0));
 await assert.rejects(()=>request(tutor,id(62),'join',w,0));
 const joined=await request(student,id(63),'join',w,0);
 assert.equal(joined.status,'waiting');assert.equal(joined.revision,1);
 assert.deepEqual(await request(student,id(63),'join',w,0),joined);
 await assert.rejects(()=>request(student,id(63),'join',w,0,'reading'));
 await assert.rejects(()=>request(student,id(64),'join',id(65),0));
 await request(student2,id(66),'join',w2,0);
 assert.equal((await waiting(student,'student')).requests.length,1);
 assert.equal((await waiting(student,'student')).requests[0].student_name,null);
 assert.equal((await waiting(manager,'centre_director')).requests.length,2);
 await assert.rejects(()=>waiting(student,'centre_director'));
 await assert.rejects(()=>actor(student,'SELECT * FROM unipathway_ielts_tutorial.waitlist'));
 await assert.rejects(()=>actor(null,'SELECT public.get_ielts_tutorial_waitlist($1,$2)',[t,'student'],'anon'));
 assert.equal((await waiting(student,'student')).requests[0].matching_count,0);
 await command(tutor,'lecturer',id(67),'publish',slot,0,[tutor,start,'in_class','speaking','Room A']);
 assert.equal((await waiting(student,'student')).requests[0].matching_count,1);
 await command(student,'student',id(68),'book',slot,1);
 const fulfilled=(await waiting(student,'student')).requests[0];assert.equal(fulfilled.status,'fulfilled');assert.equal(fulfilled.fulfilled_slot,slot);assert.equal(fulfilled.revision,2);assert.equal(fulfilled.matching_count,0);
 assert.equal((await waiting(student2,'student')).requests[0].matching_count,0);
 assert.equal((await waiting(manager,'centre_director')).requests.length,1);
 await assert.rejects(()=>request(student,id(69),'join',w,2),/reservation/);
 await command(student,'student',id(70),'cancel',slot,2);
 assert.equal((await waiting(student,'student')).requests[0].status,'fulfilled');
 await request(student,id(71),'join',w,2);
 await assert.rejects(()=>request(student,id(72),'withdraw',w,2));
 const withdrawn=await request(student,id(73),'withdraw',w,3);assert.equal(withdrawn.status,'withdrawn');
 assert.deepEqual(await request(student,id(73),'withdraw',w,3),withdrawn);
 // Expired requests can be renewed with the same identity and next revision.
 await db.query("UPDATE unipathway_ielts_tutorial.waitlist SET requested_at=now()-interval '32 days',expires_at=now()-interval '2 days' WHERE id=$1",[w2]);
 assert.equal((await waiting(manager,'centre_director')).requests.length,0);
 assert.equal((await request(student2,id(74),'join',w2,1)).revision,2);
 // A multi-role coordinator must not see their own closed learner request in the staff queue.
 await db.query("INSERT INTO public.user_roles VALUES($1,$2,'student')",[manager,t]);
 await db.query('INSERT INTO public.ielts_study_plans VALUES($1,$2)',[t,manager]);
 await approve(manager,'centre_director',id(76),manager,'student');
 await request(manager,id(77),'join',id(78),0,'grammar','online');
 await request(manager,id(79),'withdraw',id(78),1,'grammar','online');
 assert.equal((await waiting(manager,'centre_director')).requests.length,1);
 assert.equal((await waiting(manager,'student')).requests[0].status,'withdrawn');
 await db.query("UPDATE unipathway_ielts_tutorial.gates SET enabled=false WHERE tenant_id=$1",[t]);
 assert.equal((await waiting(student,'student')).enabled,false);
 await assert.rejects(()=>request(student2,id(75),'withdraw',w2,2));
 console.log('IELTS waiting list: gate, privacy, exact retries, matching notices, fulfilment, expiry, withdrawal and no automatic rebooking passed.');
}finally{await db.close();}
