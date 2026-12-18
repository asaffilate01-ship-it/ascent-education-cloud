import { resolveMailProvider } from './fasthosts.mjs';
import { createHash } from 'node:crypto';
import { simpleParser } from 'mailparser';

export function mailboxPlan(account) {
  const { address, owner, folders, password, imapHost } = resolveMailProvider(account);
  if (
    !/^[a-z0-9._+-]+@unipathway\.pk$/.test(address) ||
    !password ||
    !/^([a-z0-9-]+\.)+[a-z]+$/i.test(imapHost) ||
    !(
      owner === null ||
      /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(owner)
    ) ||
    folders?.INBOX !== 'inbound' ||
    !Object.values(folders).includes('outbound') ||
    Object.entries(folders).some(
      ([name, d]) => !name || !['inbound', 'outbound'].includes(d),
    )
  )
    throw Error('Invalid mailbox mapping');
  return {
    host: imapHost,
    port: 993,
    secure: true,
    tls: { rejectUnauthorized: true },
    auth: { user: address, pass: password },
    logger: false,
    socketTimeout: 60000,
  };
}

export async function syncFolder(
  client,
  account,
  folder,
  saved,
  checkpoint,
  capture,
) {
  const lock = await client.getMailboxLock(folder, { readOnly: true });
  try {
    const validity = String(client.mailbox.uidValidity),
      end = Number(client.mailbox.uidNext);
    if (!/^\d+$/.test(validity) || !Number.isSafeInteger(end) || end < 1)
      throw Error('Invalid server cursor');
    if (saved === undefined) {
      await checkpoint({ owner: account.owner, validity, next: end });
      return;
    }
    if (
      saved.owner !== account.owner ||
      saved.validity !== validity ||
      !Number.isSafeInteger(saved.next) ||
      saved.next < 1 ||
      saved.next > end
    )
      throw Error('Review mailbox reset');
    if (saved.next === end) return;
    const last = Math.min(end - 1, saved.next + 99);
    const rows = await client.fetchAll(
      saved.next + ':' + last,
      { uid: true, size: true, flags: true },
      { uid: true },
    );
    for (const row of rows) {
      if (row.uid < saved.next || row.uid > last || row.flags.has('\\Draft'))
        continue;
      if (!Number.isSafeInteger(row.size) || row.size > 25 * 1024 * 1024)
        throw Error('Size review required');
      const mail = await client.fetchOne(
        row.uid,
        { source: true, internalDate: true },
        { uid: true },
      );
      if (!mail?.source || mail.source.length !== row.size)
        throw Error('Incomplete message');
      const parsed = await simpleParser(mail.source, {
        skipTextToHtml: true,
        skipImageLinks: true,
      });
      const plain = (s) => String(s || '').replaceAll('\0', '�');
      await capture({
        source: 'imap',
        mailbox: account.address,
        owner: account.owner,
        direction: account.folders[folder],
        key: JSON.stringify([folder, validity, row.uid]),
        at: new Date(mail.internalDate).toISOString(),
        sender: plain(parsed.from?.text),
        addresses: [parsed.to, parsed.cc]
          .flat()
          .map((x) => plain(x?.text))
          .filter(Boolean)
          .join(', '),
        subject: plain(parsed.subject),
        body: plain(parsed.text),
        attachments: parsed.attachments.length,
        sha256: createHash('sha256').update(mail.source).digest('hex'),
      });
    }
    await checkpoint({ owner: account.owner, validity, next: last + 1 });
  } finally {
    lock.release();
  }
}
