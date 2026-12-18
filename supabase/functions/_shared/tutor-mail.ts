import { tutorMailboxValid } from './tutor-form.ts';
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

type Applicant = { email: string; reference: string };
const jobs = 'jobs@unipathway.pk';

function confirmation(record: Summary, email: string) {
  // Avoid reflecting links or arbitrary messages in a public form's receipt.
  const name = record.name.replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim();
  const greeting = /^[\p{L}\p{M}'’ -]{2,100}$/u.test(
    name.replace(/\.(?= |$)/g, ''),
  )
    ? 'Dear ' + name + ','
    : 'Dear applicant,';
  const thanks =
    'Thank you for applying to teach with UniPathway. We’ve received your application and CV.';
  const next =
    'Our recruitment team will review your application. If you’re shortlisted, we’ll contact you about the next steps.';
  const help =
    'If you have any questions, reply to this email and include your reference.';
  const footer = 'If you didn’t apply, you can ignore this email.';
  return {
    from: 'UniPathway Recruitment <jobs@unipathway.pk>',
    reply_to: jobs,
    to: [email],
    subject: 'UniPathway | Tutor application received – ' + record.reference,
    text: [
      greeting,
      thanks,
      'Application reference: ' + record.reference,
      next,
      help,
      'UniPathway Recruitment Team\n' + jobs,
      footer,
    ].join('\n\n'),
    html: `<!doctype html><html lang="en"><body style="margin:0;background:#f2f5f3;color:#183554;font:16px/1.55 Arial,sans-serif">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;text-align:left">
    <tr><td style="padding:24px;border-bottom:3px solid #0b2d5b">${emailLogo}</td></tr>
    <tr><td style="padding:24px;overflow-wrap:anywhere">
    <h1 style="font-size:23px;margin:0">Application received</h1>
    <p>${escapeHtml(greeting)}</p><p>${thanks}</p>
    <div style="background:#eef7f2;border-left:4px solid #07543e;padding:14px;color:#07543e">
    Application reference<br><strong style="font-size:18px">${record.reference}</strong></div>
    <p>${next}</p><p>${help}</p>
    <p><strong>UniPathway Recruitment Team</strong><br><a style="color:#07543e" href="mailto:${jobs}">${jobs}</a></p>
    <p style="color:#526676;font-size:13px">${footer}</p>
    </td></tr></table></td></tr></table></body></html>`,
  };
}

async function deliver(
  send: typeof fetch,
  apiKey: string,
  key: string,
  message: object,
  retry = false,
  archive?: (key:string, mail:unknown)=>Promise<void>,
) {
  const body = JSON.stringify(message);
  for (let i = 0; i < (retry ? 2 : 1); i++) {
    try {
      const response = await send('https://api.resend.com/emails', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(retry ? 4000 : 9000),
        headers: {
          Authorization: 'Bearer ' + apiKey,
          'Content-Type': 'application/json',
          'Idempotency-Key': key,
        },
        body,
      });
      if (response.ok) {
       const providerId=(await response.json())?.id;
       if(providerId&&archive)await archive(providerId,message).catch(()=>console.error('Archive unavailable'));
       return Boolean(providerId);
      }
      if (response.status < 500 && response.status !== 429) return false;
    } catch {
      // A timeout can occur after acceptance. Reuse the same key and body.
    }
    if (retry && i === 0)
      await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  return false;
}

type Attempt = (lease: string, accepted: boolean) => Promise<unknown>;
export async function notifyTutorTeam(
  id: string,
  apiKey: string | undefined,
  attempt: Attempt,
  send = fetch,
  applicant?: Applicant,
  archive?: (key:string, mail:unknown)=>Promise<void>,
) {
  if (!apiKey) return false;
  try {
    const lease = crypto.randomUUID();
    const record = (await attempt(lease, false)) as Summary | null;
    if (!record || !/^UP-[A-F0-9]{12}$/.test(record.reference)) return false;
    // The database lease bounds retries to 23 hours. HR-only retries never
    // supply a recipient. The existing acceptance flag tracks HR mail alone.
    const team = deliver(send, apiKey, 'tutor-jobs/' + id, tutorMail(record),false,archive);
    if (
      applicant?.reference === record.reference &&
      tutorMailboxValid(applicant.email)
    ) {
      const sent = await deliver(
        send,
        apiKey,
        'tutor-confirmation/' + id,
        confirmation(record, applicant.email),
        true,archive,
      );
      if (!sent)
        console.warn('Tutor confirmation unconfirmed', record.reference);
    }
    if (!(await team)) return false;
    return (await attempt(lease, true)) === true;
  } catch {
    return false;
  }
}
