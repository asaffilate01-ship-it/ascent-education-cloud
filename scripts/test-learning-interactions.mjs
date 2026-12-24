import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const id = (n) => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
try {
  await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create schema unipathway_identity;
create function auth.uid() returns uuid language sql as $$select current_setting('test.actor')::uuid$$;
create function unipathway_identity.session_approved() returns boolean language sql as $$select current_setting('test.verified')='yes'$$;
create table profiles(user_id uuid,tenant_id uuid);
create table user_roles(user_id uuid,tenant_id uuid,role text);
create table uni_personal_books(centre uuid,author uuid,persona text,title text,primary key(centre,author,persona,title));
create table programmes(id uuid,tenant_id uuid,status text);
create table modules(id uuid,tenant_id uuid,programme_id uuid,lecturer_id uuid,status text);
create table unipathway_lessons(id uuid,module_id uuid,tenant_id uuid,revision int,status text);
create table student_enrolments(tenant_id uuid,student_id uuid,programme_id uuid,status text);
set test.verified='yes';`);
  await db.exec(
    readFileSync(
      new URL("./review/learning-interactions.sql", import.meta.url),
      "utf8",
    ),
  );
  for (const n of [1, 2, 3, 4, 5, 6]) {
    const role = n <= 2 ? "lecturer" : "student",
      t = id(n === 6 ? 91 : 90);
    await db.query("insert into profiles values ($1,$2)", [id(n), t]);
    await db.query("insert into user_roles values ($1,$2,$3)", [
      id(n),
      t,
      role,
    ]);
    await db.query(
      "insert into uni_personal_books values ($1,$2,$3,'Private')",
      [t, id(n), role],
    );
  }
  const actor = async (n) =>
    db.exec(
      "reset role;set test.actor='" + id(n) + "';set role authenticated;",
    );
  const check = async (role, action, data = {}, rev = 1) =>
    (
      await db.query("select uni_lesson_checks($1,$2,$3,$4,$5) as x", [
        id(88),
        rev,
        role,
        action,
        JSON.stringify(data),
      ])
    ).rows[0].x;
  const clip = async (action, key, role = "student", audio = null) =>
    (
      await db.query(
        "select uni_book_audio($1,'Private',$2,$3,'audio/webm',$4) as x",
        [role, action, key, audio],
      )
    ).rows[0].x;
  const q = {
    at: 3,
    question: "Select the correct answer",
    options: ["Monday", "Tuesday"],
    answer: 1,
    explanation: "The second day.",
  };
  await db.exec(`insert into programmes values ('${id(80)}','${id(90)}','active');
insert into modules values ('${id(81)}','${id(90)}','${id(80)}','${id(1)}','active');
insert into unipathway_lessons values ('${id(88)}','${id(81)}','${id(90)}',1,'published');
insert into student_enrolments values ('${id(90)}','${id(3)}','${id(80)}','active'),('${id(90)}','${id(4)}','${id(80)}','active');`);
  await actor(1);
  let { id: key } = await check("lecturer", "add", q);
  await assert.rejects(check("lecturer", "add", q));
  await assert.rejects(
    check("lecturer", "add", { ...q, at: 10, options: ["A", "a"] }),
  );
  await actor(2);
  await assert.rejects(check("lecturer", "add", q));
  await actor(3);
  await assert.rejects(check("lecturer", "list"));
  await assert.rejects(check("student", "add", q));
  for (const k of ["answer", "explanation", "correct"])
    assert.equal((await check("student", "list"))[0][k], undefined);
  let receipt = await check("student", "answer", { id: key, choice: 1 });
  assert.equal(receipt.correct, true);
  assert.deepEqual(
    await check("student", "answer", { id: key, choice: 0 }),
    receipt,
  );
  await assert.rejects(check("student", "list", {}, 2));
  const sample = Buffer.from(
    "1a45dfa3000000000000000000000000",
    "hex",
  ).toString("base64");
  await assert.rejects(clip("save", id(55), "student", "AAAA"));
  await clip("save", id(55), "student", sample);
  assert.equal((await clip("read", id(55))).audio, sample);
  await actor(4);
  assert.equal((await check("student", "list"))[0].correct, undefined);
  await assert.rejects(clip("read", id(55)));
  await assert.rejects(clip("delete", id(55)));
  for (const n of [5, 6]) {
    await actor(n);
    await assert.rejects(check("student", "list"));
    await assert.rejects(clip("read", id(55)));
  }
  await actor(1);
  assert.equal((await check("lecturer", "list"))[0].responses, 1);
  await actor(3);
  await db.exec("set test.verified='no'");
  await assert.rejects(clip("read", id(55)));
  await assert.rejects(check("student", "list"));
  await db.exec("set test.verified='yes'");
  await clip("delete", id(55));
  assert.equal((await clip("list", null)).length, 0);
  await assert.rejects(db.query("select * from uni_learning_private.checks"));
  await db.exec("reset role;set role anon");
  await assert.rejects(check("student", "list"));
  await assert.rejects(clip("list", null));
  console.log(
    "Verified notebook privacy, revocation, role boundaries, practice scoring, replay, revision and anonymous denial",
  );
} finally {
  await db.close();
}
