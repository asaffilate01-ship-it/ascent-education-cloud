import {PGlite} from '@electric-sql/pglite'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const db=new PGlite()
const sql=await readFile(new URL('./activation/register-school-trials.sql',import.meta.url),'utf8')
await db.exec(`create schema school_trials;create table school_trials.site(singleton boolean primary key default true,tenant uuid);
create table school_trials.highlights(id int);create table school_trials.sessions(id int);
create table public.tenants(id uuid default gen_random_uuid(),slug text,status text);
create table public.school_tuition_tracks(tenant_id uuid,active boolean,launch_phase int);
insert into tenants(slug,status) values('unipathway','active');`)
await assert.rejects(db.exec(sql))
await db.exec('insert into school_tuition_tracks select id,true,1 from tenants;insert into school_trials.sessions values(1)')
await assert.rejects(db.exec(sql))
await db.exec('truncate school_trials.sessions;insert into school_trials.highlights values(1)')
await assert.rejects(db.exec(sql))
await db.exec('truncate school_trials.highlights;insert into school_trials.site(tenant) values(gen_random_uuid())')
await assert.rejects(db.exec(sql))
await db.exec('truncate school_trials.site')
await db.exec(sql);await db.exec(sql)
assert.equal((await db.query('select * from school_trials.site join tenants on tenant=id')).rows.length,1)
await db.close()
console.log('registration refusal, correct tenant and replay passed')
