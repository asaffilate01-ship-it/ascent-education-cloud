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
export function tutorMail(a: Summary) {
  return {
    from: 'UniPathway <notifications@unipathway.pk>',
    to: [tutorMailbox],
    subject: tutorSubject(a.name),
    text: [
      'A tutor application has been saved in UniPathway.',
      'Reference: ' + a.reference,
      'Subjects: ' + a.subjects.join(', '),
      'Experience (years): ' + a.years,
      'Teaching formats: ' + a.modes.join(', '),
      'Availability (Pakistan time): ' + a.slots.join(', '),
      '',
      'Sign in to https://unipathway.pk/office/recruitment and search for ' +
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
