import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
const db=new PGlite(),id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const centre=id(1),foreign=id(2),student=id(3),staff=id(4),other=id(5);
try{
 await db.exec("create role anon;create role authenticated;create role service_role;create schema auth;grant usage on schema public,auth to anon,authenticated,service_role;create table public.tenants(id uuid primary key,slug text,status text);create table public.profiles(user_id uuid,tenant_id uuid);create table public.user_roles(user_id uuid,tenant_id uuid,role text);create table public.student_enrolments(tenant_id uuid,student_id uuid,status text);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;create function public.unipathway_institutional_access() returns boolean language sql stable as $$select current_setting('test.institutional',true)='true'$$;");
 await db.query("insert into public.tenants values($1,'unipathway','active'),($2,'other','active')",[centre,foreign]);
 await db.query("insert into public.profiles values($1,$2),($3,$2),($4,$5)",[student,centre,staff,other,foreign]);
 await db.query("insert into public.user_roles values($1,$2,'student'),($3,$2,'lecturer'),($4,$5,'student')",[student,centre,staff,other,foreign]);
 await db.query("insert into public.student_enrolments values($1,$2,'active'),($1,$3,'active'),($4,$5,'active')",[centre,student,staff,foreign,other]);
 await db.exec("alter default privileges in schema public grant all on tables to anon,authenticated;alter default privileges in schema public grant execute on functions to anon,authenticated;");
 await db.exec(readFileSync('scripts/activation/unipathway-stemcoach-centre-link-forward.sql','utf8'));
 async function as(role,uid,approved,fn){await db.query("select set_config('test.uid',$1,false),set_config('test.institutional',$2,false)",[uid||'',approved?'true':'false']);await db.exec('set role '+role);try{return await fn()}finally{await db.exec('reset role')}}
 const query=(user,approved=true)=>as('authenticated',user,approved,async()=>(await db.query('select * from public.get_my_stemcoach_centre_link()')).rows);
 assert.deepEqual(await query(student),[]);
 await db.query("insert into public.stemcoach_centre_links(tenant_id,stemcoach_slug) values($1,'jhelum-tuition')",[centre]);
 assert.deepEqual(await query(student),[]);
 await db.query("update public.stemcoach_centre_links set status='verified',verified_at=now(),valid_until=now()+interval '7 days',verification_ref='Synthetic source and destination ownership' where tenant_id=$1",[centre]);
 assert.deepEqual(await query(student),[{stemcoach_slug:'jhelum-tuition'}]);
 assert.deepEqual(await query(student,false),[]);assert.deepEqual(await query(staff),[]);assert.deepEqual(await query(other),[]);
 await as('anon','',false,()=>assert.rejects(()=>db.query('select * from public.get_my_stemcoach_centre_link()')));
 await as('authenticated',student,true,()=>assert.rejects(()=>db.query('select * from public.stemcoach_centre_links')));
 await as('authenticated',staff,true,()=>assert.rejects(()=>db.query("update public.stemcoach_centre_links set status='verified'")));
 await db.query("update public.student_enrolments set status='suspended' where student_id=$1",[student]);assert.deepEqual(await query(student),[]);
 await db.query("update public.student_enrolments set status='active' where student_id=$1",[student]);
 await db.query("update public.stemcoach_centre_links set status='disabled' where tenant_id=$1",[centre]);assert.deepEqual(await query(student),[]);
 await db.query("update public.stemcoach_centre_links set status='verified',verified_at=now()-interval '2 days',valid_until=now()-interval '1 day' where tenant_id=$1",[centre]);assert.deepEqual(await query(student),[]);
 await db.query("update public.stemcoach_centre_links set valid_until=now()+interval '1 day' where tenant_id=$1",[centre]);
 await db.query("update public.tenants set status='suspended' where id=$1",[centre]);assert.deepEqual(await query(student),[]);
 await db.query("update public.tenants set status='active' where id=$1",[centre]);
 await db.query("insert into public.profiles values($1,$2)",[student,foreign]);assert.deepEqual(await query(student),[]);
 console.log('STEMCoach centre-link managed candidate: default-deny, active enrolment, MFA, expiry and cross-centre tests passed');
}finally{await db.close();}
