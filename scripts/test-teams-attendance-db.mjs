import {PGlite} from '@electric-sql/pglite';import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';
const db=new PGlite();let checks=0;const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
try{
await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;CREATE SCHEMA auth;CREATE SCHEMA unipathway_acl;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
CREATE TABLE profiles(user_id uuid PRIMARY KEY,tenant_id uuid,full_name text);
CREATE TABLE user_roles(user_id uuid,tenant_id uuid,role text);
CREATE TABLE modules(id uuid PRIMARY KEY,tenant_id uuid,programme_id uuid,lecturer_id uuid);
CREATE TABLE student_enrolments(student_id uuid,tenant_id uuid,programme_id uuid,status text);
CREATE TABLE microsoft_education_accounts(user_id uuid,tenant_id uuid,entra_object_id text,institutional_email text,disabled_at timestamptz,provisioning_status text,role_type text);
CREATE FUNCTION unipathway_acl.module_access(m uuid,t uuid,w boolean DEFAULT false) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
SELECT EXISTS(SELECT 1 FROM public.modules x JOIN public.profiles p ON p.user_id=auth.uid() AND p.tenant_id=x.tenant_id WHERE x.id=m AND x.tenant_id=t AND (x.lecturer_id=p.user_id OR (NOT w AND EXISTS(SELECT 1 FROM public.student_enrolments e WHERE e.student_id=p.user_id AND e.tenant_id=t AND e.programme_id=x.programme_id AND e.status='active'))))$$;
GRANT USAGE ON SCHEMA public,auth,unipathway_acl TO authenticated,service_role;
INSERT INTO profiles VALUES('${id(1)}','${id(10)}','Teacher'),('${id(2)}','${id(10)}','Student'),('${id(3)}','${id(11)}','Other teacher'),('${id(4)}','${id(10)}','Uninvited');
INSERT INTO user_roles VALUES('${id(1)}','${id(10)}','lecturer'),('${id(3)}','${id(11)}','lecturer');
INSERT INTO modules VALUES('${id(20)}','${id(10)}','${id(30)}','${id(1)}'),('${id(21)}','${id(11)}','${id(31)}','${id(3)}');
INSERT INTO student_enrolments VALUES('${id(2)}','${id(10)}','${id(30)}','active'),('${id(4)}','${id(10)}','${id(30)}','active');
INSERT INTO microsoft_education_accounts VALUES('${id(1)}','${id(10)}','${id(50)}','teacher@unipathway.pk',NULL,'active','lecturer'),('${id(2)}','${id(10)}','${id(51)}','student@unipathway.pk',NULL,'active','student');`);
await db.exec(readFileSync('supabase/migrations/20261026134517_teams_calendar_connection.sql','utf8'));
await db.exec(readFileSync('supabase/migrations/20261026140250_calendar_cancellation_without_active_mailbox.sql','utf8'));
await db.exec(readFileSync('drizzle/migrations/0031_class_delivery_mode_columns.sql','utf8'));
await db.exec(readFileSync('scripts/activation/unipathway-classroom-delivery-forward.sql','utf8'));
async function actor(n,sql){await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id(n)]);await db.exec('SET ROLE authenticated');try{return await db.query(sql)}finally{await db.exec('RESET ROLE')}}
async function denied(n,sql){await assert.rejects(()=>actor(n,sql));checks++;}
const save=(n=40,revision=0,cancel=false)=>`SELECT save_uni_calendar_class('${id(n)}','${id(20)}','${id(1)}','Writing class',now()+interval '2 days',now()+interval '2 days 1 hour',ARRAY['${id(2)}']::uuid[],${revision},${cancel})`;
await db.exec(readFileSync('scripts/activation/unipathway-classroom-teams-attendance-forward.sql','utf8'));
await actor(1,save());
await denied(1,`SELECT request_uni_teams_attendance('${id(40)}')`); // future lesson
await db.exec(`UPDATE live_class_sessions SET starts_at=now()-interval '2 hours',ends_at=now()-interval '1 hour',join_url='https://teams.microsoft.com/l/meetup-join/test' WHERE id='${id(40)}'`);
const request=`SELECT request_uni_teams_attendance('${id(40)}')`;
await denied(2,request);await denied(3,request);
await db.exec(`UPDATE microsoft_education_accounts SET disabled_at=now() WHERE user_id='${id(1)}'`);await denied(1,request);
await db.exec(`UPDATE microsoft_education_accounts SET disabled_at=NULL WHERE user_id='${id(1)}'`);await actor(1,request);
await denied(2,`SELECT get_uni_teams_attendance('${id(40)}')`);
await denied(1,`SELECT claim_uni_teams_attendance('${id(10)}')`);
const claim=(await db.query(`SELECT claim_uni_teams_attendance('${id(10)}') x`)).rows[0].x;
assert.equal(claim.roster.length,1);assert.equal(claim.organiser,id(50));checks+=2;
await assert.rejects(db.query(`SELECT finish_uni_teams_attendance('${id(40)}','${id(99)}','[]'::jsonb)`));checks++;
await db.query(`SELECT finish_uni_teams_attendance('${id(40)}','${claim.lease}','[{"student_id":"${id(2)}","seconds":1500},{"student_id":"${id(4)}","seconds":100}]'::jsonb)`);
const evidence=(await actor(1,`SELECT get_uni_teams_attendance('${id(40)}') x`)).rows[0].x;
assert.equal(evidence.status,'complete');assert.equal(evidence.rows.length,1);assert.equal(evidence.rows[0].seconds,1500);checks+=3;
await denied(1,'SELECT * FROM uni_teams_attendance_imports');await denied(3,`SELECT get_uni_teams_attendance('${id(40)}')`);
await db.exec(`UPDATE student_enrolments SET status='withdrawn' WHERE student_id='${id(2)}'`);
assert.equal((await actor(1,`SELECT get_uni_teams_attendance('${id(40)}') x`)).rows[0].x.rows.length,0);checks++;
console.log(checks+' Teams evidence permission, time, mapping and lease checks passed');
}finally{await db.close()}
