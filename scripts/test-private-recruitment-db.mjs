import {PGlite} from '@electric-sql/pglite';import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';
const db=new PGlite();const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
try{
await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;CREATE SCHEMA auth;CREATE SCHEMA unipathway_acl;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $fn$SELECT nullif(current_setting('app.test_uid',true),'')::uuid$fn$;
CREATE TABLE public.tenants(id uuid PRIMARY KEY);
CREATE TABLE public.profiles(user_id uuid PRIMARY KEY,tenant_id uuid);
CREATE TABLE public.user_roles(user_id uuid,tenant_id uuid,role text);
CREATE FUNCTION public.get_user_tenant_id(u uuid) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $fn$SELECT tenant_id FROM public.profiles WHERE user_id=u$fn$;
GRANT USAGE ON SCHEMA public,auth TO authenticated,service_role,anon;
INSERT INTO tenants VALUES('${id(10)}'),('${id(11)}');
INSERT INTO profiles VALUES('${id(1)}','${id(10)}'),('${id(2)}','${id(10)}'),('${id(3)}','${id(11)}'),('${id(4)}','${id(10)}'),('${id(5)}','${id(10)}');
INSERT INTO user_roles VALUES('${id(1)}','${id(10)}','centre_director'),('${id(2)}','${id(10)}','hr_officer'),('${id(3)}','${id(11)}','hr_officer'),('${id(4)}','${id(10)}','admissions_admin'),('${id(5)}',NULL,'hr_officer');`);
await db.exec(readFileSync('supabase/migrations/20261202234500_private_staff_recruitment.sql','utf8'));
async function actor(role,n,sql,params=[]){await db.query("select set_config('app.test_uid',$1,false)",[id(n)]);await db.exec('SET ROLE '+role);try{return await db.query(sql,params)}finally{await db.exec('RESET ROLE')}}
const insert="INSERT INTO uni_staff_recruitment_enquiries(tenant_id,candidate_name,email,message) VALUES($1,'Synthetic applicant','candidate@example.invalid','Interested in teaching technology.') RETURNING id";
const a=(await actor('service_role',1,insert,[id(10)])).rows[0].id;
const b=(await actor('service_role',1,insert,[id(11)])).rows[0].id;
const list="SELECT list_uni_staff_recruitment('new',0) x";
assert.deepEqual((await actor('authenticated',1,list)).rows[0].x.rows.map(r=>r.id),[a]);
assert.deepEqual((await actor('authenticated',2,list)).rows[0].x.rows.map(r=>r.id),[a]);
assert.deepEqual((await actor('authenticated',3,list)).rows[0].x.rows.map(r=>r.id),[b]);
for(const n of [4,5])await assert.rejects(()=>actor('authenticated',n,list));
await assert.rejects(()=>actor('anon',1,list));await assert.rejects(()=>actor('authenticated',2,'SELECT * FROM uni_staff_recruitment_enquiries'));
await assert.rejects(()=>actor('authenticated',2,insert,[id(10)]));
const review='SELECT review_uni_staff_recruitment($1,$2,$3) x';
await assert.rejects(()=>actor('authenticated',3,review,[a,1,'closed']));
assert.deepEqual((await actor('authenticated',2,review,[a,1,'contacted'])).rows[0].x,{id:a,revision:2,status:'contacted'});
await assert.rejects(()=>actor('authenticated',1,review,[a,1,'closed']));
await actor('authenticated',1,review,[a,2,'closed']);await assert.rejects(()=>actor('authenticated',1,review,[a,3,'new']));
assert.equal((await db.query('SELECT count(*)::int n FROM uni_staff_recruitment_audit')).rows[0].n,2);
console.log('Recruitment separation, role, centre, revision and audit checks passed');
}finally{await db.close()}
