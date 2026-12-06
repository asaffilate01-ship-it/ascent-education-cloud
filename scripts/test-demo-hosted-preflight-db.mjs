import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {DEMO_ROLES} from './lib/unipathway-demo-guard.mjs';

const sql=readFileSync('docs/activation/unipathway-demo-hosted-preflight.sql','utf8');
const db=new PGlite();
try{
 await db.exec(`
  CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
  CREATE TYPE public.app_role AS ENUM ('student','centre_director');
  CREATE TYPE public.attendance_status AS ENUM ('present','absent');
  CREATE SCHEMA storage;
  CREATE TABLE storage.buckets(id text primary key,name text,public boolean not null);
  INSERT INTO storage.buckets VALUES
    ('unipathway-coursework','unipathway-coursework',false),
    ('unipathway-module-materials','unipathway-module-materials',true),
    ('unipathway-class-media','unipathway-class-media',false),
    ('other-public-bucket','other-public-bucket',true);
  CREATE TABLE public.profiles(id uuid);
  ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
  CREATE TABLE public.user_roles(role public.app_role);
  CREATE FUNCTION public.can_view_unipathway_module(uuid) RETURNS boolean LANGUAGE sql AS 'select false';
  REVOKE ALL ON FUNCTION public.can_view_unipathway_module(uuid) FROM PUBLIC;
  GRANT EXECUTE ON FUNCTION public.can_view_unipathway_module(uuid) TO authenticated;
  CREATE FUNCTION public.can_join_unipathway_class(uuid) RETURNS boolean LANGUAGE sql AS 'select false';
  CREATE FUNCTION public.get_unipathway_guardian_learning() RETURNS jsonb LANGUAGE sql AS 'select null::jsonb';
  REVOKE ALL ON FUNCTION public.get_unipathway_guardian_learning() FROM PUBLIC;
  CREATE FUNCTION public.record_unipathway_stripe_payment(text,text,uuid,uuid,uuid,bigint,text,boolean) RETURNS boolean LANGUAGE sql AS 'select false';
  REVOKE ALL ON FUNCTION public.record_unipathway_stripe_payment(text,text,uuid,uuid,uuid,bigint,text,boolean) FROM PUBLIC;
  GRANT EXECUTE ON FUNCTION public.record_unipathway_stripe_payment(text,text,uuid,uuid,uuid,bigint,text,boolean) TO service_role;
 `);
 const before=(await db.query(sql)).rows;
 assert.equal(before.length,67);
 assert.equal(new Set(before.map(r=>r.kind+':'+r.name)).size,before.length);
 assert.deepEqual(before.filter(r=>r.kind==='role').map(r=>r.name).sort(),[...DEMO_ROLES].sort());
 const status=(rows,name)=>rows.find(r=>r.name===name)?.status;
 assert.equal(status(before,'student'),'PRESENT');
 assert.equal(status(before,'security_officer'),'MISSING');
 assert.equal(status(before,'public.profiles'),'PRESENT_RLS_ENABLED');
 assert.equal(status(before,'public.user_roles'),'RLS_DISABLED');
 assert.equal(status(before,'public.tenants'),'MISSING');
 assert.equal(status(before,'public.can_view_unipathway_module(uuid)'),'PRESENT_GRANTS_CHECKED');
 assert.equal(status(before,'public.can_join_unipathway_class(uuid)'),'UNEXPECTED_ANONYMOUS_EXECUTE');
 assert.equal(status(before,'public.get_unipathway_guardian_learning()'),'AUTHENTICATED_EXECUTE_MISSING');
 assert.equal(status(before,'unipathway-coursework'),'PRIVATE');
 assert.equal(status(before,'unipathway-class-media'),'PRIVATE');
 assert.equal(status(before,'unipathway-module-materials'),'UNEXPECTED_PUBLIC_BUCKET');
 assert.equal(status(before,'unipathway-centre-documents'),'MISSING');
 const ledger='public.record_unipathway_stripe_payment(text,text,uuid,uuid,uuid,bigint,text,boolean)';
 assert.equal(status(before,ledger),'PRESENT_SERVICE_GRANTS_CHECKED');
 await db.exec('GRANT EXECUTE ON FUNCTION '+ledger+' TO authenticated');
 const exposed=(await db.query(sql)).rows;
 assert.equal(status(exposed,ledger),'UNEXPECTED_CLIENT_EXECUTE');
 await db.exec('REVOKE EXECUTE ON FUNCTION '+ledger+' FROM authenticated,service_role');
 const missing=(await db.query(sql)).rows;
 assert.equal(status(missing,ledger),'SERVICE_EXECUTE_MISSING');
 console.log('Hosted-demo preflight: isolated catalogue, storage and RPC grant regression checks passed; no hosted mutations.');
}finally{await db.close();}
