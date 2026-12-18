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

const recipient = {
  email: 'tutor+exam@example.invalid',
  reference: a.reference,
};
function delivery(record = a, statuses = [200, 200]) {
  const attempt = vi.fn(
    async (_lease: string, accepted: boolean) => accepted || record,
  );
  const messages: {
    key: string;
    body: ReturnType<typeof tutorMail> & { reply_to?: string };
  }[] = [];
  const send: typeof fetch = async (_url, init) => {
    messages.push({
      key: new Headers(init?.headers).get('Idempotency-Key')!,
      body: JSON.parse(String(init?.body)),
    });
    return Response.json({ id: 'accepted' }, { status: statuses.shift() });
  };
  return { send, attempt, messages };
}
it('sends a separate branded reference to one applicant after the save', async () => {
  const { send, attempt, messages } = delivery({ ...a, name: 'Ayesha Khan' });
  expect(await notifyTutorTeam('abc', 'key', attempt, send, recipient)).toBe(
    true,
  );
  expect(messages.map((m) => m.key)).toEqual([
    'tutor-jobs/abc',
    'tutor-confirmation/abc',
  ]);
  const mail = messages[1].body;
  expect(mail.to).toEqual([recipient.email]);
  expect(mail.from).toBe('UniPathway Recruitment <jobs@unipathway.pk>');
  expect(mail.reply_to).toBe('jobs@unipathway.pk');
  expect(mail.html).toContain(
    'https://unipathway.pk/brand/unipathway-email.png',
  );
  for (const body of [mail.text, mail.html]) {
    expect(body).toContain('Dear Ayesha Khan,');
    expect(body).toContain(a.reference);
    expect(body).not.toMatch(
      /private|office\/recruitment|Monday|Physics|info@/,
    );
  }
});
it('keeps HR acceptance independent of failed receipts and avoids copying malicious names', async () => {
  const { send, attempt, messages } = delivery(
    { ...a, name: '<img src=x> https://example.invalid' },
    [200, 422],
  );
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    expect(await notifyTutorTeam('abc', 'key', attempt, send, recipient)).toBe(
      true,
    );
    expect(warn).toHaveBeenCalledWith(
      'Tutor confirmation unconfirmed',
      a.reference,
    );
    expect(messages).toHaveLength(2);
    expect(messages[1].body.html).not.toMatch(
      /src=x|https:\/\/example.invalid/,
    );
  } finally {
    warn.mockRestore();
  }
});
it('retries transient applicant errors with the same key even if HR mail fails', async () => {
  const { send, attempt, messages } = delivery(a, [500, 503, 200]);
  expect(await notifyTutorTeam('abc', 'key', attempt, send, recipient)).toBe(
    false,
  );
  expect(messages).toHaveLength(3);
  expect(messages[1]).toEqual(messages[2]);
  expect(attempt).toHaveBeenCalledTimes(1);
});
it('requires a lease and rejects mismatched references, extra recipients and HR-only retries', async () => {
  const { send, attempt, messages } = delivery();
  await notifyTutorTeam('abc', 'key', async () => null, send, recipient);
  expect(messages).toHaveLength(0);
  for (const candidate of [
    undefined,
    { ...recipient, reference: 'UP-ABCDEF123456' },
    { ...recipient, email: 'x@a.pk,y@b.pk' },
  ]) {
    await notifyTutorTeam('abc', 'key', attempt, send, candidate);
  }
  expect(messages.map((m) => m.body.to)).toEqual(
    Array(3).fill(['info@unipathway.pk']),
  );
});
