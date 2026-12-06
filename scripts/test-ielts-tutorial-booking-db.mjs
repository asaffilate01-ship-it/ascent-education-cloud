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
 const pub=await command(tutor,'lecturer',id(25),'publish',slot,0,[tutor,start,'in_class','speaking','Room A']);
 assert.equal(pub.status,'open');assert.deepEqual(await command(tutor,'lecturer',id(25),'publish',slot,0,[tutor,start,'in_class','speaking','Room A']),pub);
 await assert.rejects(()=>command(tutor,'lecturer',id(26),'publish',clash,0,[tutor,start,'online','writing',null]),/clash/);
 assert.equal((await read(student,'student')).slots[0].student_id,null);
 assert.equal((await read(otherStudent,'student',other)).slots.length,0);
 const booking=await command(student,'student',id(27),'book',slot,1);
 assert.equal(booking.status,'booked');assert.equal(booking.revision,2);
 assert.deepEqual(await command(student,'student',id(27),'book',slot,1),booking);
 await assert.rejects(()=>command(student2,'student',id(28),'book',slot,1));
 assert.equal((await read(student2,'student')).slots.length,0);
 assert.equal((await read(student,'student')).slots[0].student_name,null);
 assert.equal((await read(tutor,'lecturer')).slots[0].student_id,student);
 await assert.rejects(()=>approve(manager,'centre_director',id(29),tutor,'lecturer',false));
 await assert.rejects(()=>command(tutor,'lecturer',id(30),'complete',slot,2),/after its end/);
 await assert.rejects(()=>command(student2,'student',id(31),'cancel',slot,2));
 const cancel=await command(student,'student',id(32),'cancel',slot,2);assert.equal(cancel.status,'cancelled');
 assert.deepEqual(await command(student,'student',id(32),'cancel',slot,2),cancel);
 await assert.rejects(()=>command(student2,'student',id(33),'book',slot,3));
 // Current existing class conflicts are checked under the same centre scheduling lock.
 await db.query('INSERT INTO public.modules VALUES($1,$2,$3)',[module,t,tutor]);
 await db.query("INSERT INTO public.live_class_sessions VALUES($1,$2,$3,$4,'scheduled',$5,$5::timestamptz+interval '1 hour','in_class','Room A')",[id(40),t,module,tutor,next]);
 await assert.rejects(()=>command(tutor,'lecturer',id(34),'publish',clash,0,[tutor,next,'in_class','reading','Room A']),/clash/);
 await db.query("UPDATE public.live_class_sessions SET status='cancelled' WHERE id=$1",[id(40)]);
 await command(tutor,'lecturer',id(35),'publish',clash,0,[tutor,next,'online','writing',null]);
 await db.query("INSERT INTO public.live_class_sessions VALUES($1,$2,NULL,$3,'scheduled',$4,$4::timestamptz+interval '1 hour','online',NULL)",[id(41),t,manager,next]);
 await db.query("INSERT INTO public.live_class_invitations VALUES($1,$2,$3,'invited',NULL)",[t,id(41),student]);
 await assert.rejects(()=>command(student,'student',id(36),'book',clash,1),/clash/);
 await command(student2,'student',id(37),'book',clash,1);
 await db.query("UPDATE unipathway_ielts_tutorial.slots SET starts_at=now()-interval '1 hour',ends_at=now()-interval '35 minutes' WHERE id=$1",[clash]);
 await assert.rejects(()=>command(student2,'student',id(38),'complete',clash,2));
 assert.equal((await command(tutor,'lecturer',id(39),'complete',clash,2)).status,'completed');
 await assert.rejects(()=>actor(tutor,'DELETE FROM unipathway_ielts_tutorial.audit'));
 await db.query('UPDATE unipathway_ielts_tutorial.gates SET enabled=false WHERE tenant_id=$1',[t]);
 assert.equal((await read(student,'student')).slots.length,0);
 await assert.rejects(()=>command(student,'student',id(32),'cancel',slot,2));
 console.log('IELTS tutorials: gate, centre role, roster approval, idempotency, 25-minute clashes, booking/cancellation and private audit acceptance passed.');
}finally{await db.close();}
