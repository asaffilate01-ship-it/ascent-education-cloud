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
create schema unipathway_identity;
create function unipathway_identity.session_approved() returns boolean language sql stable as $$ select current_setting('test.allowed',true)='yes' $$;
alter table public.tenants rename column name to slug;`);
  await db.exec(readFileSync('scripts/activation/tutor-intake.sql', 'utf8'));
  const id = (n) => '11111111-1111-4111-8111-11111111111' + n;
  const run = async (sql) => (await db.query(sql)).rows[0]?.x;
  const view = "select public.review_tutor_intake('" + id(5) + "') as x";
  const save = (n) =>
    "select public.save_tutor_intake('" +
    id(n) +
    "',repeat('a',64),jsonb_build_object('name','Synthetic','phone','0000000','whatsapp','0000000','email','test@example.invalid','consent','yes','cv',repeat('example',30),'skills',array['Labs'],'subjects',array['Physics'],'modes',array['Online'],'slots',array['Tuesday'])) as x";
  await db.exec(
    `insert into public.tenants values ('${id(1)}','unipathway','active'),('${id(2)}','test','active');`,
  );
  for (const [n, role] of [
    '',
    'hr_officer',
    'centre_director',
    'lecturer',
    'hr_officer',
  ].entries()) {
    if (!n) continue;
    await db.exec(
      `insert into public.profiles values ('${id(n)}','${id(n === 4 ? 2 : 1)}','test');insert into public.user_roles values ('${id(n)}','${id(n === 4 ? 2 : 1)}','${role}')`,
    );
  }
  const mail = (lease, accepted = false) =>
    `select public.tutor_mail_attempt('${id(5)}','${id(lease)}',${accepted}) as x`;
  await db.exec('set role anon');
  await assert.rejects(run(mail(1)));
  await assert.rejects(run(view));
  await assert.rejects(run(save(5)));
  await db.exec('reset role;set role service_role');
  const receipt = await run(save(5));
  assert.match(receipt, /^UP-[A-F0-9]{12}$/);
  const notice = await run(mail(1));
  assert.equal(notice.reference, receipt);
  assert(!('cv' in notice || 'email' in notice));
  assert.equal(await run(mail(2)), null);
  assert.equal(await run(mail(2, true)), false);
  assert.equal(await run(mail(1, true)), true);
  assert.equal(await run(save(5)), receipt);
  assert.equal(await run(mail(3)), null);
  await assert.rejects(run(save(5).replace('Synthetic', 'New name')));
  for (const i of [6, 7, 8]) await run(save(i));
  await assert.rejects(run(save(9)));
  await assert.rejects(run(view));
  await db.exec("reset role;set role authenticated;set test.allowed='yes'");
  await assert.rejects(run(save(9)));
  await assert.rejects(run('select * from tutor_intake.applications'));
  await assert.rejects(run(mail(1)));
  for (const n of [3, 4, 2, 1]) {
    await db.exec("set test.actor='" + id(n) + "'");
    if (n > 2) {
      await assert.rejects(run(view));
      continue;
    }
    const q = await run(
      "select public.review_tutor_intake(p_query=>'physics') as x",
    );
    assert.equal(q.items.length, 4);
    assert.equal(q.items[0].related, true);
    assert(!JSON.stringify(q).includes('example'));
    assert.equal((await run(view)).reference, receipt);
  }
  const proposal = JSON.stringify({
    subject: 'Physics',
    skill: 'Labs',
    mode: 'Online',
    slot: 'Tuesday',
    unit: 'remote',
    low: '500',
    high: '700',
  });
  const propose =
    "select public.review_tutor_intake('" +
    id(5) +
    "',0,'propose',1,'','" +
    proposal +
    "') as x";
  await assert.rejects(run(propose.replace('Tuesday', 'Friday')));
  await assert.rejects(run(propose.replace('500', '800')));
  assert.equal((await run(propose)).proposal.subject, 'Physics');
  await assert.rejects(run(propose));
  const update =
    "select public.review_tutor_intake('" + id(5) + "',0,'Contacted',2) as x";
  assert.equal((await run(update)).state, 'Contacted');
  await assert.rejects(run(update));
  await db.exec("set test.allowed='no'");
  await assert.rejects(run(view));
  await db.exec('reset role');
  assert.equal(
    await run('select count(*)::int as x from tutor_intake.events'),
    4,
  );
  console.log(
    'Verified private intake, replay, quota, search, isolation, audit and stale reviews',
  );
} finally {
  await db.close();
}
