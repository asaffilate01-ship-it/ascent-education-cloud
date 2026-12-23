import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const db=new PGlite();
try{
 await db.exec(`
  create role anon;create role authenticated;create schema auth;create schema storage;
  create type app_role as enum('superadmin','centre_director');
  create function auth.uid() returns uuid language sql as $$select '20000000-0000-4000-8000-000000000001'::uuid$$;
  create function public.has_role(uuid,app_role) returns boolean language sql as $$select current_setting('test.role')=$2::text$$;
  create table storage.buckets(id text primary key,public boolean,file_size_limit int);
  insert into storage.buckets values('unipathway-centre-documents',false,10485760);
  create table storage.objects(bucket_id text,name text);
  create table public.unipathway_centre_onboarding(id uuid);
  alter table storage.objects enable row level security;
  grant usage on schema storage,auth to anon,authenticated;
  grant select,insert,update,delete on storage.objects to anon,authenticated;
  create policy unrelated_legacy_grant on storage.objects for all using(true) with check(true);
 `);
 const sql=readFileSync('drizzle/migrations/0085_centre_documents_storage_and_repair_verification.sql','utf8');
 await db.exec(sql.slice(0,sql.indexOf('-- Keep private school drafts')));
 const insert="insert into storage.objects values ('unipathway-centre-documents','proof.pdf')";
 await db.exec("set role authenticated;set test.role='superadmin'");
 await db.exec(insert);
 assert.equal((await db.query("update storage.objects set name='changed.pdf' returning name")).rows.length,0);
 for(const role of ['anon','authenticated']){
  await db.exec("reset role;set test.role='centre_director';set role "+role);
  assert.equal((await db.query('select * from storage.objects')).rows.length,0);
  assert.equal((await db.query('delete from storage.objects returning name')).rows.length,0);
  await assert.rejects(db.exec(insert),/row-level security/);
 }
 await db.exec("set test.role='superadmin'");
 assert.deepEqual((await db.query('delete from storage.objects returning name')).rows,[{name:'proof.pdf'}]);
 console.log('Centre storage read, insert, delete, overwrite and role boundaries passed with synthetic metadata.');
}finally{await db.close()}
