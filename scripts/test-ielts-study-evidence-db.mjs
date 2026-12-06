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
await db.exec(readFileSync('scripts/activation/unipathway-classroom-register-forward.sql','utf8'));
async function actor(n,sql){await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id(n)]);await db.exec('SET ROLE authenticated');try{return await db.query(sql)}finally{await db.exec('RESET ROLE')}}
async function denied(n,sql){await assert.rejects(()=>actor(n,sql));checks++;}

await db.exec("CREATE TABLE public.tenants(id uuid PRIMARY KEY,status text); CREATE TABLE public.ielts_study_plans(tenant_id uuid,student_id uuid); ALTER TABLE public.live_class_sessions ADD COLUMN actual_ended_at timestamptz, ADD COLUMN end_evidence_reference text;");
await db.query("INSERT INTO public.tenants VALUES($1,'active'),($2,'active')",[id(10),id(11)]);
await db.query("INSERT INTO public.profiles VALUES($1,$2,'Coordinator'),($3,$2,'Second coordinator')",[id(5),id(10),id(6)]);
await db.query("INSERT INTO public.user_roles VALUES($1,$2,'centre_director'),($3,$2,'programme_leader'),($4,$2,'student'),($5,$2,'student'),($6,$2,'centre_director')",[id(5),id(10),id(6),id(2),id(4),id(1)]);
await db.query("INSERT INTO public.ielts_study_plans VALUES($1,$2),($1,$3)",[id(10),id(2),id(4)]);
await db.exec(readFileSync('scripts/activation/unipathway-ielts-tutorial-booking-forward.sql','utf8'));
await db.exec(readFileSync('scripts/activation/unipathway-classroom-teams-attendance-forward.sql','utf8'));
await db.exec(readFileSync('scripts/activation/unipathway-ielts-study-evidence-forward.sql','utf8'));
const read=async(n,role,tenant=id(10))=>(await actor(n,"SELECT public.get_ielts_study_workspace('"+tenant+"','"+role+"') x")).rows[0].x;
const classify=(n,role,req,s,rev,allow)=>actor(n,"SELECT public.classify_ielts_study_lesson('"+id(10)+"','"+role+"','"+id(req)+"','"+id(s)+"',"+rev+","+allow+") x");
const act=(n,role,req,action,entry,k,source,student,rev,minutes=null,hash=null,note='Observed and reviewed evidence')=>actor(n,"SELECT public.manage_ielts_study_record('"+id(10)+"','"+role+"','"+id(req)+"','"+action+"','"+id(entry)+"','"+k+"','"+id(source)+"','"+id(student)+"',"+rev+","+(minutes===null?'NULL':minutes)+","+(hash===null?'NULL':"'"+hash+"'")+",'"+note+"') x");
assert.equal((await read(2,'student')).enabled,false);
await denied(2,"SELECT public.get_ielts_study_workspace('"+id(11)+"','student')");
await db.query('INSERT INTO unipathway_ielts_study.gates VALUES($1,true)',[id(10)]);
// Synthetic ended room class with 80-minute actual end, scheduled 90 minutes.
await db.query("INSERT INTO public.live_class_sessions(id,tenant_id,module_id,organiser_user_id,title,starts_at,ends_at,status,provider,delivery_mode,room_name,actual_ended_at,end_evidence_reference) VALUES($1,$2,$3,$4,'IELTS physical',now()-interval '2 hours',now()-interval '30 minutes','ended','local_classroom','in_class','Room A',now()-interval '40 minutes','Room closure log')",[id(70),id(10),id(20),id(1)]);
await db.query("INSERT INTO public.live_class_invitations(tenant_id,session_id,user_id,invited_by,status,attendance_mode) VALUES($1,$2,$3,$4,'invited','in_class'),($1,$2,$5,$4,'invited','in_class')",[id(10),id(70),id(2),id(1),id(4)]);
await db.query("INSERT INTO public.uni_session_register(session_id,tenant_id,student_id,mark,evidence_source,evidence_note,marked_by) VALUES($1,$2,$3,'present','room_observation','Observed in class',$4),($1,$2,$5,'absent','room_observation','Not observed',$4)",[id(70),id(10),id(2),id(1),id(4)]);
assert.equal((await read(1,'lecturer')).candidates.length,0);
await assert.rejects(()=>classify(2,'student',71,70,0,true));
await classify(5,'centre_director',71,70,0,true);
const candidate=(await read(1,'lecturer')).candidates[0];assert.equal(candidate.max_minutes,80);assert.equal(candidate.student_id,id(2));
await assert.rejects(()=>act(1,'lecturer',72,'submit',73,'class',70,2,0,81,candidate.source_hash));
await assert.rejects(()=>act(2,'student',72,'submit',73,'class',70,2,0,65,candidate.source_hash));
const submitted=(await act(1,'lecturer',72,'submit',73,'class',70,2,0,65,candidate.source_hash)).rows[0].x;
assert.equal(submitted.status,'pending');assert.deepEqual((await act(1,'lecturer',72,'submit',73,'class',70,2,0,65,candidate.source_hash)).rows[0].x,submitted);
assert.equal((await read(2,'student')).verified_minutes,0);
await assert.rejects(()=>act(1,'centre_director',74,'approve',73,'class',70,2,1));
await act(5,'centre_director',74,'approve',73,'class',70,2,1);
const approved=await read(2,'student');assert.equal(approved.verified_minutes,65);assert.equal(approved.records[0].evidence_note,null);assert.equal(approved.records[0].student_name,null);
assert.equal((await read(4,'student')).records.length,0);
await denied(2,'SELECT * FROM unipathway_ielts_study.records');
await db.query("UPDATE public.uni_session_register SET revision=revision+1,mark='absent' WHERE session_id=$1 AND student_id=$2",[id(70),id(2)]);
const stale=await read(2,'student');assert.equal(stale.verified_minutes,0);assert.equal(stale.records[0].source_current,false);
await act(5,'centre_director',75,'revoke',73,'class',70,2,2);
// Remote evidence cap: 17 minutes, not the 60-minute schedule.
await db.query("INSERT INTO public.live_class_sessions(id,tenant_id,module_id,organiser_user_id,title,starts_at,ends_at,status,provider,delivery_mode,actual_ended_at,end_evidence_reference) VALUES($1,$2,$3,$4,'IELTS online',now()-interval '4 hours',now()-interval '3 hours','ended','microsoft_teams','online',now()-interval '3 hours','Verified end')",[id(76),id(10),id(20),id(1)]);
await db.query("INSERT INTO public.live_class_invitations(tenant_id,session_id,user_id,invited_by,status,attendance_mode) VALUES($1,$2,$3,$4,'invited','remote')",[id(10),id(76),id(2),id(1)]);
await db.query("INSERT INTO public.uni_session_register(session_id,tenant_id,student_id,mark,evidence_source,evidence_note,marked_by) VALUES($1,$2,$3,'late','reviewed_teams_report','Reviewed evidence',$4)",[id(76),id(10),id(2),id(1)]);
await classify(5,'centre_director',77,76,0,true);
assert.equal((await read(1,'lecturer')).candidates.length,0);
await db.query("INSERT INTO public.uni_teams_attendance_imports(session_id,tenant_id,requested_by,status,evidence,imported_at) VALUES($1,$2,$3,'complete',$4::jsonb,now())",[id(76),id(10),id(1),JSON.stringify([{student_id:id(2),seconds:1040}])]);
// A malformed duplicate report identity is not usable evidence.
await db.query("UPDATE public.uni_teams_attendance_imports SET evidence=$2::jsonb WHERE session_id=$1",[id(76),JSON.stringify([{student_id:id(2),seconds:1040},{student_id:id(2),seconds:3000}])]);
assert.equal((await read(1,'lecturer')).candidates.length,0);
await db.query("UPDATE public.uni_teams_attendance_imports SET evidence=$2::jsonb WHERE session_id=$1",[id(76),JSON.stringify([{student_id:id(2),seconds:1040}])]);
const remote=(await read(1,'lecturer')).candidates[0];assert.equal(remote.max_minutes,17);
await assert.rejects(()=>act(1,'lecturer',78,'submit',79,'class',76,2,0,18,remote.source_hash));
await act(1,'lecturer',78,'submit',79,'class',76,2,0,17,remote.source_hash);await act(6,'programme_leader',80,'approve',79,'class',76,2,1);
assert.equal((await read(2,'student')).verified_minutes,17);
// Tutor attestation of actual minutes is required even when the tutorial was marked completed.
await db.query("INSERT INTO unipathway_ielts_tutorial.slots(id,tenant_id,tutor_id,student_id,starts_at,ends_at,mode,topic,room,status,created_by) VALUES($1,$2,$3,$4,now()-interval '6 hours',now()-interval '335 minutes','in_class','speaking','Room B','completed',$3)",[id(81),id(10),id(1),id(2)]);
const tutorial=(await read(1,'lecturer')).candidates.find(x=>x.source_kind==='tutorial');assert.equal(tutorial.max_minutes,25);
await act(1,'lecturer',82,'submit',83,'tutorial',81,2,0,20,tutorial.source_hash);await act(5,'centre_director',84,'approve',83,'tutorial',81,2,1);
assert.equal((await read(2,'student')).verified_minutes,37);
await classify(5,'centre_director',85,76,1,false);
assert.equal((await read(2,'student')).verified_minutes,20);
await denied(1,'DELETE FROM unipathway_ielts_study.audit');
console.log('IELTS study evidence: independent approvals, real attendance caps, stale source invalidation, class classification, tutorial and private records passed.');
}finally{await db.close()}
