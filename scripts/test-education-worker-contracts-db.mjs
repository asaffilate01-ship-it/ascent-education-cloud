import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite();
const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002';
try{
 await db.exec(`
 create role authenticated;create role anon;create role service_role;create schema auth;
 create function auth.uid() returns uuid language sql as $$select '${a}'::uuid$$;
 grant usage on schema auth to authenticated;
 create function public.get_user_tenant_id(uuid) returns uuid language sql as $$select '${a}'::uuid$$;
 create function public.unipathway_institutional_access() returns boolean language sql as $$select current_setting('test.approved')='yes'$$;
 create table tenants(id uuid primary key);
 insert into tenants values('${a}'),('${b}');
 create table omniqora_event_outbox(id uuid primary key default gen_random_uuid(),tenant_id uuid,created_at timestamptz default now(),processed_at timestamptz default now(),
 status text default 'pending',attempts integer default 0,exported_at timestamptz,last_error text);
 create table omniqora_knowledge_documents(id uuid default gen_random_uuid(),tenant_id uuid,approval_status text,title text,source_type text,course_id uuid,module_id uuid,
 visibility text,version text,content_reference text,qualification_route text);
 alter table omniqora_knowledge_documents enable row level security;
 create policy reviewed_knowledge_document_boundary on omniqora_knowledge_documents as restrictive for select using(visibility='visible');
 create policy knowledge_read on omniqora_knowledge_documents for select to authenticated using(true);
 grant select on omniqora_knowledge_documents to authenticated;
 insert into omniqora_knowledge_documents(tenant_id,approval_status,title,visibility) values
 ('${a}','approved','Design','visible'),('${b}','approved','Design','visible'),('${a}','draft','Design','visible'),('${a}','approved','Design','hidden');
 insert into omniqora_event_outbox(tenant_id,created_at) values('${a}',now()-interval '1 hour');
 `);
 await db.exec(readFileSync('scripts/activation/education-worker-contracts.sql','utf8'));
 const claim=()=>db.query(`select id,lease_token from claim_factory_events('${a}',5)`);
 const search=()=>db.query("select * from search_education_knowledge('design')");
 await db.exec("set role anon");
 await assert.rejects(search,/permission denied/);
 await db.exec("set role authenticated;set test.approved='no'");
 await assert.rejects(claim,/permission denied/);
 assert.equal((await search()).rows.length,0);
 await db.exec("set test.approved='yes'");
 assert.equal((await search()).rows.length,1);
 await db.exec('set role service_role');
 assert.deepEqual((await claim()).rows,[]);
 await db.exec(`reset role;insert into uni_factory_delivery_gate values('${a}',true,now(),'TEST ONLY');insert into omniqora_event_outbox(tenant_id) values('${a}'),('${b}');set role service_role`);
 const result=(await claim()).rows;
 assert.equal(result.length,1);
 assert.deepEqual((await claim()).rows,[]);
 const finish=async lease=>(await db.query("select finish_factory_event($1,$2,'test',null) as ok",[result[0].id,lease])).rows[0].ok;
 assert.equal(await finish(b),false);
 assert.equal(await finish(result[0].lease_token),true);
 assert.equal(await finish(result[0].lease_token),false);
 console.log('Knowledge visibility, dispatcher approval and lease checks passed');
}finally{await db.close()}
