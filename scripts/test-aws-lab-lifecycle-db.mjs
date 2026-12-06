import {PGlite} from '@electric-sql/pglite';import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';
const db=new PGlite();const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
try{
await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('app.test_uid',true),'')::uuid$$;
CREATE TABLE profiles(user_id uuid PRIMARY KEY,tenant_id uuid);
CREATE FUNCTION public.get_user_tenant_id(u uuid) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$SELECT tenant_id FROM public.profiles WHERE user_id=u$$;
CREATE TABLE lab_templates(id uuid PRIMARY KEY,tenant_id uuid,provider text,active boolean);
CREATE TABLE lab_sessions(id uuid PRIMARY KEY,tenant_id uuid,student_id uuid,template_id uuid,offering_id uuid,status text,expires_at timestamptz,stop_requested_at timestamptz,broker_ready_at timestamptz);
GRANT USAGE ON SCHEMA public,auth TO authenticated,service_role;
INSERT INTO profiles VALUES('${id(1)}','${id(10)}'),('${id(2)}','${id(10)}');
INSERT INTO lab_templates VALUES('${id(20)}','${id(10)}','aws_managed',true);
INSERT INTO lab_sessions VALUES('${id(40)}','${id(10)}','${id(1)}','${id(20)}','${id(50)}','provisioning',now()+interval '1 hour',NULL,NULL),
 ('${id(41)}','${id(10)}','${id(1)}','${id(20)}','${id(50)}','provisioning',now()+interval '1 hour',NULL,NULL);`);
await db.exec(readFileSync('supabase/migrations/20261201083000_aws_lab_lifecycle.sql','utf8'));
async function actor(role,n,sql){await db.query("select set_config('app.test_uid',$1,false)",[id(n)]);await db.exec('SET ROLE '+role);try{return await db.query(sql)}finally{await db.exec('RESET ROLE')}}
const service=sql=>actor('service_role',1,sql);
const prepare=n=>`SELECT prepare_uni_aws_lab_broker('${id(n)}','${id(10)}','${id(1)}','eu-west-2','school','lab') x`;
const claim=`SELECT claim_uni_aws_lab_cleanup('${id(10)}','eu-west-2','school','lab') x`;
await assert.rejects(()=>actor('authenticated',1,prepare(40)));
assert.equal((await service(prepare(40))).rows[0].x,id(40));
assert.equal((await service(prepare(41))).rows[0].x,id(41));
await assert.rejects(()=>service(prepare(40)));
assert.equal((await service(claim)).rows[0].x,null);
await assert.rejects(()=>actor('authenticated',2,`SELECT request_uni_aws_lab_stop('${id(40)}')`));
await actor('authenticated',1,`SELECT request_uni_aws_lab_stop('${id(40)}')`);
await assert.rejects(()=>service(prepare(40)));
assert.equal((await service(claim)).rows[0].x,null);
await db.exec(`UPDATE uni_aws_lab_broker SET hold_until=now()-interval '1 minute'`);
const one=(await service(claim)).rows[0].x;assert.equal(one.session_id,id(40));
assert.equal((await service(claim)).rows[0].x,null);
const finish=(lease,result)=>`SELECT finish_uni_aws_lab_cleanup('${id(40)}','${id(10)}','${lease}','${result}') x`;
await assert.rejects(()=>service(finish(id(99),'empty')));
assert.equal((await service(finish(one.lease,'empty'))).rows[0].x,'pending');
assert.equal((await service(claim)).rows[0].x,null);
await db.exec(`UPDATE uni_aws_lab_broker SET next_check=now()-interval '1 minute' WHERE session_id='${id(40)}'`);
const two=(await service(claim)).rows[0].x;assert.equal((await service(finish(two.lease,'empty'))).rows[0].x,'verified_absent');
assert.equal((await db.query(`SELECT status FROM lab_sessions WHERE id='${id(40)}'`)).rows[0].status,'expired');
assert.equal((await db.query(`SELECT status FROM lab_sessions WHERE id='${id(41)}'`)).rows[0].status,'provisioning');
await assert.rejects(()=>actor('authenticated',1,'SELECT * FROM uni_aws_lab_broker'));
console.log('AWS lifecycle scope, stop request, lease and double absence checks passed');
}finally{await db.close()}
