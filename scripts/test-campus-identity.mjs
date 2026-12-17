import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const db = new PGlite();
const user = '11111111-1111-4111-8111-111111111111',
  session = '22222222-2222-4222-8222-222222222222';
const email = 'synthetic@unipathway.pk';
const sql = readFileSync('scripts/hosted-install-test.sql', 'utf8')
  .replace("current_database() <> 'academy_rehearsal'", 'false')
  .replace(/^\\ir (activation\/[a-z-]+\.sql)$/gm, (_, name) =>
    readFileSync('scripts/' + name, 'utf8'),
  );
try {
  await db.exec(sql);
  await db.exec(`create or replace function auth.uid() returns uuid language sql stable as $$select '${user}'::uuid$$;
 create or replace function auth.jwt() returns jsonb language sql stable as $$select current_setting('test.claims')::jsonb$$;
 insert into auth.users(id,email,email_confirmed_at,is_anonymous) values ('${user}','${email}',now(),false);
 insert into public.tenants values ('${user}','Synthetic centre','active');
 insert into public.profiles values ('${user}','${user}','Test only');
 insert into public.user_roles values ('${user}','${user}','student');
 insert into auth.sessions(id,user_id,aal) values ('${session}','${user}','aal2');`);
  async function check(aal, expected) {
    await db.query("select set_config('test.claims',$1,false)", [
      JSON.stringify({ session_id: session, email, aal, is_anonymous: false }),
    ]);
    await db.exec('set role authenticated');
    try {
      assert.equal(
        (
          await db.query(
            'select public.unipathway_institutional_access() as ok',
          )
        ).rows[0].ok,
        expected,
      );
    } finally {
      await db.exec('reset role');
    }
  }
  await check('aal2', false);
  await db.query(
    "insert into unipathway_identity.approved_accounts(user_id,approved_email,approval_reference) values ($1,$2,'synthetic')",
    [user, email],
  );
  await check('aal1', false);
  await check('aal2', true);
  await db.exec("update auth.sessions set not_after=now()-interval '1 minute'");
  await check('aal2', false);
  await db.exec(
    'update auth.sessions set not_after=null;update unipathway_identity.approved_accounts set revoked_at=now()',
  );
  await check('aal2', false);
  console.log(
    'Hosted grants, missing session, account approval, MFA, expiry and revocation checks passed.',
  );
} finally {
  await db.close();
}
