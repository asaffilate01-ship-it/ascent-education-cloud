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

await db.exec("CREATE TABLE public.tenants(id uuid PRIMARY KEY,status text); CREATE TABLE public.ielts_study_plans(tenant_id uuid,student_id uuid);");
await db.query("INSERT INTO public.tenants VALUES($1,'active'),($2,'active')",[id(10),id(11)]);
await db.query("INSERT INTO public.profiles VALUES($1,$2,'Second teacher'),($3,$2,'Coordinator')",[id(5),id(10),id(6)]);
await db.query("INSERT INTO public.user_roles VALUES($1,$2,'lecturer'),($3,$2,'centre_director'),($4,$2,'student'),($5,$2,'student')",[id(5),id(10),id(6),id(2),id(4)]);
await db.query("INSERT INTO public.modules VALUES($1,$2,$3,$4)",[id(22),id(10),id(30),id(5)]);
await db.query("INSERT INTO public.ielts_study_plans VALUES($1,$2),($1,$3)",[id(10),id(2),id(4)]);
await db.query("INSERT INTO public.microsoft_education_accounts VALUES($1,$2,$3,'second@unipathway.pk',NULL,'active','lecturer')",[id(5),id(10),id(52)]);
await db.exec(readFileSync('scripts/activation/unipathway-ielts-tutorial-booking-forward.sql','utf8'));
await db.exec(readFileSync('scripts/activation/unipathway-ielts-tutorial-timetable-forward.sql','utf8'));
await db.query('INSERT INTO unipathway_ielts_tutorial.gates VALUES($1,true)',[id(10)]);
for(const [request,person,kind] of [[80,1,'lecturer'],[81,2,'student'],[82,4,'student'],[83,5,'lecturer']])await actor(6,"SELECT public.set_ielts_tutorial_participant('"+id(10)+"','centre_director','"+id(request)+"','"+id(person)+"','"+kind+"',true)");
const start=(await db.query("SELECT (date_trunc('minute',now())+interval '3 days')::text x")).rows[0].x;
const ts=(mins)=>"'"+new Date(Date.parse(start)+mins*60000).toISOString()+"'";
const t0=ts(0),t25=ts(25),t60=ts(60);
const pub=(n,req,tutor,b=t0,mode='in_class',room="'Room A'")=>actor(tutor,"SELECT public.manage_ielts_tutorial_slot('"+id(10)+"','lecturer','"+id(req)+"','publish','"+id(n)+"',0,'"+id(tutor)+"',"+b+",'"+mode+"','speaking',"+room+")");
const book=(n,req,student,rev=1)=>actor(student,"SELECT public.manage_ielts_tutorial_slot('"+id(10)+"','student','"+id(req)+"','book','"+id(n)+"',"+rev+")");
const cancel=(n,req,student,rev=2)=>actor(student,"SELECT public.manage_ielts_tutorial_slot('"+id(10)+"','student','"+id(req)+"','cancel','"+id(n)+"',"+rev+")");
const online=(n,teacher,mod,students,b=t0,e=t60)=>"SELECT public.save_uni_calendar_class('"+id(n)+"','"+id(mod)+"','"+id(teacher)+"','Online class',"+b+","+e+","+students+",0,false)";
const physical=(n,teacher,mod,students,b=t0,e=t60,room="'room a'",mode='in_class',organiser="'"+id(teacher)+"'")=>"SELECT public.save_uni_delivery_class('"+id(n)+"','"+id(mod)+"',"+organiser+",'Physical class',"+b+","+e+","+students+",ARRAY[]::uuid[],'"+mode+"',"+room+",0)";
const none='ARRAY[]::uuid[]',one="ARRAY['"+id(2)+"']::uuid[]";
await pub(90,91,1);
await assert.rejects(()=>actor(1,online(92,1,20,none)),/IELTS tutorial timetable clash/);
await assert.rejects(()=>actor(5,physical(93,5,22,none)),/IELTS tutorial timetable clash/);
await assert.rejects(()=>actor(5,physical(94,5,22,none,t0,t60,"'ROOM A'",'hybrid','NULL')),/IELTS tutorial timetable clash/);
await book(90,95,2);
await assert.rejects(()=>actor(5,online(96,5,22,one)),/IELTS tutorial timetable clash/);
await assert.rejects(()=>actor(5,physical(97,5,22,one,t0,t60,"'Room B'")),/IELTS tutorial timetable clash/);
// Existing commitments still protect the calendar if new tutorial activity is switched off.
await db.query('UPDATE unipathway_ielts_tutorial.gates SET enabled=false WHERE tenant_id=$1',[id(10)]);
await assert.rejects(()=>actor(5,online(98,5,22,one)),/IELTS tutorial timetable clash/);
await db.query('UPDATE unipathway_ielts_tutorial.gates SET enabled=true WHERE tenant_id=$1',[id(10)]);
// Half-open bounds allow a class starting at the exact tutorial end.
await actor(5,physical(99,5,22,one,t25,t60,"'Room A'"));
await cancel(90,100,2);
await actor(1,physical(101,1,20,none,t0,t25,"'Room A'"));
// Reverse direction uses the same clash lock: existing class prevents tutorial publication.
await assert.rejects(()=>pub(102,103,1,t0,'online','NULL'),/clash/);
await assert.rejects(()=>pub(104,105,5,t25,'online','NULL'),/clash/);
await denied(2,"SELECT unipathway_ielts_tutorial.assert_calendar_clear('"+id(10)+"',NULL,NULL,ARRAY[]::uuid[],"+t0+","+t60+",NULL)");
assert.equal((await db.query("SELECT count(*)::int n FROM public.live_class_sessions WHERE id IN ($1,$2)",[id(99),id(101)])).rows[0].n,2);
console.log('Reciprocal IELTS tutorial / online / hybrid / physical calendar conflicts, disabled gate, boundary and private helper checks passed.');
}finally{await db.close()}
