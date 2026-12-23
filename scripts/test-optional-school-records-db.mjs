import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const db=new PGlite();
const a='10000000-0000-4000-8000-000000000001',b='10000000-0000-4000-8000-000000000002';
try{
 await db.exec(`
 create role authenticated; create role anon; create role service_role;
 create schema auth;
 create type app_role as enum('centre_director','student');
 create function auth.uid() returns uuid language sql as $$select '${a}'::uuid$$;
 grant usage on schema auth to authenticated;
 create function public.has_role(uuid,app_role) returns boolean language sql as $$select current_setting('test.role')=$2::text$$;
 create function public.get_user_tenant_id(uuid) returns uuid language sql as $$select '${a}'::uuid$$;
 create function public.unipathway_institutional_access() returns boolean language sql as $$select current_setting('test.session')='approved'$$;
 create table tenants(id uuid primary key);
 insert into tenants values('${a}'),('${b}');
 create table submissions(id uuid primary key);
 create table modules(id uuid primary key);
 create table career_organisations(id uuid primary key);
 create table residential_weeks(id uuid primary key);
 `);
 const sql=readFileSync('scripts/activation/optional-school-records.sql','utf8');
 await db.exec(sql);
 const all=(await db.query("select relname,relrowsecurity,has_table_privilege('anon',oid,'select') as exposed,has_table_privilege('authenticated',oid,'insert,update,delete') as writable from pg_class where relnamespace='public'::regnamespace and relkind='r' and relname not in ('tenants','modules','submissions','residential_weeks','career_organisations')")).rows;
 assert.equal(all.length,44);
 assert(all.every(t=>t.relrowsecurity&&!t.exposed&&!t.writable));
 await db.exec(`insert into schools(id,tenant_id,name,code) values ('${a}','${a}','One','1'),('${b}','${b}','Other','2')`);
 await assert.rejects(()=>db.exec(`insert into school_departments(tenant_id,school_id,name,code) values ('${a}','${b}','Cross','3')`),/foreign key/);
 await db.exec("set role authenticated;set test.session='approved';set test.role='student'");
 const read=()=>db.query('select name from schools');
 assert.deepEqual((await read()).rows,[]);
 await db.exec("set test.role='centre_director'");
 assert.deepEqual((await read()).rows,[{name:'One'}]);
 await db.exec("set test.session='inactive'");
 assert.deepEqual((await read()).rows,[]);
 console.log('Optional school records, grants and tenant constraints passed');
}finally{await db.close()}
