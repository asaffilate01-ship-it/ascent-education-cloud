import { emailLogo } from './email-brand.mjs';
type Summary = {
  reference: string;
  name: string;
  subjects: string[];
  modes: string[];
  slots: string[];
  years: string;
};
export const tutorMailbox = 'info@unipathway.pk';
export function tutorSubject(name: string) {
  return 'Tutor Jobs – ' + name.replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim();
}
function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
export function tutorMail(a: Summary) {
  const rows = [
    ['Reference', a.reference],
    ['Subjects', a.subjects.join(', ')],
    ['Experience (years)', a.years],
    ['Teaching formats', a.modes.join(', ')],
    ['Availability (Pakistan time)', a.slots.join(', ')],
  ];
  const register = 'https://unipathway.pk/office/recruitment';
  return {
    from: 'UniPathway <notifications@unipathway.pk>',
    to: [tutorMailbox],
    subject: tutorSubject(a.name),
    html: `<!doctype html><html lang="en"><body style="margin:0;background:#f2f5f3;color:#183554;font-family:Arial,sans-serif">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:24px 12px">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:white;text-align:left">
      <tr><td style="background:#fff;border-bottom:3px solid #0b2d5b;color:#0b2d5b;padding:24px">${emailLogo}<div style="margin-top:6px">Tutor recruitment</div></td></tr>
      <tr><td style="padding:24px"><h1 style="font-size:22px;margin:0">New tutor application</h1>
      <p style="font-size:18px;overflow-wrap:anywhere">${escapeHtml(a.name)}</p>
      ${rows.map(([label, value]) => `<p style="line-height:1.5"><strong>${label}</strong><br>${escapeHtml(value)}</p>`).join('')}
      <p>Sign in and search for <strong>${escapeHtml(a.reference)}</strong> to review the CV and contact details.</p>
      <a href="${register}" style="display:inline-block;border-radius:8px;background:#07543e;padding:14px 20px;color:white;text-decoration:none">Open recruitment register</a>
      <p style="font-size:13px;color:#526676">UniPathway Education · <a href="https://unipathway.pk">unipathway.pk</a></p>
      </td></tr></table></td></tr></table></body></html>`,
    text: [
      'A tutor application has been saved in UniPathway.',
      ...rows.map(([label, value]) => label + ': ' + value),
      '',
      'Sign in to ' +
        register +
        ' and search for ' +
        a.reference +
        ' to read the complete application, contact details and CV.',
    ].join('\n'),
  };
}

type Attempt = (lease: string, accepted: boolean) => Promise<unknown>;
export async function notifyTutorTeam(
  id: string,
  apiKey: string | undefined,
  attempt: Attempt,
  send = fetch,
) {
  if (!apiKey) return false;
  try {
    const lease = crypto.randomUUID();
    const record = (await attempt(lease, false)) as Summary | null;
    if (!record || !/^UP-[A-F0-9]{12}$/.test(record.reference)) return false;
    const response = await send('https://api.resend.com/emails', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(9000),
      headers: {
        Authorization: 'Bearer ' + apiKey,
        'Content-Type': 'application/json',
        'Idempotency-Key': 'tutor-jobs/' + id,
      },
      body: JSON.stringify(tutorMail(record)),
    });
    if (!response.ok || !(await response.json())?.id) return false;
    return (await attempt(lease, true)) === true;
  } catch {
    return false;
  }
}
