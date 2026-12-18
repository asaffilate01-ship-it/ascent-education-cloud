import {
  type PublicMessage,
  publicMessageEmails,
} from './unipathway-public-message.ts';
async function sendMail(
  apiKey: string,
  key: string,
  body: unknown,
  retry = true,
): Promise<string | null> {
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(9000),
      headers: {
        Authorization: 'Bearer ' + apiKey,
        'Content-Type': 'application/json',
        'Idempotency-Key': key,
      },
      body: JSON.stringify(body),
    });
    if (retry && (response.status === 429 || response.status >= 500)) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      return sendMail(apiKey, key, body, false);
    }
    if (!response.ok) return null;
    const receipt = await response.json();
    return typeof receipt?.id === 'string' &&
      receipt.id.length > 0 &&
      receipt.id.length <= 120
      ? receipt.id
      : null;
  } catch {
    return null;
  }
}

export async function deliverAdmissionsMail(
  message: PublicMessage,
  apiKey: string,
  row: {
    created_at: string;
    team_accepted: boolean;
    receipt_accepted: boolean;
  },
  confirm: (kind: 'team' | 'receipt', id: string) => Promise<boolean>,
  archive?: (key:string, mail:unknown)=>Promise<void>,
) {
  const created = Date.parse(row.created_at);
  // Reuse the provider key within its lifetime, allowing small database clock skew.
  const age = Date.now() - created;
  const retryWindow = age >= -60000 && age < 23 * 3600000;
  const messages = publicMessageEmails(message);
  async function deliver(kind: 'team' | 'receipt') {
    try {
      const id = await sendMail(
        apiKey,
        'unipathway/' + message.requestId + '/' + kind,
        messages[kind],
      );
      if(!id)return false;
      if(archive)await archive(id,messages[kind]).catch(()=>console.error('Archive unavailable'));
      return await confirm(kind,id);
    } catch {
      return false;
    }
  }
  const team = row.team_accepted || (retryWindow && (await deliver('team')));
  const receipt =
    row.receipt_accepted || (retryWindow && (await deliver('receipt')));
  return { team, receipt, retryWindow };
}
