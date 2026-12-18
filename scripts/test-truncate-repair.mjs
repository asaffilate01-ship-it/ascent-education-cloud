import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const db = new PGlite();
try {
  await db.exec(`create role anon; create role authenticated; create role service_role;
    alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
    create table public."Case test" (id int); insert into public."Case test" values(1);
    grant truncate on public."Case test" to public;
    alter table public."Case test" enable row level security;
    create policy read_test on public."Case test" for select to authenticated using(true);
    create schema separate; create table separate.keep(id int); grant truncate on separate.keep to authenticated;`);
  const sql=readFileSync('scripts/activation/unipathway-truncate-repair.sql','utf8');
  await db.exec(sql);await db.exec(sql);
  await db.exec('create table public.later(id int)');
  for(const role of ['anon','authenticated','service_role']){
    for(const table of ['"Case test"','later']){
      const {rows:[row]}=await db.query("select has_table_privilege($1,$2,'TRUNCATE') t,has_table_privilege($1,$2,'SELECT') s",[role,'public.'+table]);
      assert.deepEqual(row,{t:role==='service_role',s:true});
    }
  }
  assert.deepEqual((await db.query(`select has_table_privilege('authenticated','separate.keep','TRUNCATE') other,
    exists(select from pg_policies where policyname='read_test') policy,
    (select id from public."Case test") id`)).rows,[{other:true,policy:true,id:1}]);
  console.log('PASS existing and future grants, repeat application, preserved rows, policy, service role and unrelated schema');
} finally {await db.close()}
