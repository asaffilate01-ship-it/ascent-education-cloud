import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const db = new PGlite();
try {
  await db.exec(
    readFileSync('scripts/hosted-install-test.sql', 'utf8')
      .split('\\ir activation')[0]
      .replace("current_database() <> 'academy_rehearsal'", 'false'),
  );
  await db.exec(`create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.actor',true),'')::uuid $$;
create function public.unipathway_institutional_access() returns boolean language sql stable as $$select current_setting('test.access',true)='yes'$$;`);
  await db.exec(readFileSync('scripts/activation/school-trials.sql', 'utf8'));
  const id = (n) => '11111111-1111-4111-8111-11111111111' + n;
  await db.exec(`insert into public.tenants values ('${id(1)}','test','active'),('${id(2)}','other','active');
insert into school_trials.site(tenant) values ('${id(1)}');set test.access='yes';`);
  for (const n of [1, 2, 3, 4]) {
    const tenant = id(n === 4 ? 2 : 1);
    await db.exec(
      `insert into public.profiles values ('${id(n)}','${tenant}','test'); insert into public.user_roles values ('${id(n)}','${tenant}','${['', 'admissions_admin', 'parent_guardian', 'student', 'admissions_admin'][n]}')`,
    );
  }
  const actor = async (n) =>
    db.exec(`set role authenticated;set test.actor='${id(n)}'`);
  const publish = () =>
    db.query(
      "select public.school_trial_change('publish',null,'ics','online',date_trunc('day',now())+interval '2 days 6 hours',1,'Test','Synthetic tutor') id",
    );
  const listing = async () =>
    (await db.query("select * from public.school_trial_times('ics','online')"))
      .rows;
  await actor(4);
  await assert.rejects(publish);
  await actor(2);
  await assert.rejects(publish);
  await actor(1);
  const slot = (await publish()).rows[0].id;
  const change = (action) =>
    db.query('select public.school_trial_change($1,$2)', [action, slot]);
  await db.exec("set role anon;set test.actor=''");
  await assert.rejects(() => change('reserve'));
  await assert.rejects(() => db.query('select * from school_trials.bookings'));
  assert.equal((await listing())[0].available, 1);
  await actor(2);
  await change('reserve');
  await change('reserve');
  assert.equal((await listing())[0].mine, true);
  const agenda = async (staff = false) =>
    (await db.query('select * from public.school_trial_agenda($1)', [staff]))
      .rows;
  assert.equal((await agenda())[0].holder, null);
  await assert.rejects(() => agenda(true));
  await actor(1);
  assert.equal((await agenda(true))[0].holder, 'test');
  await actor(4);
  await assert.rejects(() => agenda(true));
  await actor(3);
  assert.deepEqual(await agenda(), []);
  await actor(3);
  assert.equal((await listing())[0].mine, false);
  await assert.rejects(() => change('reserve'));
  await assert.rejects(() => change('cancel'));
  await actor(1);
  await assert.rejects(() => change('withdraw'));
  await actor(2);
  await change('cancel');
  await actor(3);
  await db.exec("set test.access='no'");
  await assert.rejects(() => change('reserve'));
  await db.exec("set test.access='yes'");
  await change('reserve');
  await change('cancel');
  await actor(1);
  await change('withdraw');
  assert.equal((await listing()).length, 0);
  await db.exec(`reset role;insert into school_trials.highlights(tenant,category,excerpt,evidence_reference,consent_reference,author,reviewer,approved_at,expires_at)
 values ('${id(1)}','Learning achievement','Synthetic example for isolated test','private','private','${id(1)}','${id(2)}',now()-interval '1 day',now()+interval '1 day'); set role anon;`);
  const highlights = async () =>
    (await db.query('select * from public.school_highlights()')).rows;
  assert.deepEqual(await highlights(), [
    {
      category: 'Learning achievement',
      excerpt: 'Synthetic example for isolated test',
    },
  ]);
  await db.exec(
    'reset role; update school_trials.highlights set withdrawn_at=now(); set role anon',
  );
  assert.deepEqual(await highlights(), []);
  console.log(
    'Trial grants, isolation, booking capacity, revocation, cancellation and withdrawal passed',
  );
} finally {
  await db.close();
}
