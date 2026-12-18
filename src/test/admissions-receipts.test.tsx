import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import CourseFinder from '@/pages/promo/CourseFinder';
import InternationalEnquiryForm from '@/components/enquiry/InternationalEnquiryForm';
import {
  parsePublicMessage,
  publicMessageEmails,
  MESSAGE_TEAMS,
} from '../../supabase/functions/_shared/unipathway-public-message';
import { deliverAdmissionsMail } from '../../supabase/functions/_shared/admissions-delivery';

const invoke = vi.hoisted(() => vi.fn());
vi.mock('@/lib/publicMessageDelivery', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/publicMessageDelivery')>()),
  PUBLIC_MESSAGE_ROUTING_ENABLED: true,
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke } },
}));
vi.mock('@/components/enquiry/TurnstileChallenge', () => ({
  default: ({ onToken }: { onToken: (token: string) => void }) => (
    <button
      type="button"
      onClick={() => onToken('synthetic-challenge-for-tests')}
    >
      Verify
    </button>
  ),
}));
vi.mock('@/components/PublicNav', () => ({ default: () => null }));
vi.mock('@/components/PublicFooter', () => ({ default: () => null }));
vi.mock('@/components/Seo', () => ({ default: () => null }));
vi.mock('@/hooks/useTenantBranding', () => ({
  useTenantBranding: () => ({ brandName: 'UniPathway' }),
}));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  invoke.mockReset();
});
const accept =
  (receipt = true) =>
  async (endpoint: string, { body }: { body: Record<string, unknown> }) => {
    expect(endpoint).toBe('unipathway-public-message');
    expect(parsePublicMessage(body)).toBeTruthy();
    return {
      data: {
        ok: true,
        recorded: true,
        channel: 'admissions',
        request_id: body.request_id,
        team_accepted: true,
        receipt_accepted: receipt,
        retry_available: true,
      },
    };
  };
it.each([1, 2, 3, 4])(
  'submits %i subjects and retries only missing email',
  async (count) => {
    invoke
      .mockImplementationOnce(accept(false))
      .mockImplementationOnce(accept());
    render(
      <MemoryRouter initialEntries={['/find-a-course?area=tuition']}>
        <CourseFinder />
      </MemoryRouter>,
    );
    const card = within(
      screen
        .getByRole('heading', { name: 'Pakistan board · Class 10' })
        .closest('article')!,
    );
    fireEvent.click(card.getByText('Register interest'));
    const d = within(screen.getByRole('dialog'));
    fireEvent.change(d.getByLabelText(/Parent or guardian name/), {
      target: { value: 'Synthetic Parent' },
    });
    fireEvent.change(d.getByLabelText(/Your email/), {
      target: { value: 'test@example.invalid' },
    });
    for (const subject of [
      'Physics',
      'English',
      'Mathematics',
      'Biology',
    ].slice(0, count))
      fireEvent.click(d.getByLabelText(subject));
    fireEvent.click(d.getByLabelText(/I agree/));
    fireEvent.click(d.getByText('Verify'));
    fireEvent.click(
      d.getByText(count === 2 ? 'Send my interest' : 'Request a tuition quote'),
    );
    await d.findByText(/confirmation email is not yet confirmed/);
    const body = invoke.mock.calls[0][1].body;
    const message = parsePublicMessage(body)!;
    const { team, receipt } = publicMessageEmails(message);
    expect(team.to).toEqual([MESSAGE_TEAMS.admissions]);
    expect(team.reply_to).toBe(body.email);
    expect(team.text).toContain('Physics');
    expect(receipt.to).toEqual([body.email]);
    expect(receipt.reply_to).toBe(MESSAGE_TEAMS.admissions);
    expect(receipt.html).toContain('Hello Synthetic,');
    expect(receipt.html).toContain(
      'https://unipathway.pk/brand/unipathway-email.png',
    );
    expect(receipt.text).toContain(body.request_id);
    expect(receipt.text).not.toContain('Physics');
    expect(receipt.subject).toContain(
      count === 2 ? 'Course interest' : 'Tuition quote request',
    );
    expect(
      parsePublicMessage({
        ...body,
        subject: body.subject + '\nBcc: outsider',
      }),
    ).toBeNull();
    fireEvent.click(d.getByText('Verify'));
    fireEvent.click(d.getByText('Retry same enquiry'));
    await d.findByText('Interest registered');
    expect(d.getByText(new RegExp(body.request_id))).toBeVisible();
    expect(invoke.mock.calls[1][1].body).toEqual(body);
    const send = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: 'team-id' }),
      })
      .mockResolvedValueOnce({ ok: false, status: 400 })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: 'receipt-id' }),
      });
    vi.stubGlobal('fetch', send);
    const row = {
      created_at: new Date().toISOString(),
      team_accepted: false,
      receipt_accepted: false,
    };
    const confirm = vi.fn(async () => true);
    expect(
      await deliverAdmissionsMail(message, 'fake', row, confirm),
    ).toMatchObject({ team: true, receipt: false });
    expect(
      await deliverAdmissionsMail(
        message,
        'fake',
        { ...row, team_accepted: true },
        confirm,
      ),
    ).toMatchObject({ team: true, receipt: true });
    expect(
      await deliverAdmissionsMail(
        message,
        'fake',
        { ...row, created_at: new Date(0).toISOString() },
        confirm,
      ),
    ).toMatchObject({ retryWindow: false });
    expect(
      send.mock.calls.map(([, opts]) => opts.headers['Idempotency-Key']),
    ).toEqual(
      ['team', 'receipt', 'receipt'].map(
        (k) => 'unipathway/' + body.request_id + '/' + k,
      ),
    );
  },
);
it.each(['ielts', 'university'] as const)(
  'routes %s via admissions',
  async (kind) => {
    invoke.mockImplementation(accept());
    render(
      <MemoryRouter>
        <InternationalEnquiryForm kind={kind} />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText(/Full name/), {
      target: { value: 'External Learner' },
    });
    fireEvent.change(screen.getByLabelText(/Email address/), {
      target: { value: 'learner@example.invalid' },
    });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByText('Verify'));
    fireEvent.click(screen.getByText('Request counselling'));
    await screen.findByText('Enquiry received');
    expect(invoke.mock.calls[0][1].body.subject).toBe(
      'Course interest - ' +
        (kind === 'ielts' ? 'IELTS unsure' : 'University UK / Unsure'),
    );
  },
);

it('recognises a planner quote with the subjects already in the plan', () => {
  const mail = parsePublicMessage({
    channel: 'admissions',
    tenant_slug: 'unipathway',
    privacy_acknowledged: true,
    captcha_token: 'synthetic-challenge-for-tests',
    request_id: crypto.randomUUID(),
    name: 'Test Learner',
    email: 'learner@example.invalid',
    subject: 'Course interest - School tuition · Class 9',
    message:
      'Student\nPunjab · Physics · 1 subject · Quote requested · 3 × 45 min weekly · Online',
  });
  expect(publicMessageEmails(mail!).team.subject).toContain(
    'tuition quote request',
  );
});
