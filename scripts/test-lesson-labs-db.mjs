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
await db.exec(`CREATE SCHEMA storage;CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean);CREATE TABLE storage.objects(id uuid,bucket_id text,name text);ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;GRANT SELECT ON storage.objects TO authenticated;
CREATE FUNCTION public.get_user_tenant_id(u uuid) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$SELECT tenant_id FROM public.profiles WHERE user_id=u$$;
CREATE FUNCTION public.same_tenant(t uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$SELECT t=public.get_user_tenant_id(auth.uid())$$;
INSERT INTO user_roles VALUES('${id(2)}','${id(10)}','student'),('${id(4)}','${id(10)}','student');
INSERT INTO profiles(user_id,tenant_id,full_name) VALUES('${id(5)}','${id(10)}','Other lecturer');
INSERT INTO user_roles VALUES('${id(5)}','${id(10)}','lecturer');`);
await db.exec(readFileSync('supabase/migrations/20261130210000_invited_lesson_labs.sql','utf8'));
await actor(1,save());
const create=kind=>`SELECT open_uni_lesson_lab('${id(40)}','${kind}','Practice lesson') x`;
await denied(1,create('tech')); // future lesson
await db.exec(`UPDATE live_class_sessions SET starts_at=now()-interval '5 minutes',ends_at=now()+interval '1 hour' WHERE id='${id(40)}'`);
await denied(2,create('tech'));await denied(3,create('tech'));await denied(5,create('tech'));
const tech=(await actor(1,create('tech'))).rows[0].x;
assert.equal((await actor(1,create('tech'))).rows[0].x,tech);checks++;
const lang=(await actor(1,create('language'))).rows[0].x;assert.notEqual(lang,tech);checks++;
assert.equal((await actor(1,`SELECT get_uni_lab_lesson('${tech}') x`)).rows[0].x,id(40));checks++;
await denied(5,`SELECT get_uni_lab_lesson('${tech}')`);
const get=`SELECT get_uni_lesson_labs('${id(40)}') x`;
const student=(await actor(2,get)).rows[0].x;assert.equal(student.rows.length,2);assert.equal(student.can_manage,false);checks+=2;
await denied(4,get);await denied(5,get);await denied(3,get);
const code=student.rows.find(x=>x.kind==='tech').code;
const join=`SELECT join_interactive_lab('${code}','remote') x`;
await denied(4,join);await denied(3,join);await denied(5,join);
assert.equal((await actor(2,join)).rows[0].x,tech);checks++;
assert.equal((await actor(5,`SELECT id FROM interactive_lab_sessions WHERE id='${tech}'`)).rows.length,0);checks++;
assert.equal((await actor(1,`SELECT id FROM interactive_lab_participants WHERE session_id='${tech}'`)).rows.length,1);checks++;
assert.equal((await actor(5,`SELECT id FROM interactive_lab_participants WHERE session_id='${tech}'`)).rows.length,0);checks++;
await actor(2,`INSERT INTO interactive_lab_attempts(tenant_id,user_id,session_id,lab_kind,activity_id) VALUES('${id(10)}','${id(2)}','${tech}','tech','python')`);
assert.equal((await actor(5,'SELECT id FROM interactive_lab_attempts')).rows.length,0);checks++;
await actor(1,`UPDATE interactive_lab_sessions SET status='ended' WHERE id='${tech}'`);
await denied(2,join);
await denied(2,`INSERT INTO interactive_lab_attempts(tenant_id,user_id,session_id,lab_kind,activity_id) VALUES('${id(10)}','${id(2)}','${tech}','tech','python')`);
await db.exec(`UPDATE student_enrolments SET status='withdrawn' WHERE student_id='${id(2)}'`);
await denied(2,get);await denied(2,join);
assert.equal((await actor(2,`SELECT id FROM interactive_lab_sessions WHERE id='${tech}'`)).rows.length,0);checks++;
await denied(2,`INSERT INTO interactive_lab_attempts(tenant_id,user_id,session_id,lab_kind,activity_id) VALUES('${id(10)}','${id(2)}','${tech}','tech','python')`);
await denied(1,'SELECT * FROM uni_lesson_labs');
const independent=(await actor(1,"SELECT (open_interactive_lab('tech','Independent practice')).id x")).rows[0].x;
assert.ok(independent);checks++;
console.log(checks+' lesson lab isolation, invitation, time and idempotency checks passed');
}finally{await db.close()}
