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
const hosted=process.argv.includes('--hosted-register');
if(hosted) await db.exec(`CREATE SCHEMA unipathway_identity;
CREATE FUNCTION unipathway_identity.session_approved() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT current_setting('test.approved',true)::boolean $$;`);
await db.exec(readFileSync(hosted?'scripts/activation/dashboard-register.sql':'scripts/activation/unipathway-classroom-register-forward.sql','utf8'));
async function actor(n,sql){await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id(n)]);await db.exec('SET ROLE authenticated');try{return await db.query(sql)}finally{await db.exec('RESET ROLE')}}
async function denied(n,sql){await assert.rejects(()=>actor(n,sql));checks++;}
const save=(n=40,revision=0,cancel=false)=>`SELECT save_uni_calendar_class('${id(n)}','${id(20)}','${id(1)}','Writing class',now()+interval '2 days',now()+interval '2 days 1 hour',ARRAY['${id(2)}']::uuid[],${revision},${cancel})`;
await denied(2,save());await denied(3,save());await actor(1,save());checks++;
assert.equal((await actor(2,'SELECT * FROM live_class_sessions')).rows.length,1);checks++;
assert.equal((await actor(4,'SELECT * FROM live_class_sessions')).rows.length,0);checks++;
assert.equal((await actor(3,'SELECT * FROM live_class_sessions')).rows.length,0);checks++;
await denied(1,save(41));await denied(1,save(40,0));
await denied(1,'UPDATE live_class_sessions SET join_url=\'https://attacker.invalid\'');
await denied(1,'SELECT lease FROM uni_calendar_jobs');await denied(1,`SELECT claim_uni_calendar_job('${id(10)}')`);
let claimed=(await db.query(`SELECT claim_uni_calendar_job('${id(10)}') x`)).rows[0].x;
assert.equal(claimed.attendees.length,1);checks++;
assert.equal((await db.query(`SELECT claim_uni_calendar_job('${id(10)}') x`)).rows[0].x,null);checks++;
await denied(1,save(40,1,true));
await assert.rejects(db.query(`SELECT finish_uni_calendar_job('${id(40)}','${id(90)}','event','https://teams.microsoft.com/l/meetup-join/test')`));checks++;
await db.query(`SELECT finish_uni_calendar_job('${id(40)}','${claimed.job.lease}','event','https://teams.microsoft.com/l/meetup-join/test')`);
assert.equal((await actor(2,'SELECT join_url FROM live_class_sessions')).rows[0].join_url,'https://teams.microsoft.com/l/meetup-join/test');checks++;
await actor(1,save(40,1));claimed=(await db.query(`SELECT claim_uni_calendar_job('${id(10)}') x`)).rows[0].x;
await db.query(`SELECT finish_uni_calendar_job('${id(40)}','${claimed.job.lease}',NULL,NULL,'provider_receipt_unknown')`);
await denied(1,save(40,2));await actor(1,`SELECT review_uni_calendar_delivery('${id(40)}')`);
claimed=(await db.query(`SELECT claim_uni_calendar_job('${id(10)}') x`)).rows[0].x;assert.equal(claimed.job.verify_only,true);checks++;
await db.query(`SELECT finish_uni_calendar_job('${id(40)}','${claimed.job.lease}','event','https://teams.microsoft.com/l/meetup-join/test')`);
await db.exec(`UPDATE student_enrolments SET status='withdrawn' WHERE student_id='${id(2)}'`);
assert.equal((await actor(2,'SELECT * FROM live_class_sessions')).rows.length,0);checks++;
await db.exec(`UPDATE microsoft_education_accounts SET disabled_at=now() WHERE user_id='${id(1)}'`);
await actor(1,save(40,2,true));claimed=(await db.query(`SELECT claim_uni_calendar_job('${id(10)}') x`)).rows[0].x;assert.equal(claimed.session.status,'cancelled');checks++;
assert.equal(claimed.attendees.length,0);checks++;assert.equal(claimed.job.verify_only,false);checks++;
await db.query(`SELECT finish_uni_calendar_job('${id(40)}','${claimed.job.lease}','event',NULL)`);
await db.exec(`UPDATE microsoft_education_accounts SET disabled_at=NULL WHERE user_id='${id(1)}'`);
await db.exec(`UPDATE student_enrolments SET status='active' WHERE student_id='${id(2)}'`);
await actor(1,save(42));claimed=(await db.query(`SELECT claim_uni_calendar_job('${id(10)}') x`)).rows[0].x;
await actor(1,`SELECT cancel_uni_calendar_class('${id(42)}')`);
assert.equal((await actor(2,'SELECT * FROM live_class_sessions')).rows.length,0);checks++;
await db.query(`SELECT finish_uni_calendar_job('${id(42)}','${claimed.job.lease}','event2','https://teams.microsoft.com/l/meetup-join/test')`);
const cancelled=(await db.query(`SELECT s.join_url,j.status FROM live_class_sessions s JOIN uni_calendar_jobs j ON j.session_id=s.id WHERE s.id='${id(42)}'`)).rows[0];
assert.equal(cancelled.join_url,null);checks++;assert.equal(cancelled.status,'queued');checks++;
assert.equal((await db.query(`SELECT claim_uni_calendar_job('${id(10)}') x`)).rows[0].x.session.status,'cancelled');checks++;
// New modes use the same module ACLs, revision locks and invitation boundaries.
const delivery=(n,mode,remote,room,revision=0)=>`SELECT save_uni_delivery_class('${id(n)}','${id(20)}','${id(1)}','Classroom lesson',now()+interval '4 days',now()+interval '4 days 1 hour',ARRAY['${id(2)}','${id(4)}']::uuid[],${remote},'${mode}',${room},${revision})`;
const remote=`ARRAY['${id(2)}']::uuid[]`, empty='ARRAY[]::uuid[]';
await denied(2,delivery(60,'hybrid',remote,"'Room A'"));
await denied(1,delivery(60,'in_class',remote,"'Room A'"));
await actor(1,delivery(60,'hybrid',remote,"'Room A'"));
let hybrid=(await db.query(`SELECT claim_uni_calendar_job('${id(10)}') x`)).rows[0].x;
assert.equal(hybrid.session.id,id(60));assert.equal(hybrid.attendees.length,1);assert.equal(hybrid.attendees[0].user_id,id(2));checks+=3;
await db.query(`SELECT finish_uni_calendar_job('${id(60)}','${hybrid.job.lease}','event3','https://teams.microsoft.com/l/meetup-join/test')`);
assert.equal((await actor(4,`SELECT attendance_mode FROM live_class_invitations WHERE session_id='${id(60)}'`)).rows[0].attendance_mode,'in_class');checks++;
await actor(1,`SELECT cancel_uni_calendar_class('${id(60)}')`);
hybrid=(await db.query(`SELECT claim_uni_calendar_job('${id(10)}') x`)).rows[0].x;
await db.query(`SELECT finish_uni_calendar_job('${id(60)}','${hybrid.job.lease}','event3',NULL)`);
await db.exec(`UPDATE microsoft_education_accounts SET disabled_at=now() WHERE user_id='${id(1)}'`);
await actor(1,delivery(61,'in_class',empty,"'Room A'"));
const physical=(await actor(4,`SELECT provider,delivery_mode,join_url,teams_sync_status FROM live_class_sessions WHERE id='${id(61)}'`)).rows[0];
assert.deepEqual(physical,{provider:'local_classroom',delivery_mode:'in_class',join_url:null,teams_sync_status:'not_required'});checks++;
assert.equal((await db.query(`SELECT claim_uni_calendar_job('${id(10)}') x`)).rows[0].x,null);checks++;
await denied(1,save(61,1));
await actor(1,delivery(61,'in_class',empty,"'Room A'",1));
await actor(1,`SELECT cancel_uni_calendar_class('${id(61)}')`);
assert.equal((await actor(4,`SELECT id FROM live_class_sessions WHERE id='${id(61)}'`)).rows.length,0);checks++;
assert.equal((await db.query(`SELECT claim_uni_calendar_job('${id(10)}') x`)).rows[0].x,null);checks++;
// The production predecessor can plan hybrid rooms with no Microsoft organiser.
const heldId=id(63);
await actor(1,`SELECT save_uni_delivery_class('${heldId}','${id(20)}',NULL,'Deferred hybrid lesson',now()+interval '6 days',now()+interval '6 days 1 hour',ARRAY['${id(2)}','${id(4)}']::uuid[],ARRAY['${id(2)}']::uuid[],'hybrid','Room B',0)`);
const held=(await db.query(`SELECT s.teams_sync_status,s.organiser_user_id,s.join_url,j.status FROM live_class_sessions s JOIN uni_calendar_jobs j ON j.session_id=s.id WHERE s.id='${heldId}'`)).rows[0];
assert.deepEqual(held,{teams_sync_status:'setup_required',organiser_user_id:id(1),join_url:null,status:'completed'});checks++;
assert.equal((await db.query(`SELECT claim_uni_calendar_job('${id(10)}') x`)).rows[0].x,null);checks++;
await denied(1,`SELECT save_uni_delivery_class('${heldId}','${id(20)}','${id(1)}','Deferred hybrid lesson',now()+interval '6 days',now()+interval '6 days 1 hour',ARRAY['${id(2)}']::uuid[],ARRAY['${id(2)}']::uuid[],'hybrid','Room B',1)`);
await db.exec(`UPDATE microsoft_education_accounts SET disabled_at=NULL WHERE user_id='${id(1)}'`);
await actor(1,`SELECT save_uni_delivery_class('${heldId}','${id(20)}','${id(1)}','Deferred hybrid lesson',now()+interval '6 days',now()+interval '6 days 1 hour',ARRAY['${id(2)}','${id(4)}']::uuid[],ARRAY['${id(2)}']::uuid[],'hybrid','Room B',1)`);
const released=(await db.query(`SELECT claim_uni_calendar_job('${id(10)}') x`)).rows[0].x;
assert.equal(released.session.id,heldId);assert.equal(released.attendees.length,1);checks+=2;
await db.query(`SELECT finish_uni_calendar_job('${heldId}','${released.job.lease}','event4','https://teams.microsoft.com/l/meetup-join/test')`);
await denied(1,`SELECT save_uni_delivery_class('${heldId}','${id(20)}',NULL,'Do not defer a linked meeting',now()+interval '6 days',now()+interval '6 days 1 hour',ARRAY['${id(2)}']::uuid[],ARRAY['${id(2)}']::uuid[],'hybrid','Room B',2)`);
await db.exec(`UPDATE microsoft_education_accounts SET disabled_at=now() WHERE user_id='${id(1)}'`);
const cancelledHold=id(64);
await actor(1,`SELECT save_uni_delivery_class('${cancelledHold}','${id(20)}',NULL,'Local hybrid plan',now()+interval '8 days',now()+interval '8 days 1 hour',ARRAY['${id(2)}']::uuid[],ARRAY['${id(2)}']::uuid[],'hybrid','Room B',0)`);
await actor(1,`SELECT cancel_uni_calendar_class('${cancelledHold}')`);
assert.equal((await db.query(`SELECT claim_uni_calendar_job('${id(10)}') x`)).rows[0].x,null);checks++;

// Register marks are per session, manually evidenced, revision checked and scoped.
await actor(1,delivery(62,'in_class',empty,"'Room A'"));
const mark=(student,n=0,source='room_observation',status='present')=>`SELECT mark_uni_session_attendance('${id(62)}','${id(student)}','${status}','${source}','Observed in class',${n}) x`;
await denied(1,mark(2)); // future lesson
await db.exec(`UPDATE live_class_sessions SET starts_at=now()-interval '1 hour',ends_at=now()+interval '1 hour' WHERE id='${id(62)}'`);
if(hosted){
 for(const state of [null,'false']){
  if(state)await db.exec("SET test.approved='false'");
  await denied(1,mark(2));
  await denied(2,`SELECT get_uni_session_register('${id(62)}')`);
 }
 await db.exec("SET test.approved='true'");
}
await denied(2,mark(2));await denied(3,mark(2));await denied(1,mark(3));await denied(1,mark(2,0,'reviewed_teams_report'));
assert.equal((await actor(1,mark(2))).rows[0].x,1);checks++;
await denied(1,mark(2));
assert.equal((await actor(1,mark(2,1,'staff_review','late'))).rows[0].x,2);checks++;
const reg=n=>actor(n,`SELECT get_uni_session_register('${id(62)}') x`);
const studentReg=(await reg(2)).rows[0].x;assert.equal(studentReg.rows.length,1);assert.equal(studentReg.rows[0].mark,'late');assert.equal(studentReg.rows[0].note,null);checks+=3;
assert.equal((await reg(4)).rows[0].x.rows[0].mark,'unmarked');checks++;
assert.equal((await reg(1)).rows[0].x.rows.length,2);checks++;
await denied(3,`SELECT get_uni_session_register('${id(62)}')`);
await denied(1,'SELECT * FROM uni_session_register_audit');await denied(1,'UPDATE uni_session_register SET mark=\'present\'');
assert.equal((await db.query('SELECT count(*)::int n FROM uni_session_register_audit')).rows[0].n,2);checks++;
await db.exec(`UPDATE student_enrolments SET status='withdrawn' WHERE student_id='${id(2)}'`);
await denied(1,mark(2,2));await denied(2,`SELECT get_uni_session_register('${id(62)}')`);
await actor(1,`SELECT cancel_uni_calendar_class('${id(62)}')`);
await denied(1,mark(4));
await denied(1,'DELETE FROM uni_calendar_audit');
await db.exec('SET ROLE anon');await assert.rejects(db.query('SELECT * FROM live_class_sessions'));checks++;await db.exec('RESET ROLE');
console.log(`${checks} calendar permission, clash, revision, lease, withdrawal and uncertain-delivery checks passed`);
}finally{await db.close()}
