import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { archiveClient } from '../lib/archive-client.mjs';
import { syncFolder } from '../lib/domain-mail.mjs';
import { ingest } from '../../supabase/functions/unipathway-mail-archive/handler.ts';

const env = {
  SUPABASE_URL: 'https://sthrhcmjypwuorlbscfw.supabase.co',
  UNIPATHWAY_ARCHIVE_SECRET: randomBytes(32).toString('hex'),
};
const server = { ...env, SUPABASE_SERVICE_ROLE_KEY: 'server-only' };
const event = {
  source: 'imap',
  mailbox: 'info@unipathway.pk',
  owner: null,
  direction: 'inbound',
  key: '["INBOX","42",5]',
  at: new Date().toISOString(),
  sender: 'sender@example.org',
  addresses: 'info@unipathway.pk',
  subject: '£ ✓',
  body: 'test',
  attachments: 0,
  sha256: 'a'.repeat(64),
};
const id = '00000000-0000-4000-8000-000000000001';
function bridge(
  settings = server,
  alter = () => {},
  result = () => Response.json(id),
) {
  const writes = [];
  const client = archiveClient(env, async (url, options) => {
    assert.equal(
      url,
      env.SUPABASE_URL + '/functions/v1/unipathway-mail-archive',
    );
    assert.equal(options.redirect, 'error');
    assert.ok(
      !JSON.stringify(options).includes(server.SUPABASE_SERVICE_ROLE_KEY),
    );
    alter(options);
    return ingest(
      new Request(url, options),
      (key) => settings[key],
      async (target, init) => {
        writes.push([target, JSON.parse(init.body), init.headers.apikey]);
        return result();
      },
    );
  });
  return { client, writes };
}
test('probe cannot write and capture invokes only the fixed RPC', async () => {
  const { client, writes } = bridge();
  await client.probe();
  assert.equal(writes.length, 0);
  await client.capture(event);
  assert.deepEqual(writes, [
    [
      env.SUPABASE_URL + '/rest/v1/rpc/capture_uni_email',
      { p_event: event },
      server.SUPABASE_SERVICE_ROLE_KEY,
    ],
  ]);
});
test('reject wrong destination and invalid credentials before contacting a server', () => {
  for (const patch of [
    { SUPABASE_URL: 'https://example.org' },
    { UNIPATHWAY_ARCHIVE_SECRET: 'short' },
  ])
    assert.throws(() => archiveClient({ ...env, ...patch }));
});
test('disabled, wrong key, tampering, stale timestamps, missing signature and oversize all fail closed', async () => {
  for (const { client, writes } of [
    bridge({ ...server, UNIPATHWAY_ARCHIVE_ENABLED: 'false' }),
    bridge({ ...server, UNIPATHWAY_ARCHIVE_SECRET: 'a'.repeat(64) }),
    bridge(server, (o) => (o.body += ' ')),
    bridge(server, (o) => (o.headers['x-mail-time'] = '1000000000000')),
    bridge(server, (o) => delete o.headers['x-mail-signature']),
    bridge(server, (o) => (o.headers['content-length'] = '99999999')),
  ]) {
    await assert.rejects(client.capture(event), /HTTP (401|503|413)/);
    assert.equal(writes.length, 0);
  }
});
test('reject non IMAP sources, malformed or out of domain events', async () => {
  const { client, writes } = bridge();
  for (const patch of [
    { source: 'smtp' },
    { mailbox: 'x@example.org' },
    { key: 'abc' },
    { owner: 'admin' },
    { direction: 'send' },
    { attachments: -1 },
    { sha256: 'x' },
    { password: 'unexpected' },
  ])
    await assert.rejects(client.capture({ ...event, ...patch }), /400/);
  assert.equal(writes.length, 0);
});
test('a real parsed message advances only after database acknowledgement', async () => {
  const source = Buffer.from(
    'From: test@example.org\r\nSubject: Test\r\n\r\nHello',
  );
  const imap = {
    getMailboxLock: async () => ({ release() {} }),
    mailbox: { uidValidity: 42, uidNext: 6 },
    fetchAll: async () => [{ uid: 5, size: source.length, flags: new Set() }],
    fetchOne: async () => ({ source, internalDate: new Date() }),
  };
  let next = 5;
  const run = (client) =>
    syncFolder(
      imap,
      { address: event.mailbox, owner: null, folders: { INBOX: 'inbound' } },
      'INBOX',
      { owner: null, validity: '42', next },
      async (s) => {
        next = s.next;
      },
      client.capture,
    );
  for (const result of [
    () => Response.json(null),
    () => new Response('private error', { status: 403 }),
  ]) {
    await assert.rejects(
      run(bridge(server, undefined, result).client),
      /HTTP 502/,
    );
    assert.equal(next, 5);
  }
  const { client, writes } = bridge();
  await run(client);
  assert.equal(next, 6);
  assert.equal(writes[0][1].p_event.key, event.key);
});
