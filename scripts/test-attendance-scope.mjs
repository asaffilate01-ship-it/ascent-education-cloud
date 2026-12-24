import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const db = new PGlite();
try {
  await db.exec(`
 create role authenticated;
 create schema auth;
 grant usage on schema auth to authenticated;
 create type app_role as enum('student','lecturer','centre_director','programme_leader','superadmin','employer_partner');
 create function auth.uid() returns int language sql as $$select current_setting('fixture.actor')::int$$;
 create function get_user_tenant_id(int) returns int language sql as $$select 1$$;
 create function has_role(int,app_role) returns boolean language sql as $$select current_setting('fixture.persona')=$2::text$$;
 create table modules(id int,tenant_id int,lecturer_id int);
 create table attendance_records(id int,tenant_id int,module_id int,student_id int);
 insert into modules values(1,1,10),(2,1,11),(3,2,10),(4,1,null);
 insert into attendance_records values(1,1,1,21),(2,1,2,22),(3,2,3,21),(4,1,4,21),(5,1,null,22);
 alter table attendance_records enable row level security;
 create policy baseline on attendance_records for select to authenticated using (
  student_id=auth.uid() or (tenant_id=get_user_tenant_id(auth.uid()) and current_setting('fixture.persona') in ('lecturer','centre_director','programme_leader','superadmin')));
 grant select on modules, attendance_records to authenticated;`);
  const visible = async (actor, role) => {
    await db.exec(
      `reset role;set fixture.actor='${actor}';set fixture.persona='${role}';set role authenticated`,
    );
    return (
      await db.query("select id from attendance_records order by id")
    ).rows.map((r) => r.id);
  };
  assert.deepEqual(await visible(10, "lecturer"), [1, 2, 4, 5]);
  await db.exec("reset role");
  await db.exec(
    readFileSync(
      new URL("./review/attendance-scope.sql", import.meta.url),
      "utf8",
    ),
  );
  assert.deepEqual(await visible(10, "lecturer"), [1]);
  assert.deepEqual(await visible(11, "lecturer"), [2]);
  assert.deepEqual(await visible(12, "lecturer"), []);
  assert.deepEqual(await visible(21, "student"), [1, 4]);
  assert.deepEqual(await visible(22, "student"), [2, 5]);
  assert.deepEqual(await visible(10, "employer_partner"), []);
  for (const role of ["superadmin", "centre_director", "programme_leader"])
    assert.deepEqual(await visible(30, role), [1, 2, 4, 5]);
  await assert.rejects(db.exec("update attendance_records set student_id=0"));
  await db.exec("reset role;update modules set lecturer_id=11 where id=1");
  assert.deepEqual(await visible(10, "lecturer"), []);
  console.log(
    "Attendance isolation passed for six roles, reassignment, two centres and denied writes.",
  );
} finally {
  await db.close();
}
