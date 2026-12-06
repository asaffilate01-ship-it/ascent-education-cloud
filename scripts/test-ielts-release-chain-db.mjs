import {PGlite} from '@electric-sql/pglite';import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';
import {buildReleasePreflight,describeRelease} from './build-ielts-release-preflight.mjs';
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

// Deliberately synthetic predecessor. The actual hosted catalog is checked separately.
await db.exec("CREATE TABLE public.tenants(id uuid PRIMARY KEY,status text);CREATE TYPE public.awarding_body AS ENUM('OTHM','QUALIFI','IAB');CREATE TABLE public.programmes(id uuid PRIMARY KEY,awarding_body public.awarding_body);CREATE TABLE public.ielts_study_plans(tenant_id uuid,student_id uuid);CREATE TABLE public.ielts_practice_submissions(id uuid);ALTER TABLE public.modules ADD COLUMN title text;ALTER TABLE public.live_class_sessions ADD COLUMN actual_ended_at timestamptz, ADD COLUMN end_evidence_reference text;CREATE TABLE auth.users(id uuid PRIMARY KEY,email varchar,email_confirmed_at timestamptz,deleted_at timestamptz,is_anonymous boolean,banned_until timestamptz);");
await db.exec("CREATE FUNCTION public.get_user_tenant_id(u uuid) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS 'SELECT tenant_id FROM public.profiles WHERE user_id=u';CREATE FUNCTION public.can_manage_unipathway_class(s uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS 'SELECT public.uni_calendar_manage(s)';CREATE FUNCTION public.can_join_unipathway_class(s uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS 'SELECT public.uni_calendar_read(s)';REVOKE ALL ON FUNCTION public.can_manage_unipathway_class(uuid),public.can_join_unipathway_class(uuid) FROM PUBLIC,anon;GRANT EXECUTE ON FUNCTION public.can_manage_unipathway_class(uuid),public.can_join_unipathway_class(uuid) TO authenticated;CREATE TABLE public.unipathway_teams_teaching_plans(session_id uuid PRIMARY KEY REFERENCES public.live_class_sessions(id),groups jsonb NOT NULL DEFAULT '[]',instructions text NOT NULL DEFAULT '',duration_minutes integer NOT NULL DEFAULT 15,revision bigint NOT NULL DEFAULT 1,updated_by uuid NOT NULL,updated_at timestamptz NOT NULL DEFAULT now());CREATE FUNCTION public.get_unipathway_teams_plan(s uuid) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS 'SELECT null::jsonb';REVOKE ALL ON FUNCTION public.get_unipathway_teams_plan(uuid) FROM PUBLIC,anon;GRANT EXECUTE ON FUNCTION public.get_unipathway_teams_plan(uuid) TO authenticated;");
const manifest=JSON.parse(readFileSync('scripts/activation/unipathway-ielts-release-manifest.json','utf8'));
for(const t of manifest.foundation.tables)await db.exec('ALTER TABLE '+t+' ENABLE ROW LEVEL SECURITY');
const query=readFileSync('scripts/activation/unipathway-ielts-release-preflight.sql','utf8');
assert.equal(query,buildReleasePreflight());
const before=(await db.query(query)).rows;
const report=describeRelease(before,manifest);
assert.ok(report.stages.find(x=>x.stage==='delivery').blockers.some(x=>x.name.startsWith('public.save_uni_delivery_class')&&x.status==='MISSING'));
assert.ok(report.stages.find(x=>x.stage==='credential').blockers.length>0);
assert.equal(report.stages.find(x=>x.stage==='foundation').state,'catalogue_checked');
const completed=new Set();
for(const stage of manifest.stages){for(const dependency of stage.depends)assert.ok(completed.has(dependency),'Release dependency out of order');await db.exec(readFileSync(stage.path,'utf8'));completed.add(stage.key);}
const after=(await db.query(query)).rows;
const summary=describeRelease(after,manifest);
assert.deepEqual(after.filter(x=>x.status!=='PRESENT_CHECKED'),[]);
assert.ok(summary.stages.every(x=>x.state==='catalogue_checked'));
assert.ok(summary.stages.slice(1).every(x=>/^[a-f0-9]{64}$/.test(x.sha256)));
// Public credentials are opt-in, while every new gate stays disabled.
assert.equal((await db.query('SELECT enabled FROM unipathway_ielts_coach.platform_gate')).rows[0].enabled,false);
for(const table of ['unipathway_ielts_tutorial.gates','unipathway_ielts_study.gates','unipathway_ielts_notice.gates','unipathway_ielts_coach.gates','unipathway_ielts_credential.gates'])assert.equal((await db.query('SELECT count(*)::int n FROM '+table+' WHERE enabled')).rows[0].n,0);
await db.exec('GRANT SELECT ON unipathway_ielts_study.records TO authenticated;GRANT EXECUTE ON FUNCTION public.reserve_ielts_coach_request(uuid,uuid,uuid) TO authenticated;');
const exposed=(await db.query(query)).rows;
assert.equal(exposed.find(x=>x.name==='unipathway_ielts_study.records').status,'UNEXPECTED_DIRECT_GRANT');
assert.equal(exposed.find(x=>x.name==='public.reserve_ielts_coach_request(uuid,uuid,uuid)').status,'UNEXPECTED_CLIENT_EXECUTE');
const changed=describeRelease(exposed,manifest);
assert.equal(changed.stages.find(x=>x.stage==='credential').state,'dependency_unverified');
console.log('Combined IELTS and classroom forward-chain rehearsal: '+manifest.stages.length+' ordered stages, catalogue, grant and disabled-gate acceptance passed. No hosted writes.');
}finally{await db.close();}
