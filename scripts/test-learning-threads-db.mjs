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
  await db.exec(`create schema unipathway_identity;
  create function unipathway_identity.session_approved() returns boolean language sql as $$select current_setting('test.approved',true)='yes'$$;`);
  await db.exec(`create table unipathway_assessment_briefs(id uuid,tenant_id uuid,module_id uuid,lecturer_id uuid,status text);
  insert into unipathway_assessment_briefs values('${id(80)}','${centre}','${module}','${teacher}','published');
  create function can_study_uni_assessment(uuid) returns boolean language sql as $$select true$$;
  create function can_author_uni_assessment(uuid,uuid) returns boolean language sql as $$select true$$;`);
  await db.exec(read("../drizzle/migrations/0060_uni_learning_comments.sql"));
  const thread = (...args) => call("uni_learning_thread", ...args);
  await db.exec("set role anon");
  await deny(thread("practice", task, false));
  await db.exec("set role authenticated");
  await as(learner);
  await deny(thread("practice", task, false));
  await as(boss);
  await db.exec("set test.approved='yes'");
  await as(learner);
  await deny(db.exec("select * from uni_learning_comments"));
  await deny(thread("practice", task, true));
  await deny(thread("practice", task, false, peer));
  await deny(thread("practice", task, false, null, false, id(40), "    "));
  await thread("practice", task, false, null, true, id(41), "My reminder");
  await thread("practice", task, false, null, false, id(42), "Please explain");
  assert.equal(
    (
      await thread(
        "practice",
        task,
        false,
        null,
        false,
        id(42),
        "Please explain",
      )
    ).items.length,
    1,
  );
  await deny(thread("practice", task, false, null, false, id(42), "Changed"));
  await thread(
    "assignment",
    id(80),
    false,
    null,
    false,
    id(43),
    "Which chapter?",
  );
  await as(peer);
  await deny(thread("practice", task, false));
  await deny(thread("assignment", id(80), false, learner));
  await as(other);
  await deny(thread("assignment", id(80), true));
  await as(teacher);
  assert.equal(
    (await thread("practice", task, true, null, true)).items.length,
    0,
  );
  assert.equal((await thread("assignment", id(80), true)).roster.length, 1);
  await thread("practice", task, true, null, true, id(44), "Tutor only");
  await thread(
    "practice",
    task,
    true,
    null,
    false,
    id(45),
    "Try another example",
  );
  assert.equal(
    (await thread("assignment", id(80), true, learner)).items.length,
    1,
  );
  await thread(
    "assignment",
    id(80),
    true,
    learner,
    false,
    id(46),
    "Chapter two",
  );
  await as(learner);
  assert.equal((await thread("assignment", id(80), false)).items.length, 2);
  assert.equal((await thread("practice", task, false)).items.length, 2);
  assert.equal(
    (await thread("practice", task, false, null, true)).items[0].body,
    "My reminder",
  );
  await db.exec(
    "reset role;update unipathway_assessment_briefs set status='draft';set role authenticated",
  );
  await deny(thread("assignment", id(80), false));
  await db.exec(
    "reset role;update student_enrolments set status='ended';set role authenticated",
  );
  await deny(thread("practice", task, false));
  await as(teacher);
  await deny(thread("practice", task, true));
  console.log("Learning conversations passed with", tests, "negative checks");
} finally {
  await db.close();
}
