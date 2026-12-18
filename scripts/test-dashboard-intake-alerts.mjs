import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const db = new PGlite();
const [centre, other, director, admin, hr, student, outsider, app, reference] =
  Array.from({ length: 9 }, () => crypto.randomUUID());
await db.exec(`
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth;
create function auth.uid() returns uuid language sql as $$ select current_setting('test.actor')::uuid $$;
create schema unipathway_identity;
grant usage on schema unipathway_identity to authenticated;
create table unipathway_identity.approved_accounts(user_id uuid,approved_email text);
insert into unipathway_identity.approved_accounts values ('${admin}','admin@unipathway.pk');
create function unipathway_identity.account_approved(uuid) returns boolean language sql as $$ select $1<>'${student}'::uuid $$;
create function unipathway_identity.session_approved() returns boolean language sql as $$ select current_setting('test.approved')::boolean and unipathway_identity.account_approved(auth.uid()) $$;
create table public.tenants(id uuid primary key,slug text,status text);
insert into tenants values ('${centre}','unipathway','active'),('${other}','other','active');
create table profiles(user_id uuid,tenant_id uuid);
create table user_roles(user_id uuid,tenant_id uuid,role text);
create table public.notifications(user_id uuid,tenant_id uuid,title text,message text,type text);
create table public.applications(id uuid primary key,tenant_id uuid);
insert into applications values('${app}','${centre}');
alter table applications enable row level security;
create policy baseline on applications for select to authenticated using(true);
grant select on applications to authenticated;
create schema tutor_intake;
create table tutor_intake.applications(tenant uuid);
set test.approved='true';
`);
for (const [id, role, tenant] of [
  [director, 'centre_director', centre],
  [director, 'admissions_admin', centre],
  [admin, 'admissions_admin', centre],
  [student, 'student', centre],
  [student, 'admissions_admin', centre],
  [hr, 'hr_officer', centre],
  [outsider, 'centre_director', other],
]) {
  await db.query('insert into user_roles values ($1,$2,$3)', [
    id,
    tenant,
    role,
  ]);
}
await db.exec(
  'insert into profiles select distinct user_id,tenant_id from user_roles',
);
for (const name of [
  'unipathway-enquiry-quota-forward',
  'unipathway-public-message-routing-forward',
])
  await db.exec(readFileSync('scripts/activation/' + name + '.sql', 'utf8'));
await db.exec(
  readFileSync('drizzle/migrations/0053_dashboard_intake_alerts.sql', 'utf8'),
);
await db.query(
  "insert into unipathway_messages.intake(request_id,tenant_id,channel,payload,application_id) values($1,$2,'admissions','{}',$3)",
  [reference, centre, app],
);
const recipients = async () =>
  (await db.query('select user_id from notifications')).rows
    .map((r) => r.user_id)
    .sort();
assert.deepEqual(await recipients(), [director, admin].sort());
await db.exec(
  `truncate notifications;insert into tutor_intake.applications values ('${centre}');`,
);
assert.deepEqual(await recipients(), [director, hr].sort());
async function status(
  actor,
  tenant = centre,
  role = 'authenticated',
  pending = false,
) {
  await db.exec(`set test.actor='${actor}';set role ${role}`);
  try {
    return (
      await db.query('select * from public.admissions_email_status($1,$2,0)', [
        tenant,
        pending,
      ])
    ).rows;
  } finally {
    await db.exec('reset role');
  }
}
for (const id of [student, outsider, hr])
  await assert.rejects(() => status(id), /Access denied/);
await assert.rejects(() => status(admin, other), /Access denied/);
await assert.rejects(() => status(admin, centre, 'anon'), /permission denied/);
await db.exec("set test.approved='false'");
await assert.rejects(() => status(admin), /Access denied/);
await db.exec("set test.approved='true'");
assert.equal((await status(admin, centre, 'authenticated', true)).length, 1);
await db.exec(
  "update unipathway_messages.intake set team_email_id='a',receipt_email_id='b'",
);
assert.equal((await status(admin, centre, 'authenticated', true)).length, 0);
const [row] = await status(director);
assert.deepEqual(Object.keys(row).sort(), [
  'family_accepted',
  'received',
  'reference',
  'staff_accepted',
]);
assert.equal(row.reference, reference);
assert.ok(row.staff_accepted && row.family_accepted);
async function applicationCount(actor, verified) {
  await db.exec(
    `set test.actor='${actor}';set test.approved='${verified}';set role authenticated`,
  );
  try {
    return (await db.query('select id from applications')).rows.length;
  } finally {
    await db.exec('reset role');
  }
}
assert.equal(await applicationCount(admin, false), 0);
assert.equal(await applicationCount(admin, true), 1);
assert.equal(await applicationCount(director, false), 1);
await db.close();
console.log(
  'Passed admissions and tutor staff alerts, dual membership, email state, role, session and centre isolation',
);
