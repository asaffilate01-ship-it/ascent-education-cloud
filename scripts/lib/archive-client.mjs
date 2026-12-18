import { createHmac } from 'node:crypto';

export function archiveClient(env, send = fetch) {
  const origin = 'https://sthrhcmjypwuorlbscfw.supabase.co';
  const secret = env.UNIPATHWAY_ARCHIVE_SECRET;
  if (
    ![origin, origin + '/'].includes(env.SUPABASE_URL) ||
    !secret ||
    !/^[a-fA-F0-9]{64}$/.test(secret)
  )
    throw Error('Check archive origin and 64-character hexadecimal secret');
  async function post(payload, expected) {
    const body = JSON.stringify(payload);
    const timestamp = String(Date.now());
    const signature = createHmac('sha256', secret)
      .update('uni-mail-v1.' + timestamp + '.' + body)
      .digest('hex');
    const result = await send(
      origin + '/functions/v1/unipathway-mail-archive',
      {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(30000),
        headers: {
          'content-type': 'application/json',
          'x-mail-time': timestamp,
          'x-mail-signature': signature,
        },
        body,
      },
    ).catch(() => {
      throw Error('Archive endpoint unreachable');
    });
    if (result.status !== 200 || (await result.text()) !== expected)
      throw Error(
        'Archive endpoint rejected request (HTTP ' + result.status + ')',
      );
  }
  return {
    probe: () => post({ action: 'probe' }, 'ready'),
    capture: (event) => post({ action: 'capture', event }, 'stored'),
  };
}
