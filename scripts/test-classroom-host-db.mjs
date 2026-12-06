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
await db.exec(readFileSync('drizzle/migrations/0031_class_delivery_mode_columns.sql','utf8'));
await db.exec(readFileSync('scripts/activation/unipathway-classroom-delivery-forward.sql','utf8'));
await db.exec(readFileSync('scripts/activation/unipathway-classroom-register-forward.sql','utf8'));
async function actor(n,sql){await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id(n)]);await db.exec('SET ROLE authenticated');try{return await db.query(sql)}finally{await db.exec('RESET ROLE')}}
async function denied(n,sql){await assert.rejects(()=>actor(n,sql));checks++;}
const save=(n=40,revision=0,cancel=false)=>`SELECT save_uni_calendar_class('${id(n)}','${id(20)}','${id(1)}','Writing class',now()+interval '2 days',now()+interval '2 days 1 hour',ARRAY['${id(2)}']::uuid[],${revision},${cancel})`;
await db.exec(`CREATE FUNCTION public.get_user_tenant_id(u uuid) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$SELECT tenant_id FROM public.profiles WHERE user_id=u$$;
INSERT INTO profiles(user_id,tenant_id,full_name) VALUES('${id(5)}','${id(10)}','Room host'),('${id(6)}','${id(10)}','Other host'),('${id(7)}','${id(11)}','Other centre host');
INSERT INTO user_roles VALUES('${id(5)}','${id(10)}','secretary'),('${id(6)}','${id(10)}','office_admin'),('${id(7)}','${id(11)}','secretary'),('${id(2)}','${id(10)}','student');`);
await db.exec(readFileSync('scripts/activation/unipathway-classroom-host-forward.sql','utf8'));
await actor(1,save());
const assign=(host,rev=0)=>`SELECT assign_uni_room_host('${id(40)}',${host===null?'NULL':"'"+id(host)+"'"},${rev}) x`;
await denied(1,assign(5)); // online-only
await db.exec(`UPDATE live_class_sessions SET delivery_mode='hybrid',room_name='Room 1',starts_at=now()-interval '5 minutes',ends_at=now()+interval '1 hour' WHERE id='${id(40)}'`);
await denied(2,assign(5));await denied(3,assign(5));await denied(1,assign(2));await denied(1,assign(7));
assert.equal((await actor(1,assign(5))).rows[0].x,1);checks++;
await denied(1,assign(6)); // stale revision
const my='SELECT get_my_uni_room_hosts() x';
assert.equal((await actor(5,my)).rows[0].x.length,1);checks++;
assert.equal((await actor(6,my)).rows[0].x.length,0);checks++;
await denied(2,my);
assert.equal((await actor(5,'SELECT id FROM live_class_sessions')).rows.length,0);checks++;
await denied(5,`SELECT get_uni_room_host_plan('${id(40)}')`);
await denied(5,'SELECT * FROM uni_classroom_host_assignments');
const report=(rev,state='ready',checks='{"room":true,"display":true,"audio":true,"handoff":true}',note='')=>`SELECT save_my_uni_room_host('${id(40)}',${rev},'${state}','${checks}'::jsonb,'${note}') x`;
await denied(6,report(1));await denied(5,report(1,'ready','{"room":false,"display":true,"audio":true,"handoff":true}'));
await denied(5,report(1,'blocked'));
assert.equal((await actor(5,report(1))).rows[0].x,2);checks++;
await denied(5,report(1));
await db.exec(`UPDATE live_class_sessions SET room_name='Room 2' WHERE id='${id(40)}'`);
assert.equal((await actor(5,my)).rows[0].x[0].current,false);checks++;
await denied(5,report(2));
assert.equal((await actor(1,assign(6,2))).rows[0].x,3);checks++;
assert.equal((await actor(5,my)).rows[0].x.length,0);checks++;
assert.equal((await actor(6,my)).rows[0].x.length,1);checks++;
assert.equal((await actor(1,assign(null,3))).rows[0].x,4);checks++;
assert.equal((await actor(6,my)).rows[0].x.length,0);checks++;
await denied(6,report(4));await denied(1,'DELETE FROM uni_classroom_host_audit');
assert.equal((await db.query('SELECT count(*)::int n FROM uni_classroom_host_audit')).rows[0].n,4);checks++;
console.log(checks+' host assignment, operational scope, stale revision and readiness checks passed');
}finally{await db.close()}
