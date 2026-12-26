import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const db=new PGlite();
const a='00000000-0000-4000-8000-000000000001', b='00000000-0000-4000-8000-000000000002';
const outbox=readFileSync('drizzle/migrations/0049_dashboard_review_and_setup.sql','utf8')
 .match(/create table if not exists public.omniqora_event_outbox[^;]+;/i)[0];
const worker=readFileSync('scripts/activation/education-worker-contracts.sql','utf8');
const rows=async()=> (await db.query('select * from omniqora_event_outbox')).rows;
try {
 await db.exec(`create role authenticated;create role anon;create role service_role;
 create table tenants(id uuid primary key);insert into tenants values('${a}'),('${b}');
 create table scheduled_lectures(id uuid primary key,tenant_id uuid,room text);
 ${outbox}
 alter table omniqora_event_outbox add column processed_at timestamptz;
 ${worker.slice(worker.indexOf('CREATE TABLE public.uni_factory_delivery_gate'),worker.indexOf('GRANT EXECUTE ON FUNCTION public.claim_factory_events'))}`);
 await db.exec(readFileSync('scripts/activation/schedule-notifications.sql','utf8'));
 await db.exec(`insert into scheduled_lectures values('${a}','${a}','Private'),('${b}','${b}','Private');
 insert into uni_schedule_notice_gate values('${a}',true,'SYNTHETIC');
 update scheduled_lectures set room='Room A';`);
 assert.equal((await rows()).length,0);
 await db.exec(`insert into uni_factory_delivery_gate values('${a}',true,now(),'SYNTHETIC');
 update scheduled_lectures set room=room;`);await db.exec(`
 begin;update scheduled_lectures set room='Cancelled';rollback;`);
 assert.equal((await rows()).length,0);
 await db.exec("update scheduled_lectures set room='Secret';update scheduled_lectures set room='Secret 2';delete from scheduled_lectures");
 const events=await rows();
 assert.equal(events.length,3);
 assert.equal(new Set(events.map(e=>e.source_id)).size,3);
 assert.ok(events.every(e=>e.tenant_id===a&&e.event_type==='timetable.changed'&&!e.student_id&&!e.processed_at));
 assert.ok(!JSON.stringify(events).includes('Secret'));
 const claim=()=>db.query(`select id from claim_factory_events('${a}',5)`);
 assert.equal((await claim()).rows.length,0);
 await db.exec('update omniqora_event_outbox set processed_at=now()');
 assert.equal((await claim()).rows.length,3);
 assert.equal((await claim()).rows.length,0);
 await db.exec('set role authenticated');
 await assert.rejects(db.query('select * from uni_schedule_changes'),/permission denied/);
 console.log('Schedule gate, rollback, tenant isolation, revisions, metadata, leases and private journal passed');
} finally {await db.close()}
