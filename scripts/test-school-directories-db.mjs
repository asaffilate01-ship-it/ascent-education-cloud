import {PGlite} from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const db=new PGlite();
try{
await db.exec(`
create role authenticated;create role anon;create schema auth;
create function auth.uid() returns uuid language sql as $$ select current_setting('test.actor')::uuid $$;
create function public.get_user_tenant_id(uuid) returns uuid language sql as $$select current_setting('test.centre')::uuid$$;
create function public.unipathway_institutional_access() returns boolean language sql as $$select current_setting('test.session')='approved'$$;
grant usage on schema auth to authenticated;
`);
await db.exec(readFileSync('scripts/activation/centre-action-items.sql','utf8'));
const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002';
await db.exec(`insert into public.action_items(tenant_id,user_id,title,action_type)
values('${a}','${a}','own','task'),('${b}','${a}','another centre','task'),('${a}','${b}','other','task');
set test.actor='${a}';set test.centre='${a}';set test.session='pending';set role anon;`);
const read=()=>db.query('select title,status from public.action_items');
await assert.rejects(read,/permission denied/);
await db.exec('set role authenticated');
assert.deepEqual((await read()).rows,[]);
await db.exec("set test.session='approved'");
assert.deepEqual((await read()).rows,[{title:'own',status:'open'}]);
await assert.rejects(()=>db.exec("update public.action_items set title='changed'"),/permission denied/);
await assert.rejects(()=>db.exec("update public.action_items set status='done'"),/row-level security/);
const complete=()=>db.query("update public.action_items set status='done',completed_at=now() returning title,status");
assert.deepEqual((await complete()).rows,[{title:'own',status:'done'}]);
assert.deepEqual((await complete()).rows,[]);
console.log('Action isolation and single completion passed');
await db.exec(`reset role;
create type app_role as enum('student','centre_director');
create function public.has_role(uuid,app_role) returns boolean language sql as $$select current_setting('test.role')=$2::text$$;
create table tenants(id uuid primary key);
insert into tenants values('${a}'),('${b}');`);
await db.exec(readFileSync('scripts/activation/centre-activities-and-teams.sql','utf8'));
await db.exec(`
insert into student_life_activities(id,tenant_id,name,activity_type,active) values
 ('${a}','${a}','Debate','debate',true),('${b}','${b}','Elsewhere','debate',true);
insert into activity_hubs(tenant_id,activity_id,city,active) values('${a}','${a}','Jhelum',true);
insert into competitions(tenant_id,title,competition_type,scope,status) values
 ('${a}','Draft','chess','intra_school','draft'),('${a}','Open','chess','intra_school','open');
insert into microsoft_brand_profiles(tenant_id,name,active) values ('${a}','Centre A',true),('${b}','Centre B',true);
insert into teams_class_templates(tenant_id,name,class_mode,active) values ('${a}','Class','tutorial',true);
`);
await assert.rejects(()=>db.exec(`insert into activity_hubs(tenant_id,activity_id,city) values('${a}','${b}','Wrong')`),/foreign key/);
await db.exec("set role authenticated;set test.role='student'");
const count=async(table,n)=>assert.equal((await db.query('select id from '+table)).rows.length,n,table);
for(const t of ['student_life_activities','activity_hubs','competitions']) await count(t,1);
for(const t of ['microsoft_brand_profiles','teams_class_templates']) await count(t,0);
await assert.rejects(()=>db.exec("update competitions set status='open'"),/permission denied/);
await db.exec("set test.role='centre_director'");
for(const t of ['student_life_activities','activity_hubs','competitions']) await count(t,0);
for(const t of ['microsoft_brand_profiles','teams_class_templates']) await count(t,1);
await db.exec("set test.session='pending'");
await count('teams_class_templates',0);
console.log('Student and director directories, approval, visibility and hub constraints passed');
}finally{await db.close()}
