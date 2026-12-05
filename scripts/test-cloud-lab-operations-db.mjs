import {PGlite} from '@electric-sql/pglite';import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';
const db=new PGlite();const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
try{
await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('app.test_uid',true),'')::uuid$$;
CREATE TABLE profiles(user_id uuid PRIMARY KEY,tenant_id uuid);
CREATE FUNCTION public.get_user_tenant_id(u uuid) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$SELECT tenant_id FROM public.profiles WHERE user_id=u$$;
CREATE TABLE lab_templates(id uuid PRIMARY KEY,tenant_id uuid,provider text,active boolean);
CREATE TABLE user_roles(user_id uuid,tenant_id uuid,role text);
CREATE TABLE lab_provider_configs(tenant_id uuid,provider text,display_name text,enabled boolean,credential_status text,budget_monthly numeric,metadata jsonb);
CREATE TABLE lab_sessions(id uuid PRIMARY KEY,tenant_id uuid,student_id uuid,template_id uuid,offering_id uuid,status text,expires_at timestamptz,stop_requested_at timestamptz,broker_ready_at timestamptz);
GRANT USAGE ON SCHEMA public,auth TO authenticated,service_role;
INSERT INTO profiles VALUES('${id(1)}','${id(10)}'),('${id(2)}','${id(10)}');
INSERT INTO lab_templates VALUES('${id(20)}','${id(10)}','aws_managed',true);
INSERT INTO lab_sessions VALUES('${id(40)}','${id(10)}','${id(1)}','${id(20)}','${id(50)}','provisioning',now()+interval '1 hour',NULL,NULL),
 ('${id(41)}','${id(10)}','${id(1)}','${id(20)}','${id(50)}','provisioning',now()+interval '1 hour',NULL,NULL);`);
await db.exec(readFileSync('supabase/migrations/20261201083000_aws_lab_lifecycle.sql','utf8'));
await db.exec(readFileSync('supabase/migrations/20261201130000_cloud_lab_operations_snapshot.sql','utf8'));
await db.exec(`INSERT INTO profiles VALUES('${id(3)}','${id(10)}'),('${id(4)}','${id(11)}');INSERT INTO user_roles VALUES('${id(3)}','${id(10)}','centre_director'),('${id(4)}','${id(11)}','centre_director'),('${id(2)}',NULL,'centre_director');
INSERT INTO lab_provider_configs VALUES('${id(10)}','aws_managed','AWS',true,'verified',100,'{"secret":"hidden"}'),('${id(11)}','azure','Azure',false,'required',NULL,'{}');
INSERT INTO uni_aws_lab_broker(session_id,tenant_id,student_id,region,stack_name,fleet_name,provider_user,hold_until) VALUES('${id(40)}','${id(10)}','${id(1)}','eu-west-2','school','lab',replace('${id(40)}','-',''),now()-interval '1 minute');UPDATE lab_sessions SET stop_requested_at=now() WHERE id='${id(40)}';`);
async function actor(n,sql){await db.query("select set_config('app.test_uid',$1,false)",[id(n)]);await db.exec('SET ROLE authenticated');try{return await db.query(sql)}finally{await db.exec('RESET ROLE')}}
const get='SELECT get_uni_cloud_lab_operations() x';
await assert.rejects(()=>actor(1,get));await assert.rejects(()=>actor(2,get));
const own=(await actor(3,get)).rows[0].x;assert.equal(own.tenant_id,id(10));assert.equal(own.providers.length,1);assert.equal(own.broker.pending_closure,1);assert.equal(own.worker_health,null);assert.ok(!JSON.stringify(own).includes('secret'));assert.ok(!JSON.stringify(own).includes(id(1)));
const other=(await actor(4,get)).rows[0].x;assert.equal(other.tenant_id,id(11));assert.equal(other.broker.tracked,0);assert.equal(other.providers[0].provider,'azure');
await db.exec(`CREATE TABLE uni_aws_lab_worker_health(tenant_id uuid,checked_at timestamptz,healthy boolean);INSERT INTO uni_aws_lab_worker_health VALUES('${id(10)}',now(),true),('${id(10)}',now()-interval '5 minutes',true),('${id(11)}',now(),true);`);
assert.equal((await actor(3,get)).rows[0].x.worker_health.recent_healthy_scopes,1);
assert.equal((await actor(3,get)).rows[0].x.worker_health.recorded_scopes,2);
console.log('Cloud operations projection, centre scope and unknown health checks passed');
}finally{await db.close()}
