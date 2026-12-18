const origin = 'https://sthrhcmjypwuorlbscfw.supabase.co';
const encoder = new TextEncoder();
const hex = /^[a-f0-9]{64}$/;
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const limit = 32 * 1024 * 1024;

function validEvent(e: Record<string, unknown>) {
  if (
    !e ||
    e.source !== 'imap' ||
    typeof e.mailbox !== 'string' ||
    !/^[a-z0-9._+-]+@unipathway\.pk$/.test(e.mailbox) ||
    !(
      e.owner === null ||
      (typeof e.owner === 'string' && uuid.test(e.owner))
    ) ||
    !(e.direction === 'inbound' || e.direction === 'outbound') ||
    typeof e.key !== 'string' ||
    e.key.length > 2048 ||
    typeof e.at !== 'string' ||
    !Number.isFinite(Date.parse(e.at)) ||
    typeof e.sha256 !== 'string' ||
    !hex.test(e.sha256) ||
    typeof e.attachments !== 'number' ||
    !Number.isSafeInteger(e.attachments) ||
    e.attachments < 0 ||
    !['sender', 'addresses', 'subject', 'body'].every(
      (k) => typeof e[k] === 'string',
    ) ||
    Object.keys(e).length !== 12
  )
    return false;
  try {
    const parts = JSON.parse(e.key);
    return (
      Array.isArray(parts) &&
      parts.length === 3 &&
      typeof parts[0] === 'string' &&
      parts[0].length > 0 &&
      typeof parts[1] === 'string' &&
      /^[0-9]+$/.test(parts[1]) &&
      Number.isSafeInteger(parts[2]) &&
      parts[2] > 0 &&
      JSON.stringify(parts) === e.key
    );
  } catch {
    return false;
  }
}

export async function ingest(
  request: Request,
  env: (key: string) => string | undefined,
  send: typeof fetch = fetch,
) {
  const reply = (status: number, message = 'rejected') =>
    new Response(message, { status, headers: { 'cache-control': 'no-store' } });
  if (request.method !== 'POST') return reply(405);
  const secret = env('UNIPATHWAY_ARCHIVE_SECRET');
  const service = env('SUPABASE_SERVICE_ROLE_KEY');
  if (
    !secret ||
    !hex.test(secret.toLowerCase()) ||
    !service ||
    env('SUPABASE_URL')?.replace(/\/$/, '') !== origin ||
    env('UNIPATHWAY_ARCHIVE_ENABLED') === 'false'
  )
    return reply(503);
  const time = request.headers.get('x-mail-time') ?? '';
  const signature = request.headers.get('x-mail-signature') ?? '';
  if (
    !/^\d{13}$/.test(time) ||
    Math.abs(Date.now() - Number(time)) > 300000 ||
    !hex.test(signature)
  )
    return reply(401);
  if (
    request.headers.get('content-type') !== 'application/json' ||
    !request.body
  )
    return reply(415);
  const size = Number(request.headers.get('content-length') ?? 0);
  if (!Number.isInteger(size) || size < 0 || size > limit) return reply(413);
  let payload;
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
    let body = '';
    const reader = request.body.getReader();
    let offset = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.length > limit) {
        await reader.cancel();
        return reply(413);
      }
      body += decoder.decode(value, { stream: true });
      offset += value.length;
    }
    if (size && offset !== size) return reply(400);
    body += decoder.decode();
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    const mac = Uint8Array.from(signature.match(/../g)!, (pair) =>
      parseInt(pair, 16),
    );
    if (
      !(await crypto.subtle.verify(
        'HMAC',
        key,
        mac,
        encoder.encode('uni-mail-v1.' + time + '.' + body),
      ))
    )
      return reply(401);
    payload = JSON.parse(body);
  } catch {
    return reply(400);
  }
  if (payload?.action === 'probe' && Object.keys(payload).length === 1)
    return reply(200, 'ready');
  if (
    payload?.action !== 'capture' ||
    Object.keys(payload).length !== 2 ||
    !validEvent(payload.event)
  )
    return reply(400);
  // The existing RPC verifies personal ownership and deduplicates IMAP keys on retries.
  try {
    const response = await send(origin + '/rest/v1/rpc/capture_uni_email', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
      headers: {
        apikey: service,
        Authorization: 'Bearer ' + service,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ p_event: payload.event }),
    });
    if (response.ok) {
      const id = await response.json();
      if (typeof id === 'string' && uuid.test(id)) return reply(200, 'stored');
    }
  } catch {
    /* Never forward message content or backend diagnostics. */
  }
  return reply(502);
}
