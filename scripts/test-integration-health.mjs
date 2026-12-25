import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
assert.equal(readFileSync('drizzle/migrations/0096_integration_health_receipts.sql','utf8'),readFileSync('scripts/review/integration-health.sql','utf8'),'Review any drift from the deployed health migration');
const db = new PGlite(),
  read = (p) => readFileSync(p, 'utf8');
try {
  await db.exec(
    'create role anon;create role authenticated;create role service_role bypassrls;create table tenants(id uuid primary key,slug text,status text);',
  );
  await db.exec(
    read(
      'supabase/migrations/20261004150000_production_readiness_registry.sql',
    ).split('create table if not exists public.production_readiness_checks')[0],
  );
  await db.exec(read('scripts/review/integration-health.sql'));
  const keys = [
    'institutional_payments',
    'microsoft_education',
    'payment_gateway',
    'institutional_email',
    'microsoft_entra_graph',
    'stemcoach_sso',
    'stemcoach_progress_sync',
  ];
  const a = randomUUID(),
    b = randomUUID();
  const ids = [];
  for (const [site, slug, count] of [
    [a, 'unipathway', 7],
    [b, 'jhelum', 2],
  ]) {
    await db.query("insert into tenants values($1,$2,'active')", [site, slug]);
    for (const key of keys.slice(0, count)) {
      const id = randomUUID();
      await db.query(
        "insert into production_integrations(id,tenant_id,integration_key,category,required_for_launch) values($1,$2,$3,'test',true)",
        [id, site, key],
      );
      ids.push([site, id, key]);
    }
  }
  const call = async (args) =>
    (
      await db.query(
        'select uni_report_integration_health($1,$2,$3,$4,$5,$6,$7,$8) result',
        args,
      )
    ).rows[0].result;
  const now = (
    await db.query('select clock_timestamp() t')
  ).rows[0].t.getTime();
  const at = (n) => new Date(now + n).toISOString();
  const args = [
    ...ids[0],
    randomUUID(),
    at(-20000),
    'healthy',
    'ok',
    'production',
  ];
  for (const role of ['anon', 'authenticated', 'service_role']) {
    await db.exec('set role ' + role);
    await assert.rejects(
      call(args),
      role === 'service_role' ? /unavailable/ : /permission denied/,
    );
    await assert.rejects(
      db.query('select * from uni_integration_receipts'),
      /permission denied/,
    );
    await db.exec('reset role');
  }
  await db.exec(
    "update production_integrations set status='configured';set role service_role",
  );
  for (const [index, value] of [
    [0, b],
    [1, ids[8][1]],
    [2, keys[2]],
    [3, null],
    [4, at(-999000)],
    [4, at(999000)],
    [5, 'pass'],
    [6, 'private text'],
    [6, 'timeout'],
    [7, 'synthetic'],
    [7, null],
  ]) {
    await assert.rejects(call(args.with(index, value)));
  }
  for (const row of ids) {
    const request = [...row, randomUUID(), ...args.slice(4)];
    assert.equal(await call(request), 'recorded');
    assert.equal(await call(request), 'duplicate');
    await assert.rejects(
      call(request.with(5, 'failed').with(6, 'timeout')),
      /Conflicting/,
    );
    await assert.rejects(call(request.with(3, randomUUID())), /Stale/);
  }
  const failure = [
    ...ids[0],
    randomUUID(),
    at(-5000),
    'failed',
    'timeout',
    'production',
  ];
  assert.equal(await call(failure), 'recorded');
  await assert.rejects(call(args), /Stale/);
  await db.exec('reset role');
  assert.equal(
    (await db.query('select * from uni_integration_receipts')).rows.length,
    10,
  );
  const states = (await db.query('select * from production_integrations')).rows;
  assert.equal(states.filter((r) => r.status === 'healthy').length, 8);
  assert.equal(states.find((r) => r.id === ids[0][1]).last_error, 'timeout');
  console.log(
    'Verified 9 scoped reports, retry, failure, role boundaries and synthetic denial.',
  );
} finally {
  await db.close();
}

import { healthPublisher, requiredSignals } from './lib/integration-health.mjs';
assert.equal(await healthPublisher({}, null)({}), 'disabled');
for (const provider of Object.keys(requiredSignals)) {
  const centre = randomUUID(),
    integration = randomUUID();
  const env = {
    UNIPATHWAY_HEALTH_REPORTS_ENABLED: 'true',
    UNIPATHWAY_ENVIRONMENT: 'production',
    UNIPATHWAY_TENANT_ID: centre,
    UNIPATHWAY_INTEGRATION_ID: integration,
    UNIPATHWAY_PROVIDER_KEY: provider,
  };
  const sent = [];
  const publish = healthPublisher(env, {
    rpc: async (name, args) => {
      assert.equal(name, 'uni_report_integration_health');
      sent.push(args);
      return { data: 'recorded' };
    },
  });
  const report = {
    environment: 'production',
    centre,
    integration,
    provider,
    event: randomUUID(),
    observed: new Date().toISOString(),
    signals: Object.fromEntries(
      requiredSignals[provider].map((k) => [k, 'ok']),
    ),
  };
  for (const change of [
    { centre: randomUUID() },
    { environment: 'synthetic' },
    { provider: 'other' },
    { integration: randomUUID() },
  ])
    await assert.rejects(publish({ ...report, ...change }));
  assert.equal(sent.length, 0);
  await publish(report);
  assert.equal(sent[0].p_outcome, 'healthy');
  for (const signal of requiredSignals[provider]) {
    for (const [value, state] of [
      ['private information', 'degraded'],
      ['timeout', 'failed'],
      [null, 'degraded'],
    ]) {
      await publish({
        ...report,
        event: randomUUID(),
        signals: { ...report.signals, [signal]: value },
      });
      assert.equal(sent.at(-1).p_outcome, state);
      assert(!JSON.stringify(sent.at(-1)).includes('private information'));
    }
  }
  await assert.rejects(
    healthPublisher(env, { rpc: async () => ({ error: 'denied' }) })(report),
  );
}
console.log('All seven adapters verified with isolated fixture clients.');
