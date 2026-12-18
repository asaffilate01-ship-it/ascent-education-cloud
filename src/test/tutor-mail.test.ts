import { it, expect, vi } from 'vitest';
import {
  notifyTutorTeam,
  tutorMail,
} from '../../supabase/functions/_shared/tutor-mail';
const a = {
  name: 'Example\r\n Tutor',
  subjects: ['Physics'],
  modes: ['Online'],
  slots: ['Monday'],
  years: '3',
  reference: 'UP-123456789ABC',
  cv: 'private-data',
  email: 'private@example.invalid',
};
it('keeps the address fixed and leaves the private record in the LMS', () => {
  const mail = tutorMail(a);
  expect(mail.subject).toBe('Tutor Jobs – Example Tutor');
  expect(mail.to).toEqual(['info@unipathway.pk']);
  expect(mail.text).toContain(a.reference);
  expect(JSON.stringify(mail)).not.toContain('private');
});
it('only confirms on provider acceptance and uses a stable retry key', async () => {
  const attempt = vi.fn(
    async (_lease: string, accepted: boolean) => accepted || a,
  );
  const send = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response('', { status: 503 }))
    .mockResolvedValueOnce(Response.json({ id: 'accepted' }));
  expect(await notifyTutorTeam('same', 'test', attempt, send)).toBe(false);
  expect(attempt).toHaveBeenCalledTimes(1);
  expect(await notifyTutorTeam('same', 'test', attempt, send)).toBe(true);
  expect(attempt.mock.calls[2]).toEqual([attempt.mock.calls[1][0], true]);
  expect(
    send.mock.calls.map((call) =>
      new Headers(call[1]?.headers).get('Idempotency-Key'),
    ),
  ).toEqual(['tutor-jobs/same', 'tutor-jobs/same']);
  expect(await notifyTutorTeam('same', 'test', async () => null, send)).toBe(
    false,
  );
  expect(send).toHaveBeenCalledTimes(2);
});
it('brands the notification and keeps applicant text out of links and markup', () => {
  const mail = tutorMail({
    ...a,
    name: '<img src=x> Tutor',
    subjects: ['Accounting & finance'],
  });
  expect(mail.from).toBe('UniPathway <notifications@unipathway.pk>');
  expect(mail.html).toContain('&lt;img src=x&gt; Tutor');
  expect(mail.html).toContain('Accounting &amp; finance');
  expect(mail.html.match(/<img\b/g)).toHaveLength(1);
  expect(mail.html).toContain(
    '<img src="https://unipathway.pk/brand/unipathway-email.png" alt="UniPathway"',
  );
  expect(mail.html).not.toMatch(/<img src=x|lovable|private/i);
  expect(mail.html).toContain(
    'href="https://unipathway.pk/office/recruitment"',
  );
});
