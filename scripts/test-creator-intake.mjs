import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
const brand = "unipathway",
  sf = brand === "skillfinch",
  td = brand === "traindirekt";
const source = process.argv[2];
const db = new PGlite();
const read = (path) => readFileSync(path, "utf8");
const actor = randomUUID(),
  target = randomUUID(),
  tenant = randomUUID(),
  event = randomUUID(),
  course = randomUUID();
const x = {
  title: "Building a record",
  objective: "Review sources",
  explanation: "Compare draft and released records",
  workedExample: "Check the version",
  activity: "Inspect a sample",
  lab: "Trace a record",
  quiz: "Which version?",
  homework: "Explain the difference",
  revision: "What changed?",
  reading: "Source register",
  slides: Array.from({ length: 6 }, (_, i) => ({
    title: "Slide " + i,
    body: "Read the example",
    support: "Review",
  })),
};
const payload = source
  ? JSON.parse(read(source))
  : { title: "Synthetic class", version: "v1", classes: [x] };
const args = {
  role: "centre_director",
  institution: brand,
  target,
  event,
  revision: 1,
  ordinal: 1,
  confirmed: true,
};
const rpc = async (action, other = {}) =>
  (
    await db.query("select public.oq_review_course($1) result", [
      JSON.stringify({ ...args, action, ...other }),
    ])
  ).rows[0].result;
const native = td
  ? "td_units"
  : sf
    ? "course_learning_units"
    : "uni_course_drafts";
try {
  await db.exec(`
create role anon;create role authenticated;create role service_role;
create schema auth;create schema unipathway_identity;
create function auth.uid() returns uuid language sql as $$select current_setting('test.actor')::uuid$$;
create function unipathway_identity.session_approved() returns boolean language sql as $$select current_setting('test.ok')='yes'$$;
create table tenants(id uuid primary key,slug text,status text);
create table profiles(user_id uuid primary key,tenant_id uuid);
create table user_roles(user_id uuid,tenant_id uuid,role text);
create table modules(id uuid primary key,tenant_id uuid,title text,code text);
create function get_user_tenant_id(uuid) returns uuid language sql as $$select tenant_id from public.profiles where user_id=$1$$;
create function can_manage_unipathway_module(uuid) returns boolean language sql as $$select true$$;
insert into tenants values('${tenant}','${brand}','active');
insert into profiles values('${actor}','${tenant}');
insert into user_roles values('${actor}','${tenant}','centre_director');
insert into modules values('${target}','${tenant}','Example','EX');
set test.actor='${actor}';set test.ok='yes';
`);
  await db.exec(read("drizzle/migrations/0064_uni_course_studio.sql"));
  await db.exec(read("drizzle/migrations/0090_omniqora_lms_receiver.sql"));
  await db.exec(read("scripts/review/creator.sql"));
  const key = "b".repeat(64);
  await db.exec(`insert into oq_inbox.binding values('${brand}',encode(sha256(convert_to('${key}','UTF8')),'hex'),true);
set request.headers='{"x-oq-delivery":"${key}"}';set role anon;`);
  const send = async (revision, content, id = event) =>
    db.query("select public.oq_stage_v1($1)", [
      JSON.stringify({ id, course, revision, content, institution: brand }),
    ]);
  await assert.rejects(rpc("list"));
  await assert.rejects(send(1, { ...payload, answer: "forbidden" }));
  await send(1, payload);
  await send(1, payload);
  await db.exec("set role authenticated");
  await assert.rejects(db.query("select * from oq_inbox.drafts"));
  await assert.rejects(db.query("select * from oq_inbox.copies"));
  await assert.rejects(rpc("read", { target: randomUUID() }));
  await assert.rejects(rpc("read", { institution: "another" }));
  await assert.rejects(rpc("read", { ordinal: 0 }));
  await assert.rejects(rpc("copy", { confirmed: false }));
  await db.exec(`set test.actor='${randomUUID()}'`);
  await assert.rejects(rpc("list"));
  await db.exec(`set test.actor='${actor}'`);
  if (!sf) {
    await db.exec("set test.ok='no'");
    await assert.rejects(rpc("list"));
    await db.exec("set test.ok='yes'");
    await db.exec(
      "reset role;update tenants set slug='other';set role authenticated",
    );
    await assert.rejects(rpc("list"));
    await db.exec(
      `reset role;update tenants set slug='${brand}';set role authenticated`,
    );
  } else {
    await db.exec(
      "reset role;update platform_roles set role='quality_admin';set role authenticated",
    );
    await assert.rejects(rpc("copy"));
    await db.exec(
      "reset role;update platform_roles set role='content_admin';set role authenticated",
    );
  }
  assert.equal((await rpc("list"))[0].copied, 0);
  for (let i = 0; i < payload.classes.length; i++) {
    const params = { ordinal: i + 1 };
    assert.deepEqual((await rpc("read", params)).lesson, payload.classes[i]);
    const receipt = await rpc("copy", params);
    assert.deepEqual(await rpc("copy", params), receipt);
    assert.equal((await rpc("read", params)).draft, receipt.draft);
  }
  assert.equal((await rpc("list"))[0].copied, payload.classes.length);
  await db.exec("reset role");
  assert.equal(
    (
      await db.query(
        "select count(*)::int n from " +
          native +
          " where " +
          (td
            ? "released_at is null"
            : sf
              ? "learner_content ? 'body'"
              : "stage='Draft'"),
      )
    ).rows[0].n,
    payload.classes.length,
  );
  await db.exec("set role anon");
  const second = randomUUID();
  await send(
    2,
    { ...payload, classes: [{ ...x, privateKey: "do not show" }] },
    second,
  );
  await db.exec("set role authenticated");
  await assert.rejects(rpc("copy"));
  await assert.rejects(rpc("read", { event: second, revision: 2 }));
  console.log(
    brand,
    payload.classes.length,
    "classes verified privately with replay, permissions and stale revision tests.",
  );
} finally {
  await db.close();
}
