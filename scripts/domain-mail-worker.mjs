import { archiveClient } from './lib/archive-client.mjs';
import { ImapFlow } from 'imapflow';
import { readFile, writeFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { mailboxPlan, syncFolder } from './lib/domain-mail.mjs';

const env = process.env;
if (env.UNIPATHWAY_ARCHIVE_ENABLED !== 'true' || !env.STATE_DIRECTORY)
  throw Error('Domain archive disabled or missing server configuration');
let accounts;
try {
  accounts = JSON.parse(env.UNIPATHWAY_ARCHIVE_ACCOUNTS_JSON);
} catch {
  throw Error('Invalid private mailbox inventory');
}
if (
  !Array.isArray(accounts) ||
  !accounts.length ||
  new Set(accounts.map((a) => a.address)).size !== accounts.length
)
  throw Error('Check mailbox inventory');
const { probe, capture } = archiveClient(env);
await probe();
console.log('Archive endpoint authenticated');
const file = join(env.STATE_DIRECTORY, 'cursors.json');
const state = JSON.parse(
  await readFile(file, 'utf8').catch((err) => {
    if (err.code === 'ENOENT' && process.argv.includes('--initialise'))
      return '{}';
    throw Error('Missing archive checkpoint. Review before initialisation');
  }),
);
for (const [index, account] of accounts.entries()) {
  let client;
  try {
    client = new ImapFlow(mailboxPlan(account));
    client.on('error', () => {});
    await client.connect();
    for (const folder of Object.keys(account.folders)) {
      const key = JSON.stringify([account.address, folder]);
      try {
        if (!state[key] && !process.argv.includes('--initialise'))
          throw Error('New folder needs initialisation');
        // Existing folders must never import during a setup-only pass.
        if (state[key] && process.argv.includes('--initialise')) continue;
        await syncFolder(
          client,
          account,
          folder,
          state[key],
          async (cursor) => {
            state[key] = cursor;
            await writeFile(file + '.tmp', JSON.stringify(state), {
              mode: 0o600,
              flush: true,
            });
            await rename(file + '.tmp', file);
          },
          capture,
        );
      } catch {
        process.exitCode = 1;
        console.error(
          'Archive folder needs review',
          index,
          Object.keys(account.folders).indexOf(folder),
        );
      }
    }
  } catch {
    process.exitCode = 1;
    console.error('Archive connection failed', index);
  } finally {
    if (client) await client.logout().catch(() => client.close());
  }
}

// Never send during preflight or initialisation. The optional relay uses a separate signing key.
if (!process.argv.includes('--initialise') && env.UNIPATHWAY_CASE_SEND_ENABLED === 'true' && !process.exitCode) {
  const {deliverCaseMail}=await import('./lib/case-transport.mjs');
  const {default:nodemailer}=await import('nodemailer');
  for (const [index,account] of accounts.entries()) {
    try { await deliverCaseMail(account,env,nodemailer.createTransport); }
    catch { process.exitCode=1; console.error('Case delivery needs review',index); }
  }
}
