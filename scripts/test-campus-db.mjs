import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite(),
  id = (n) => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
const [
  learner,
  peer,
  teacher,
  other,
  boss,
  centre,
  away,
  task,
  plan,
  module,
  course,
  device,
] = Array.from({ length: 12 }, (_, i) => id(i + 1));
const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const legacy = read(
  "../supabase/migrations/20261026075353_tuition_live_workflows.sql",
);
let tests = 0;
async function deny(action) {
  await assert.rejects(action);
  tests++;
}
const as = async (u) => db.query("select set_config('test.uid',$1,false)", [u]);
const call = async (name, ...args) =>
  (
    await db.query(
      "select public." +
        name +
        "(" +
        args.map((_, i) => "$" + (i + 1)).join(",") +
        ") result",
      args,
    )
  ).rows[0].result;
try {
  await db.exec(`create role authenticated;create role anon;create role service_role;create role probe;create schema auth;
create function auth.uid() returns uuid language sql as $$select current_setting('test.uid',true)::uuid$$;
create table profiles(user_id uuid,tenant_id uuid,full_name text);
create table user_roles(user_id uuid,tenant_id uuid,role text);
create table modules(id uuid,tenant_id uuid,programme_id uuid,lecturer_id uuid);
create table student_enrolments(student_id uuid,programme_id uuid,tenant_id uuid,status text);
create table unipathway_learning_plans(id uuid,student_id uuid,module_id uuid);
create table unipathway_learning_tasks(id uuid primary key,plan_id uuid);
create table unipathway_learning_attempts(id uuid primary key,task_id uuid,response text,help_requested boolean,outcome text);
create table uni_classroom_devices(id uuid primary key,tenant_id uuid,asset_tag text,label text,kind text,condition text,lifecycle text);
create function can_view_unipathway_module(uuid) returns boolean language sql as $$select true$$;
create function can_manage_unipathway_module(uuid) returns boolean language sql as $$select true$$;
insert into modules values('${module}','${centre}','${course}','${teacher}');
insert into student_enrolments values('${learner}','${course}','${centre}','active');
insert into unipathway_learning_plans values('${plan}','${learner}','${module}');
insert into unipathway_learning_tasks values('${task}','${plan}');
insert into uni_classroom_devices values('${device}','${centre}','LOAN-1','Test','computer','working','active');
${legacy.slice(legacy.indexOf("CREATE FUNCTION public.submit_unipathway_learning_attempt"), legacy.indexOf("CREATE FUNCTION public.review_unipathway_learning_attempt"))}
`);
  for (const [u, c, role] of [
    [learner, centre, "student"],
    [peer, centre, "student"],
    [teacher, centre, "lecturer"],
    [other, away, "centre_director"],
    [boss, centre, "centre_director"],
  ]) {
    await db.query("insert into profiles values($1,$2,'Test')", [u, c]);
    await db.query("insert into user_roles values($1,$2,$3)", [u, c, role]);
  }
  await db.exec(read("../drizzle/migrations/0058_uni_notebook_and_campus.sql"));
  await db.exec(
    `insert into uni_link_sample(centre,link,latency_ms,loss) values('${centre}','StormFiber',32,0)`,
  );
  await db.exec(`create schema unipathway_identity;
  create function unipathway_identity.session_approved() returns boolean language sql as $$select current_setting('test.approved',true)='yes'$$;`);
  await db.exec(
    read("../drizzle/migrations/0059_uni_notebook_campus_session_guard.sql"),
  );
  const note = (...args) => call("uni_notebook", task, ...args),
    desk = (...args) => call("uni_campus", ...args);
  const pages = JSON.stringify([
    {
      paper: "Grid",
      text: "hello",
      ink: [{ color: "red", points: "10,10 12,12" }],
    },
  ]);
  await db.exec("set role anon");
  await deny(note("read"));
  await db.exec("set role authenticated");
  await as(learner);
  await deny(note("read"));
  await as(boss);
  await deny(desk("view"));
  await db.exec("set test.approved='yes'");
  await as(learner);
  assert.equal((await note("read")).revision, 0);
  await deny(db.exec("select * from uni_ink"));
  await deny(note("save", 0, "[{}]"));
  await deny(note("save", 0, pages.replace("10,10", "<bad>")));
  assert.equal((await note("save", 0, pages)).revision, 1);
  await deny(note("save", 0, pages));
  const { attempt } = await note("submit", 1);
  assert.ok(attempt);
  await deny(note("submit", 1));
  await note("save", 1, pages.replace("hello", "changed"));
  await deny(desk("view"));
  await as(peer);
  await deny(note("read"));
  await deny(note("snapshot", null, null, attempt));
  await as(teacher);
  await deny(note("read"));
  await deny(note("save", 2, pages));
  assert.equal(
    (await note("snapshot", null, null, attempt)).pages[0].text,
    "hello",
  );
  await as(other);
  assert.equal((await desk("view")).devices.length, 0);
  assert.equal((await desk("view")).links.length, 0);
  const due = new Date(Date.now() + 3600000).toISOString();
  await deny(desk("issue", device, learner, null, due));
  await as(boss);
  await deny(desk("issue", device, peer, null, due));
  assert.equal((await desk("view")).links[0].latency_ms, 32);
  await desk("issue", device, learner, null, due);
  await deny(desk("issue", device, learner, null, due));
  const loan = (await desk("view")).devices[0].loan;
  await deny(desk("clear", device, null, loan));
  await desk("return", device, null, loan);
  await deny(desk("issue", device, learner, null, due));
  await desk("clear", device, null, loan);
  assert.equal((await desk("view")).devices[0].loan, null);
  await db.exec(
    "reset role;update student_enrolments set status='ended';set role authenticated",
  );
  await as(learner);
  await deny(note("read"));
  await as(teacher);
  await deny(note("snapshot", null, null, attempt));
  await db.exec("reset role");
  await db.exec(
    `insert into uni_probe_principal values('probe','${centre}'); grant execute on function uni_report_link(text,integer,integer) to probe;set session authorization probe;`,
  );
  await call("uni_report_link", "PTCL Flash Fiber", 32, 0);
  await deny(call("uni_report_link", "Other", 0, 0));
  console.log("Campus workflows passed with", tests, "negative checks");
} finally {
  await db.close();
}
