import { inspect as inspectConnector } from './campus/preflight.mjs';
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
  const readiness = readFileSync(
    'scripts/activation/campus-readiness.sql',
    'utf8',
  );
  const inspect = async () => (await db.query(readiness)).rows[0];
  assert.deepEqual(await inspect(), {
    identity_ready: true,
    tables_restricted: true,
    endpoints_restricted: true,
    camera_restricted: true,
    gates_closed: true,
  });
  await db.exec(
    'begin; grant truncate on public.unipathway_cctv_cameras to authenticated; grant select on campus_access.leases to anon; drop function public.unipathway_institutional_access();',
  );
  const unsafe = await inspect();
  assert.equal(unsafe.identity_ready, false);
  assert.equal(unsafe.camera_restricted, false);
  assert.equal(unsafe.tables_restricted, false);
  await db.exec('rollback');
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
  await db.exec(
    'create role jhelum_monitor login; create role jhelum_radius login; create role jhelum_media login;',
  );
  await db.exec(
    readFileSync(
      'scripts/activation/bind-jhelum-connectors.sql',
      'utf8',
    ).replace('REPLACE_CENTRE_UUID', user),
  );
  const connect = () =>
    Object.assign(
      async (parts, role) => (await db.query(parts.join('$1'), [role])).rows,
      { end: async () => {} },
    );
  for (const [service, login] of Object.entries({
    monitor: 'jhelum_monitor',
    radius: 'jhelum_radius',
    video: 'jhelum_media',
  })) {
    const env = {
      CAMPUS_DATABASE_URL:
        'postgres://' + login + ':test@private.invalid/centre',
      STATION_KEY: 'a'.repeat(32),
      CCTV_GATEWAY_TOKEN: 'b'.repeat(32),
      MEDIA_ORIGIN: 'https://media.invalid',
      CAMPUS_ID: user,
      OPN_ORIGIN: 'https://router.invalid',
      OMADA_ORIGIN: 'https://controller.invalid',
      OPN_KEY: 'k',
      OPN_SECRET: 's',
      PTCL_GATEWAY: 'a',
      STORM_GATEWAY: 'b',
      OMADA_SITE: 'site',
      OMADA_ID: 'id',
      OMADA_CLIENT: 'client',
      OMADA_SECRET: 'secret',
      OMADA_MACS: '{"ap-1":"aabbccddeeff"}',
    };
    await db.exec('set session authorization ' + login);
    await inspectConnector(service, env, connect);
    await db.exec('reset session authorization');
  }
  console.log(
    'Hosted grants, missing session, account approval, MFA, expiry and revocation checks passed.',
  );
} finally {
  await db.close();
}
