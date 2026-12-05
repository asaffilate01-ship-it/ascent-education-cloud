import {PGlite} from '@electric-sql/pglite';import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';
const db=new PGlite();let checks=0;const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
try{
await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;CREATE SCHEMA auth;CREATE SCHEMA unipathway_acl;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
CREATE TABLE profiles(user_id uuid PRIMARY KEY,tenant_id uuid,full_name text,email text);
CREATE TABLE user_roles(user_id uuid,tenant_id uuid,role text);
CREATE TABLE modules(id uuid PRIMARY KEY,tenant_id uuid,programme_id uuid,lecturer_id uuid);
CREATE TABLE student_enrolments(student_id uuid,tenant_id uuid,programme_id uuid,status text);
CREATE TABLE microsoft_education_accounts(user_id uuid,tenant_id uuid,entra_object_id text,institutional_email text,disabled_at timestamptz,provisioning_status text,role_type text);
CREATE FUNCTION unipathway_acl.module_access(m uuid,t uuid,w boolean DEFAULT false) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
SELECT EXISTS(SELECT 1 FROM public.modules x JOIN public.profiles p ON p.user_id=auth.uid() AND p.tenant_id=x.tenant_id WHERE x.id=m AND x.tenant_id=t AND (x.lecturer_id=p.user_id OR (NOT w AND EXISTS(SELECT 1 FROM public.student_enrolments e WHERE e.student_id=p.user_id AND e.tenant_id=t AND e.programme_id=x.programme_id AND e.status='active'))))$$;
GRANT USAGE ON SCHEMA public,auth,unipathway_acl TO authenticated,service_role;
INSERT INTO profiles(user_id,tenant_id,full_name) VALUES('${id(1)}','${id(10)}','Teacher'),('${id(2)}','${id(10)}','Student'),('${id(3)}','${id(11)}','Other teacher'),('${id(4)}','${id(10)}','Uninvited');
INSERT INTO user_roles VALUES('${id(1)}','${id(10)}','lecturer'),('${id(3)}','${id(11)}','lecturer');
INSERT INTO modules VALUES('${id(20)}','${id(10)}','${id(30)}','${id(1)}'),('${id(21)}','${id(11)}','${id(31)}','${id(3)}');
INSERT INTO student_enrolments VALUES('${id(2)}','${id(10)}','${id(30)}','active'),('${id(4)}','${id(10)}','${id(30)}','active');
INSERT INTO microsoft_education_accounts VALUES('${id(1)}','${id(10)}','${id(50)}','teacher@unipathway.pk',NULL,'active','lecturer'),('${id(2)}','${id(10)}','${id(51)}','student@unipathway.pk',NULL,'active','student');`);
await db.exec(readFileSync('supabase/migrations/20261026134517_teams_calendar_connection.sql','utf8'));
await db.exec(readFileSync('supabase/migrations/20261026140250_calendar_cancellation_without_active_mailbox.sql','utf8'));
await db.exec(readFileSync('supabase/migrations/20261130142000_class_delivery_modes.sql','utf8'));
await db.exec(readFileSync('supabase/migrations/20261130165000_uni_session_register.sql','utf8'));
async function actor(n,sql){await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id(n)]);await db.exec('SET ROLE authenticated');try{return await db.query(sql)}finally{await db.exec('RESET ROLE')}}
async function denied(n,sql){await assert.rejects(()=>actor(n,sql));checks++;}
const save=(n=40,revision=0,cancel=false)=>`SELECT save_uni_calendar_class('${id(n)}','${id(20)}','${id(1)}','Writing class',now()+interval '2 days',now()+interval '2 days 1 hour',ARRAY['${id(2)}']::uuid[],${revision},${cancel})`;
await db.exec(`CREATE FUNCTION public.get_user_tenant_id(u uuid) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$SELECT tenant_id FROM public.profiles WHERE user_id=u$$;
INSERT INTO profiles(user_id,tenant_id,full_name) VALUES('${id(5)}','${id(10)}','Room host'),('${id(6)}','${id(10)}','Other host'),('${id(7)}','${id(11)}','Other centre host');
INSERT INTO user_roles VALUES('${id(5)}','${id(10)}','secretary'),('${id(6)}','${id(10)}','office_admin'),('${id(7)}','${id(11)}','secretary'),('${id(2)}','${id(10)}','student');`);
await db.exec(readFileSync('supabase/migrations/20261130222000_classroom_host_handoff.sql','utf8'));
await db.exec(`INSERT INTO profiles(user_id,tenant_id,full_name) VALUES('${id(8)}','${id(10)}','Director'),('${id(9)}','${id(11)}','Other director');INSERT INTO user_roles VALUES('${id(8)}','${id(10)}','centre_director'),('${id(9)}','${id(11)}','centre_director');`);
await db.exec(readFileSync('supabase/migrations/20261201070000_classroom_device_register.sql','utf8'));
await actor(1,save());
await db.exec(`UPDATE live_class_sessions SET delivery_mode='hybrid',room_name='Room 1',starts_at=now()-interval '5 minutes',ends_at=now()+interval '1 hour' WHERE id='${id(40)}'`);
await actor(1,`SELECT assign_uni_room_host('${id(40)}','${id(5)}',0)`);
const create=(n,rev=0,room='Room 1',lifecycle='active')=>`SELECT save_uni_classroom_device('${id(n)}',${rev},'TAG-${n}','${room}','Display','display','${lifecycle}') x`;
await denied(1,create(70));await denied(5,create(70));await denied(2,create(70));
assert.equal((await actor(8,create(70))).rows[0].x,1);checks++;
assert.equal((await actor(8,create(71,0,'Room 2'))).rows[0].x,1);checks++;
await denied(9,create(70,1));await denied(8,create(70));
const list=(lesson=null)=>`SELECT list_uni_classroom_devices(${lesson?"'"+id(lesson)+"'":'NULL'}) x`;
assert.equal((await actor(8,list())).rows[0].x.length,2);checks++;
assert.equal((await actor(9,list())).rows[0].x.length,0);checks++;
await denied(5,list());await denied(6,list(40));await denied(7,list(40));await denied(2,list(40));
assert.equal((await actor(5,list(40))).rows[0].x.length,1);checks++;
const obs=(n,rev=1,condition='working',note='',lesson=40)=>`SELECT observe_uni_classroom_device('${id(n)}',${lesson?"'"+id(lesson)+"'":'NULL'},${rev},'${condition}','${note}') x`;
await denied(5,obs(71));await denied(6,obs(70));await denied(5,obs(70,1,'issue'));
assert.equal((await actor(5,obs(70,1,'issue','Screen flickers'))).rows[0].x,2);checks++;
await denied(5,obs(70));await denied(9,obs(70,2,'working','',null));
assert.equal((await actor(8,list())).rows[0].x.find(d=>d.id===id(70)).condition,'issue');checks++;
assert.equal((await actor(8,create(70,2,'Room 2'))).rows[0].x,3);checks++;
assert.equal((await actor(8,list())).rows[0].x.find(d=>d.id===id(70)).condition,'unchecked');checks++;
await denied(5,obs(70,3));await denied(5,'SELECT * FROM uni_classroom_devices');await denied(8,'DELETE FROM uni_classroom_device_audit');
await db.exec(`UPDATE live_class_sessions SET room_name='Room 3' WHERE id='${id(40)}'`);await denied(5,list(40));
assert.equal((await db.query('SELECT count(*)::int n FROM uni_classroom_device_audit')).rows[0].n,4);checks++;
console.log(checks+' equipment scope, observation and audit checks passed');
}finally{await db.close()}
