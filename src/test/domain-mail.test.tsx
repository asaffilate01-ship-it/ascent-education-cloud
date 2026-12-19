import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { afterEach, it, expect, vi } from 'vitest';
import { DomainMail } from '@/components/DomainMail';
import {
  archiveActive,
  archiveEmail,
} from '../../supabase/functions/_shared/archive-email';
import { notifyTutorTeam } from '../../supabase/functions/_shared/tutor-mail';
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/lib/db', () => ({ db: { rpc } }));
afterEach(() => {
  cleanup();
  rpc.mockReset();
});
it('separates denial from empty mail and renders only literal text', async () => {
  const msg = {
    subject: 'Lesson',
    id: 'sample',
    direction: 'outbound',
    addresses: 'example@example.invalid',
    occurred: new Date().toISOString(),
  };
  rpc
    .mockResolvedValueOnce({ error: { code: '42501' } })
    .mockResolvedValueOnce({ data: { items: [msg], unread: 0 } })
    .mockResolvedValueOnce({
      data: { ...msg, body: '<img src="https://example.invalid">' },
    });
  render(<DomainMail centre="one" />);
  expect(await screen.findByRole('alert')).toHaveTextContent('two-step');
  fireEvent.click(screen.getByText('Sent'));
  fireEvent.click(await screen.findByText('Lesson'));
  expect(await screen.findByText(/<img/)).toBeVisible();
  expect(screen.queryByRole('img')).toBeNull();
  expect(rpc).toHaveBeenLastCalledWith(
    'uni_email_history',
    expect.objectContaining({
      p_centre: 'one',
      p_folder: 'outbound',
      p_message: 'sample',
      p_audit: false,
    }),
  );
});
it('retains accepted tutor messages without replaying a send on archive failure', async () => {
  const ref = 'UP-123456789ABC';
  const fake = vi.fn(async () => Response.json({ id: crypto.randomUUID() }));
  const write = vi.fn(async () => true);
  const ok = await notifyTutorTeam(
    'test',
    'fake',
    async (_, accepted) =>
      accepted || {
        name: 'Example',
        reference: ref,
        subjects: [],
        modes: [],
        slots: [],
        years: '3',
      },
    fake,
    { reference: ref, email: 'applicant@example.org' },
    async (key, mail) => {
      await archiveEmail(write, key, mail);
      throw Error('archive unavailable');
    },
  );
  expect(ok).toBe(true);
  expect(fake).toHaveBeenCalledTimes(2);
  expect(write).toHaveBeenCalledTimes(2);
  expect(write).toHaveBeenCalledWith(
    expect.objectContaining({
      source: 'resend',
      direction: 'outbound',
      addresses: 'applicant@example.org',
      mailbox: 'jobs@unipathway.pk',
    }),
  );
});
it('limits automatic capture to this project and honours an explicit pause', () => {
  const url = 'https://sthrhcmjypwuorlbscfw.supabase.co';
  expect(archiveActive(url)).toBe(true);
  expect(archiveActive(url, 'false')).toBe(false);
  expect(archiveActive(url + '.invalid')).toBe(false);
});
it('shows the audit history only in the authorised audit view', async () => {
  const msg = {
    id: 'mail',
    subject: 'Sent message',
    occurred: new Date().toISOString(),
    direction: 'outbound',
  };
  rpc
    .mockResolvedValueOnce({ data: { items: [], canAudit: true, unread: 0 } })
    .mockResolvedValueOnce({
      data: { items: [msg], canAudit: true, unread: 0 },
    })
    .mockResolvedValueOnce({
      data: {
        ...msg,
        body: 'Sent text',
        history: [{ audit: true, actor: 'test user', opened: msg.occurred }],
      },
    });
  render(<DomainMail centre="one" />);
  fireEvent.click(await screen.findByText('Domain archive'));
  fireEvent.click(await screen.findByText('Sent message'));
  fireEvent.click(await screen.findByText('Access history'));
  expect(screen.getByText('Account test user')).toBeVisible();
  expect(rpc).toHaveBeenLastCalledWith(
    'uni_email_history',
    expect.objectContaining({ p_audit: true, p_message: 'mail' }),
  );
});

it('refreshes an assigned inbox without replaying message opens and clears revoked mail', async () => {
  const msg = {
    id: 'job',
    subject: 'Interview time',
    direction: 'inbound',
    occurred: new Date().toISOString(),
    sender: 'fixture@example.invalid',
  };
  const list = {
    items: [msg],
    unread: 1,
    assignedInbox: 'jobs@unipathway.pk',
    canAudit: false,
  };
  rpc
    .mockResolvedValueOnce({ data: list })
    .mockResolvedValueOnce({ data: { ...msg, body: 'Example body' } })
    .mockResolvedValueOnce({ data: list })
    .mockResolvedValueOnce({ error: { code: '42501' } });
  render(<DomainMail centre="one" />);
  expect(await screen.findByText('jobs@unipathway.pk')).toBeVisible();
  expect(screen.queryByText('Domain archive')).toBeNull();
  fireEvent.click(screen.getByText(/Interview time/));
  expect(await screen.findByText('Example body')).toBeVisible();
  fireEvent(document, new Event('visibilitychange'));
  expect(rpc).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByText('Back to list'));
  expect(await screen.findByText(/Interview time/)).toBeVisible();
  fireEvent(document, new Event('visibilitychange'));
  expect(await screen.findByRole('alert')).toHaveTextContent('two-step');
  expect(screen.queryByText(/Interview time/)).toBeNull();
});
