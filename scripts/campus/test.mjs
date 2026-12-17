import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once, EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import { radius, collect } from './bridge.mjs';
import { gateway } from './video.mjs';
const uid = '11111111-1111-4111-8111-111111111111';
test('Device key, SAN, VLAN, timeout and stop receipt', async () => {
  const key = 'x'.repeat(32),
    device = '01:02:03:04:05:06';
  let hashed;
  const sql = async (parts, login, fingerprint) => {
    assert.match(fingerprint, /^[0-9a-f]{64}$/);
    if (hashed) assert.equal(fingerprint, hashed);
    hashed = fingerprint;
    if (parts[0].includes('stop_lease')) return [{ stopped: login === uid }];
    return [{ grant_data: { ticket: uid, vlan: 40, seconds: 3600 } }];
  };
  assert.equal(
    (
      await radius(
        sql,
        { action: 'certificate', device, login: 'a@unipathway.pk' },
        key,
      )
    ).allow,
    false,
  );
  const auth = await radius(
    sql,
    { action: 'certificate', san: 'a@unipathway.pk', device },
    key,
  );
  assert.equal(auth.reply['Tunnel-Private-Group-Id'], '40');
  assert.equal(auth.reply['Session-Timeout'], 3600);
  assert.equal(
    (
      await radius(
        sql,
        {
          action: 'stop',
          ticket: auth.reply.Class,
          device: device.replaceAll(':', '-'),
        },
        key,
      )
    ).stopped,
    true,
  );
  assert.equal(
    (
      await radius(
        sql,
        {
          action: 'guest',
          login: 'guest-01234567@unipathway.pk',
          code: '1'.repeat(16),
          device,
        },
        key,
      )
    ).allow,
    false,
  );
});
test('Controller responses, missing devices and outages', async () => {
  const env = {
    STORM_GATEWAY: 's',
    PTCL_GATEWAY: 'p',
    OMADA_SITE: 'demo',
    OMADA_ID: 'one',
    OMADA_MACS: JSON.stringify({
      'ap-1': '11:11:11:11:11:11',
      switch: '22:22:22:22:22:22',
    }),
  };
  const ok = await collect(env, async (_, path) =>
    path.includes('gateway')
      ? {
          items: [
            { name: 'p', status: 'online' },
            { name: 's', status: 'offline' },
          ],
        }
      : path.includes('authorize')
        ? { errorCode: 0, result: { accessToken: 'test' } }
        : {
            errorCode: 0,
            result: {
              data: [{ mac: '11-11-11-11-11-11', status: 'connected' }],
            },
          },
  );
  assert.deepEqual(ok, {
    stormfiber: 'offline',
    ptcl: 'online',
    'ap-1': 'online',
    switch: 'unknown',
  });
  assert.ok(
    Object.values(
      await collect(env, async () => {
        throw Error();
      }),
    ).every((x) => x === 'unknown'),
  );
});
test('Live gateway binds tenant, uses audit check and consumes each URL once', async () => {
  const env = {
    MEDIA_ORIGIN: 'https://video.invalid',
    CAMPUS_ID: uid,
    CCTV_GATEWAY_TOKEN: 'a'.repeat(40),
  };
  const body = {
    tenantId: uid,
    viewerId: uid,
    eventId: uid,
    role: 'security_officer',
    mode: 'live',
    cameraId: 'dvr1_ch16',
  };
  let approved = false;
  const server = gateway(
    env,
    async () => approved,
    (channel) => {
      assert.equal(channel, body.cameraId);
      return Object.assign(new EventEmitter(), {
        kill() {},
        stdout: Readable.from(['synthetic']),
      });
    },
  );
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const issue = (more = {}, auth = env.CCTV_GATEWAY_TOKEN) =>
    fetch(base + '/issue', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + auth },
      body: JSON.stringify({ ...body, ...more }),
    });
  const get = async () =>
    base + new URL((await (await issue()).json()).url).pathname;
  try {
    assert.equal((await issue({}, 'wrong')).status, 403);
    for (const extra of [
      { cameraId: 'dvr1_ch17' },
      { mode: 'playback' },
      { tenantId: 'other' },
      { role: 'student' },
    ])
      assert.equal((await issue(extra)).status, 403);
    assert.equal((await fetch(await get())).status, 403);
    approved = true;
    const url = await get();
    assert.equal(await (await fetch(url)).text(), 'synthetic');
    assert.equal((await fetch(url)).status, 403);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});

import { hook } from './radius-hook.mjs';
test('RADIUS uses only verified identity, emits safe VLAN and echoes Class on stop', async () => {
  const key = 'z'.repeat(40),
    ticket = 'abbccdde-1234-1234-1234-123456789012';
  const attrs = {
    CALLING_STATION_ID: '00:11:22:33:44:55',
    USER_NAME: 'owner@unipathway.pk',
  };
  let calls = 0,
    hash;
  const sql = async (_query, login, station, code) => {
    calls++;
    if (login === ticket) {
      assert.equal(station, hash);
      return [{ stopped: true }];
    }
    assert.equal(
      login,
      code ? 'guest-12345678@unipathway.pk' : 'student@unipathway.pk',
    );
    hash = station;
    return [
      {
        grant_data: {
          vlan: code ? 50 : 40,
          seconds: code ? 5400 : 3600,
          ticket,
        },
      },
    ];
  };
  await assert.rejects(hook('certificate', attrs, sql, key));
  assert.equal(calls, 0);
  const reply = await hook(
    'certificate',
    { ...attrs, TMP_STRING_0: 'student@unipathway.pk' },
    sql,
    key,
  );
  assert.match(reply, /Id := "40", Session-Timeout := 3600/);
  const stop = {
    ...attrs,
    CLASS: reply.split('Class := ')[1],
    ACCT_STATUS_TYPE: 'Stop',
  };
  assert.equal(await hook('stop', stop, sql, key), '');
  await assert.rejects(
    hook('stop', { ...stop, ACCT_STATUS_TYPE: 'Start' }, sql, key),
  );
  const guest = {
    ...attrs,
    USER_NAME: 'guest-12345678@unipathway.pk',
    USER_PASSWORD: 'abcdef1234567890',
  };
  assert.match(
    await hook('guest', guest, sql, key),
    /Id := "50", Session-Timeout := 5400/,
  );
  await assert.rejects(
    hook(
      'guest',
      guest,
      async () => [{ grant_data: { vlan: 20, seconds: 60, ticket } }],
      key,
    ),
  );
  await assert.rejects(
    hook(
      'guest',
      guest,
      async () => [
        { grant_data: { vlan: 50, seconds: 60, ticket: 'invalid' } },
      ],
      key,
    ),
  );
});

import { resolvePlan } from './plan.mjs';
test('every local/cloud combination assigns each connector once and preserves the desk', () => {
  const keys = [
    'monitor',
    'radius',
    'omada',
    'video',
    'board',
    'audio',
    'documents',
    'recording',
    'desk',
  ];
  for (let bits = 0; bits < 512; bits++) {
    const options = Object.fromEntries(
      keys.map((k, i) => [k, (bits >> i) & 1]),
    );
    const plan = { version: 1, options };
    const a = resolvePlan(plan, 'centre'),
      b = resolvePlan(plan, 'cloud');
    assert.deepEqual([...a.services, ...b.services].sort(), [
      'monitor',
      'radius',
      'video',
    ]);
    assert.ok(b.services.every((k) => options[k] === 1));
    assert.equal(a.vpn, Boolean(bits & 15));
    assert.equal(a.tutorPCs, options.desk ? 3 : 1);
  }
  for (const p of [
    {},
    { version: 1, options: {} },
    { version: 1, options: Object.fromEntries(keys.map((k) => [k, '0'])) },
  ]) {
    assert.throws(() => resolvePlan(p, 'cloud'));
  }
});

import { inspect, validate } from './preflight.mjs';
test('technician rejects role swaps, shared grants and duplicate controller identities', async () => {
  const env = {
    CAMPUS_DATABASE_URL: 'postgres://jhelum_radius:test@private.invalid/centre',
    STATION_KEY: 'a'.repeat(32),
  };
  assert.throws(() => validate('video', env));
  assert.throws(() =>
    validate('radius', {
      ...env,
      CAMPUS_DATABASE_URL: env.CAMPUS_DATABASE_URL + '?sslmode=disable',
    }),
  );
  const monitor = {
    CAMPUS_DATABASE_URL:
      'postgres://jhelum_monitor:test@private.invalid/centre',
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
  assert.equal(validate('monitor', monitor), 'jhelum_monitor');
  assert.throws(() =>
    validate('monitor', {
      ...monitor,
      OMADA_MACS: '{"ap-1":"aabbccddeeff","ap-2":"aa:bb:cc:dd:ee:ff"}',
    }),
  );
  let closed = 0;
  const row = {
    isolated: true,
    monitor: false,
    video: false,
    admit: true,
    stop: true,
  };
  const connect = () =>
    Object.assign(async () => [row], {
      end: async () => {
        closed++;
      },
    });
  await inspect('radius', env, connect);
  row.video = true;
  await assert.rejects(inspect('radius', env, connect));
  assert.equal(closed, 2);
});
