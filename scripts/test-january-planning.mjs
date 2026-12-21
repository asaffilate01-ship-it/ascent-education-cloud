import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { readFileSync as read } from "node:fs";
const db = new PGlite();
const id = (n) => "11111111-1111-4111-8111-11111111111" + n;
const sql = async (s) =>
  (await db.query("select " + s + " as value")).rows[0].value;
const actor = (n) =>
  db.exec("set role authenticated;set test.actor='" + id(n) + "'");
const plan = (role, action = "list", payload = {}) =>
  sql(
    "public.january_planner('" +
      role +
      "','" +
      action +
      "','" +
      JSON.stringify(payload) +
      "')",
  );
const parent = (action, p) => plan("parent_guardian", action, p);
const staff = (action, p) => plan("admissions_admin", action, p);
const search = (p = {}) =>
  sql(
    "public.january_tutor_search('',0,'" +
      JSON.stringify({ unit: "tuition", ...p }) +
      "')",
  );
try {
  await db.exec(
    read("scripts/hosted-install-test.sql", "utf8")
      .split("\\ir activation")[0]
      .replace("current_database() <> 'academy_rehearsal'", "false"),
  );
  await db.exec(`alter table public.tenants rename column name to slug;alter table public.profiles add column email text;
create or replace function auth.uid() returns uuid language sql stable as $$select current_setting('test.actor',true)::uuid$$;
create schema unipathway_identity;
create function unipathway_identity.session_approved() returns boolean language sql stable as $$select current_setting('test.allowed',true)='yes'$$;
create function public.unipathway_institutional_access() returns boolean language sql stable as $$select unipathway_identity.session_approved()$$;
set test.allowed='yes';insert into public.tenants values ('${id(1)}','unipathway','active'),('${id(2)}','other','active');`);
  for (const name of ["school-trials", "tutor-intake"])
    await db.exec(read("scripts/activation/" + name + ".sql", "utf8"));
  const planner=read("drizzle/migrations/0068_january_family_and_tutor_planning.sql","utf8");
  assert.equal(planner,read("scripts/activation/january-planning.sql","utf8"));
  await db.exec(planner);
  for (const [i, role] of [
    "parent_guardian",
    "parent_guardian",
    "admissions_admin",
    "centre_director",
    "superadmin",
    "hr_officer",
    "admissions_admin",
    "student",
  ].entries()) {
    const centre = id(i === 6 ? 2 : 1);
    await db.exec(`insert into public.profiles values ('${id(i)}','${centre}','Test','family@example.invalid');
 insert into public.user_roles values ('${id(i)}',${i === 4 ? "null" : "'" + centre + "'"},'${role}');`);
  }
  for (const n of [8, 9])
    await sql(
      `public.save_tutor_intake('${id(n)}',repeat('a',64),jsonb_build_object('name','Test','phone','0000000','whatsapp','0000000','email','test@example.invalid','consent','yes','cv',repeat('example',30),'skills',array['Labs'],'subjects',array['Physics'],'modes',array['Online'],'slots',array['Tuesday'],'city','Jhelum','years','4.5','tuition','900'))`,
    );
  await db.exec("set role anon");
  await assert.rejects(parent());
  await actor(0);
  await assert.rejects(db.query("select * from january_planning.learners"));
  await assert.rejects(staff());
  await parent("add", { name: "A" });
  const { learners } = await parent("add", { name: "B" });
  assert.equal(learners.length, 2);
  await assert.rejects(parent("add", { name: "a" }));
  const req = {
    learner: learners[0].id,
    course: "pk9",
    kind: "Trial",
    mode: "centre",
    preference: "Tuesday",
    consent: true,
  };
  for (const patch of [
    { consent: false },
    { mode: "invalid" },
    { course: "unknown" },
    { kind: "Reserved" },
    { learner: id(8) },
  ])
    await assert.rejects(parent("request", { ...req, ...patch }));
  const first = (await parent("request", req)).items[0];
  await assert.rejects(parent("request", req));
  assert.equal(
    (
      await parent("request", {
        ...req,
        learner: learners[1].id,
        mode: "hybrid",
      })
    ).items.length,
    2,
  );
  await actor(1);
  assert.deepEqual((await parent()).items, []);
  await assert.rejects(parent("request", req));
  await assert.rejects(parent("withdraw", { id: first.id }));
  await actor(2);
  const notes = (n, body = "null") =>
    sql("public.january_tutor_notes('" + id(n) + "'," + body + ")");
  await assert.rejects(notes(8));
  await assert.rejects(search());
  assert.equal((await staff()).items[0].email, "family@example.invalid");
  const change = { id: first.id, before: "Requested", next: "Reviewing" };
  await staff("update", change);
  await assert.rejects(staff("update", change));
  await assert.rejects(
    staff("update", { ...change, before: "Reviewing", next: "Reserved" }),
  );
  await actor(6);
  await assert.rejects(staff());
  await actor(4);
  assert.deepEqual(await plan("superadmin"), { requests: 1, candidates: 2 });
  await assert.rejects(staff());
  await assert.rejects(search());
  await actor(5);
  await assert.rejects(notes(7));
  assert.equal((await notes(8, "'Interview'")).notes.length, 1);
  assert.deepEqual((await notes(9)).notes, []);
  await assert.rejects(staff());
  const matches = await search({
    skill: "lab",
    slot: "Tuesday",
    city: "jhelum",
    years: "4",
    mode: "Online",
    subject: "Physics",
    min: "800",
    max: "900",
  });
  assert.equal(matches.items.length, 2);
  assert.ok(matches.items.every((x) => x.related && !x.form));
  for (const no of [
    { years: "5" },
    { min: "901" },
    { max: "899" },
    { mode: "Hybrid" },
    { slot: "Thursday" },
    { subject: "Maths" },
    { city: "Lahore" },
    { skill: "xyz" },
    { state: "Closed" },
  ])
    assert.equal((await search(no)).items.length, 0);
  await actor(3);
  assert.equal((await notes(8)).notes[0].body, "Interview");
  assert.equal((await plan("centre_director")).items.length, 2);
  await actor(0);
  await parent("withdraw", { id: first.id });
  assert.ok(
    (
      await parent("request", {
        ...req,
        kind: "Admissions",
        preference: "Ask about the syllabus",
      })
    ).items.some((row) => row.kind === "Admissions"),
  );
  await db.exec("set test.allowed='no'");
  await assert.rejects(parent());
  await db.exec("reset role");
  assert.equal(
    await sql("(select count(*)::int from school_trials.bookings)"),
    0,
  );
  assert.equal(await sql("(select count(*)::int from school_trials.site)"), 0);
  console.log(
    "Passed sibling requests, access isolation, transitions, owner totals, tutor matching, duplicates and zero bookings.",
  );
} finally {
  await db.close();
}
