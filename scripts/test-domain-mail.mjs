import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { syncFolder, mailboxPlan } from './lib/domain-mail.mjs';
const db = new PGlite();
const admin = crypto.randomUUID();
const [c, a, b, t, msg] = Array.from({ length: 5 }, () => crypto.randomUUID());
await db.exec(`
create role anon;create role authenticated;create role service_role;
create schema auth;create schema unipathway_identity;
create function auth.uid() returns uuid language sql as $$ select current_setting('test.actor')::uuid $$;
create function unipathway_identity.session_approved() returns boolean language sql as $$ select current_setting('test.approved')::boolean $$;
create function unipathway_identity.account_approved(uuid) returns boolean language sql as $$ select true $$;
create table auth.mfa_factors(user_id uuid,status text);
create table auth.users(id uuid,email text,email_confirmed_at timestamptz,deleted_at timestamptz);
create table public.tenants(id uuid,slug text,status text);
create table public.profiles(user_id uuid,tenant_id uuid);
create table public.user_roles(user_id uuid,tenant_id uuid,role text);
create table public.uni_mailboxes(id uuid,address text,tenant_id uuid);
create table public.uni_mail_threads(id uuid,mailbox_id uuid,subject text);
create table public.uni_mail_messages(id uuid,thread_id uuid,from_address text,to_addresses text[],body_text text,state text);
insert into tenants values ('${c}','unipathway','active');
insert into auth.users values ('${a}','student@unipathway.pk',now(),null),('${b}','teacher@unipathway.pk',now(),null);
insert into auth.users values ('${admin}','admin@unipathway.pk',now(),null);
insert into profiles select id,'${c}' from auth.users;
insert into user_roles select id,'${c}','student' from auth.users;
insert into uni_mailboxes values ('${t}','jobs@unipathway.pk','${c}');
insert into uni_mail_threads values ('${t}','${t}','Private');
insert into uni_mail_messages values ('${msg}','${t}','jobs@unipathway.pk',array['example@example.invalid'],'message','sending');
`);
await db.exec(
  readFileSync('scripts/activation/unipathway-mail-archive.sql', 'utf8'),
);
const query = async (sql, vals = []) => (await db.query(sql, vals)).rows[0]?.r;
const capture = (event) => query('select capture_uni_email($1) r', [event]);
const account = {
  address: 'student@unipathway.pk',
  owner: a,
  password: 'fake',
  imapHost: 'example.invalid',
  folders: { INBOX: 'inbound', Sent: 'outbound' },
};
assert.equal(mailboxPlan(account).auth.user, account.address);
assert.throws(() => mailboxPlan({ ...account, owner: undefined }));
const source = Buffer.from(
  'From: teacher@unipathway.pk\r\nTo: other@example.invalid\r\nSubject: Maths\r\n\r\nHello',
);
let cursor, event;
const client = {
  mailbox: { uidNext: 5, uidValidity: 42 },
  getMailboxLock: async (_, opts) => {
    assert.equal(opts.readOnly, true);
    return { release() {} };
  },
  fetchAll: async () => [{ uid: 5, size: source.length, flags: new Set() }],
  fetchOne: async () => ({ source, internalDate: new Date() }),
};
const sync = () =>
  syncFolder(
    client,
    account,
    'INBOX',
    cursor,
    async (v) => {
      cursor = v;
    },
    async (e) => {
      event = e;
      return capture(e);
    },
  );
await sync();
assert.equal(event, undefined);
assert.equal(cursor.next, 5);
client.mailbox.uidNext = 6;
await db.exec('set role anon');
await assert.rejects(sync);
assert.equal(cursor.next, 5);
await db.exec('set role service_role');
await sync();
assert.equal(cursor.next, 6);
const id = await capture(event);
assert.equal(event.direction, 'inbound');
await assert.rejects(() => capture({ ...event, owner: b }));
await assert.rejects(() => capture({ ...event, sha256: 'changed' }));
await capture({
  ...event,
  owner: null,
  mailbox: 'jobs@unipathway.pk',
  source: 'resend',
  direction: 'outbound',
});
account.owner = b;
await assert.rejects(sync);
account.owner = a;
client.mailbox.uidValidity = 91;
await assert.rejects(sync);
await db.exec("reset role;update uni_mail_messages set state='accepted'");
assert.equal(await query('select count(*)::int r from uni_archive.mail'), 3);
const list = (actor, extra = {}) =>
  query('select uni_email_history($1,$2,$3,0,$4,$5) r', [
    actor,
    extra.folder || 'all',
    extra.search || '',
    extra.id || null,
    !!extra.audit,
  ]);
await db.exec(
  `set role authenticated;set test.actor='${a}';set test.approved=false`,
);
await assert.rejects(() => list(c));
await db.exec('set test.approved=true');
await assert.rejects(() => capture(event));
await assert.rejects(() => query('select * from uni_archive.mail'));
await assert.rejects(() => list(c, { audit: true }));
await assert.rejects(() => list(b));
assert.equal((await list(c)).unread, 1);
assert.equal((await list(c, { search: 'MATH' })).items.length, 1);
assert.equal((await list(c)).items[0].body, undefined);
assert.equal((await list(c, { id })).body.trim(), 'Hello');
assert.equal((await list(c)).unread, 0);
await db.exec(`set test.actor='${b}'`);
assert.deepEqual((await list(c)).items, []);
await assert.rejects(() => list(c, { id }));
await db.exec('reset role');
assert.equal(await query('select count(*)::int r from uni_archive.views'), 1);
await db.exec(`set role authenticated;set test.actor='${admin}'`);
await assert.rejects(() => list(c, { audit: true }));
await db.exec(
  `reset role;insert into auth.mfa_factors values ('${admin}','verified');set role authenticated;set test.approved=false`,
);
await assert.rejects(() => list(c, { audit: true }));
await db.exec('set test.approved=true');
assert.equal((await list(c)).canAudit, true);
assert.equal((await list(c)).items.length, 0);
assert.equal((await list(c, { audit: true })).items.length, 3);
assert.equal((await list(c, { id, audit: true })).history.length, 2);
await assert.rejects(() => list(b, { audit: true }));
await db.exec('reset role');
import { verifyCases } from "./tests/case-check.mjs";
const jobs = crypto.randomUUID();
await db.exec(`
  insert into auth.users values ('${jobs}','jobs@unipathway.pk',now(),null);
  insert into profiles values ('${jobs}','${c}');
  insert into user_roles values ('${jobs}','${c}','hr_officer'), ('${admin}','${c}','admissions_admin');
  insert into auth.mfa_factors values ('${jobs}','verified');
`);
const sample = {
  ...event,
  owner: null,
  mailbox: 'jobs@unipathway.pk',
  key: 'existing',
};
const existing = await capture(sample);
await db.exec(
  readFileSync('scripts/activation/unipathway-inbox-readers.sql', 'utf8'),
);
const sent = await capture({ ...sample, direction: 'outbound', key: 'sent' });
const other = await capture({ ...sample, mailbox: 'admin@unipathway.pk' });
await db.exec(`set role authenticated;set test.actor='${jobs}'`);
await assert.rejects(() => query('select * from uni_archive.inbox_reader'));
assert.equal((await list(c)).items.length, 2);
assert.equal((await list(c)).assignedInbox, sample.mailbox);
assert.equal((await list(c, { folder: 'outbound' })).items[0].id, sent);
assert.equal((await list(c, { folder: 'count' })).unread, 1);
await assert.rejects(() => list(c, { id: other }));
await assert.rejects(() => list(c, { audit: true }));
await assert.rejects(() => list(b));
await db.exec('set test.approved=false');
await assert.rejects(() => list(c));
await db.exec('set test.approved=true');
assert.equal((await list(c, { id: existing })).body, event.body);
assert.equal((await list(c, { folder: 'count' })).unread, 0);
await db.exec(`set test.actor='${admin}'`);
assert.equal((await list(c)).items[0].id, other);
await assert.rejects(() => list(c, { id: existing }));
assert.equal((await list(c, { id: existing, audit: true })).history.length, 2);
await verifyCases(db,{jobs,admin,existing,other,c,b,a});
await db.exec(
  `reset role;delete from user_roles where user_id='${jobs}';insert into user_roles values ('${jobs}','${c}','student');set role authenticated;set test.actor='${jobs}'`,
);
assert.deepEqual((await list(c)).items, []);
await assert.rejects(() => list(c, { id: existing }));
await db.exec(`reset role;set test.actor='${admin}'`);
await db.exec(
  `reset role;delete from uni_archive.auditor;set role authenticated`,
);
await assert.rejects(() => list(c, { audit: true }));
await db.close();
console.log('Domain mail tests passed');
