export function archiveActive(origin: string, enabled?: string) {
  return (
    enabled === 'true' ||
    (enabled === undefined &&
      origin.replace(/\/$/, '') === 'https://sthrhcmjypwuorlbscfw.supabase.co')
  );
}

// Archive provider acceptance separately from the send retry loop.
export async function archiveEmail(
  write: (event: Record<string, unknown>) => Promise<boolean>,
  key: string,
  mail: unknown,
  source = 'resend',
) {
  try {
    const { from, to, subject, text } = mail as {
      from: string;
      to: string[];
      subject: string;
      text: string;
    };
    const mailbox = from.match(/<([^<>]+)>$/)?.[1] || from;
    const event = {
      source,
      key,
      mailbox,
      direction: 'outbound',
      sender: from,
      addresses: to.join(', '),
      subject,
      body: text,
    };
    if (await write(event)) return;
  } catch {
    /* Never retry a successfully accepted email for an archive failure. */
  }
  console.error(
    'UniPathway mail archive gap. Reconcile provider acceptance',
    key,
  );
}
