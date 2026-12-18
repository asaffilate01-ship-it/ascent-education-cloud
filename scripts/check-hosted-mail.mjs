// Run only on a trusted worker with server-side environment. Never queue or send a message.
import { ImapFlow } from 'imapflow';
import nodemailer from 'nodemailer';
import { verifyHostedAccess } from './lib/comms-imap.mjs';
try {
  const entries = Object.entries(
    JSON.parse(process.env.UNIPATHWAY_IMAP_ACCOUNTS_JSON || '{}'),
  );
  if (
    !entries.length ||
    entries.some(
      ([id]) => !/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id),
    )
  )
    throw Error('Missing configuration');
  for (const [id, config] of entries) {
    const result = await verifyHostedAccess(
      config,
      config.address,
      (opts) => new ImapFlow(opts),
      (opts) => nodemailer.createTransport(opts),
      process.argv.includes('--smtp'),
    );
    console.log(
      'Verified mailbox',
      id.slice(0, 8),
      'selectable folders',
      result.folders,
      'SMTP',
      result.smtp ? 'verified' : 'not checked',
    );
  }
} catch {
  console.error(
    'Mailbox check failed. Verify the mailbox ID, server settings, selected folders and credentials in the worker secret store.',
  );
  process.exitCode = 1;
}
