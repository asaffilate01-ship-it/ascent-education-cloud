// Rehearse the tracked journal against an isolated fixture at the previous revision.
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const cfg = { migrationsFolder: "drizzle/migrations" };
const list = readMigrationFiles(cfg);
const pos = list.findIndex((m) => m.folderMillis === 1798292624695);
assert.equal(pos, 98);
assert.equal(list[pos - 1].folderMillis, 1798234174931);
const rollback = readFileSync(
  "scripts/rollback/0098_disabled_omniqora_timetable_rollback.sql",
  "utf8",
);
const columns = async () =>
  (await db.query("select * from public.scheduled_lectures order by id")).rows;
const disabled = async () =>
  (await db.query("select to_regnamespace('uni_timetable') is null absent"))
    .rows[0].absent;
try {
  await db.exec(`create role authenticated;create role anon;create role service_role;
 create schema drizzle;create table drizzle.__drizzle_migrations(id serial primary key,hash text not null,created_at bigint);
 create table public.scheduled_lectures(id uuid primary key,room text);
 insert into public.scheduled_lectures values(gen_random_uuid(),'Class A');
 alter table public.scheduled_lectures enable row level security;
 create policy fixture on public.scheduled_lectures to authenticated using(true) with check(true);
 grant select,update on public.scheduled_lectures to authenticated;`);
  for (const m of list.slice(0, pos))
    await db.query(
      "insert into drizzle.__drizzle_migrations(hash,created_at) values($1,$2)",
      [m.hash, m.folderMillis],
    );
  const inventory=readFileSync('scripts/review/timetable-installation.sql','utf8');
  const check=async()=> (await db.query(inventory)).rows[0].installation;
  assert.equal(await check(),'awaiting_0098');
  const before = await columns();
  const local = drizzle(db);
  const install = () =>
    local.dialect.migrate(list.slice(0, pos + 1), local.session, cfg);
  if (list.length === pos + 1) await migrate(local, cfg);
  else await install();
  await install();
  assert.equal(
    (await db.query("select count(*)::int n from drizzle.__drizzle_migrations"))
      .rows[0].n,
    99,
  );
  assert.equal(
    (
      await db.query(
        "select hash from drizzle.__drizzle_migrations order by id desc limit 1",
      )
    ).rows[0].hash,
    list[pos].hash,
  );
  assert.deepEqual(await columns(), before);
  assert.equal(
    (await db.query("select count(*)::int n from uni_timetable.binding"))
      .rows[0].n,
    0,
  );
  assert.equal(await check(),'installed_check_bindings');
  await db.exec('begin; drop policy uni_managed_creation on public.scheduled_lectures');
  assert.equal(await check(),'investigate');
  await db.exec('rollback;begin; grant execute on function public.uni_timetable_exchange(uuid,uuid,uuid,uuid,uuid,text,jsonb) to anon');
  assert.equal(await check(),'investigate');
  await db.exec('rollback');
  await db.exec("begin;set local role authenticated");
  assert.equal(
    (
      await db.query(
        "update scheduled_lectures set room='Class B' returning id",
      )
    ).rows.length,
    1,
  );
  await db.exec("rollback;begin");
  await db.exec(rollback);
  assert.equal(await disabled(), true);
  assert.deepEqual(await columns(), before);
  await db.exec("rollback");
  assert.equal(await disabled(), false);
  await db.exec(
    `insert into uni_timetable.binding values(gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),false,now(),sha256('test'::bytea),gen_random_uuid(),gen_random_uuid())`,
  );
  await assert.rejects(db.exec(rollback), /records exist/);
  assert.equal(
    (await db.query("select count(*)::int n from uni_timetable.binding"))
      .rows[0].n,
    1,
  );
  assert.deepEqual(await columns(), before);
  console.log(
    "0097 → 0098, idempotence, existing access, empty rollback and refusal with retained data passed",
  );
} finally {
  await db.close();
}
