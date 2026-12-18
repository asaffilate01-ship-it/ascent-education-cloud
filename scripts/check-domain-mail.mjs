// No database credentials, message reads, sends or archive checkpoints.
import { ImapFlow } from 'imapflow';
import { mailboxPlan } from './lib/domain-mail.mjs';
import { selectedFolders } from './lib/comms-imap.mjs';

let accounts;
try {
  accounts = JSON.parse(process.env.UNIPATHWAY_ARCHIVE_ACCOUNTS_JSON);
  if (!Array.isArray(accounts) || !accounts.length ||
      new Set(accounts.map(a => a.address)).size !== accounts.length)
    throw Error();
  accounts.forEach(mailboxPlan);
} catch {
  console.error('Check the private mailbox inventory and folder mappings.');
  process.exit(1);
}
for (const [index, account] of accounts.entries()) {
  let client;
  try {
    client = new ImapFlow(mailboxPlan(account));
    client.on('error', () => {});
    await client.connect();
    const folders = await client.list();
    const sent = folders.find(f => f.specialUse === '\\Sent');
    if (sent && account.folders[sent.path] !== 'outbound') {
      console.error('Check outgoing folder for mailbox', index, JSON.stringify(sent.path));
      process.exitCode = 1;
      continue;
    }
    selectedFolders(folders, Object.keys(account.folders));
    console.log('IMAP login and selected folders confirmed for mailbox', index);
  } catch {
    console.error('Check TLS, authentication and folder names for mailbox', index);
    process.exitCode = 1;
  } finally {
    if (client) await client.logout().catch(() => client.close());
  }
}
