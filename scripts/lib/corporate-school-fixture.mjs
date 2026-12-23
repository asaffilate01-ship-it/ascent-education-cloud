import {readFileSync} from 'node:fs';
export async function setupTraining(db,a,b){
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
 await db.exec(`
 create table public.unipathway_employer_organisations(id uuid primary key,tenant_id uuid,name text,status text,verified_by uuid,verified_at timestamptz,verification_reference text);
 insert into public.unipathway_employer_organisations values('${a}','${a}','Synthetic','verified','${b}',now(),'PROOF'),('${b}','${b}','Foreign','verified','${a}',now(),'PROOF');
 create or replace function auth.uid() returns uuid language sql as $$select current_setting('test.actor')::uuid$$;
 create function public.get_uni_employer_privacy_release(uuid,text) returns jsonb language sql as $$
 select case when $1=public.get_user_tenant_id(auth.uid()) and public.has_role(auth.uid(),$2::public.app_role) and public.unipathway_institutional_access()
 then jsonb_build_object('version','unipathway-employer-privacy-v1','actor',auth.uid(),'tenant',$1,'role',$2,'ready',true) end $$;
 set test.actor='${a}'; set test.role='centre_director';set test.session='approved';
 `);
 await db.exec(readFileSync('scripts/activation/corporate-training-seats.sql','utf8'));
 const act=async(action,{tenant=a,org=a,course=null,offer=null,revision=null,proof=null,refs=null,seats=3}={})=>
  (await db.query('select manage_uni_corporate_training($1,$2,$3,$4,$5,$6,$7,$8,$9) result',[tenant,action,offer,revision,org,course,seats,proof,refs])).rows[0].result;
 return act;
}
