import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, fireEvent } from '@testing-library/react';
import RecruitmentVerification from '@/components/auth/RecruitmentVerification';

const { mfa, auth } = vi.hoisted(() => ({
  mfa: {
    getAuthenticatorAssuranceLevel: vi.fn(),
    listFactors: vi.fn(),
    challengeAndVerify: vi.fn(),
  },
  auth: { session: { user: { id: 'hr' } }, user: { id: 'hr' } },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: { mfa } },
}));
function page() {
  return (
    <MemoryRouter>
      <RecruitmentVerification>Private records</RecruitmentVerification>
    </MemoryRouter>
  );
}
describe('recruitment access', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    auth.session = { user: { id: 'hr' } };
    mfa.getAuthenticatorAssuranceLevel.mockResolvedValue({
      data: { currentLevel: 'aal1' },
    });
    mfa.listFactors.mockResolvedValue({
      data: { totp: [{ status: 'verified', id: 'app' }] },
    });
  });
  it('prompts for MFA from Communications without revealing private mail', async () => {
    render(<MemoryRouter><RecruitmentVerification mail>Private email</RecruitmentVerification></MemoryRouter>);
    expect(await screen.findByText('Verify email access')).toBeVisible();
    expect(await screen.findByText(/your UniPathway email/)).toBeVisible();
    expect(screen.queryByText('Private email')).toBeNull();
  });
  it('requires admissions enrolment before revealing protected receipts', async () => {
    mfa.listFactors.mockResolvedValue({data:{totp:[]}});
    render(<MemoryRouter><RecruitmentVerification admissions>Private receipts</RecruitmentVerification></MemoryRouter>);
    expect(await screen.findByRole('link',{name:'Open settings'})).toHaveAttribute('href','/settings');
    expect(screen.getByText('Verify admissions access')).toBeVisible();
    expect(screen.queryByText('Private receipts')).toBeNull();
  });
  it('keeps records hidden until a fresh assurance check succeeds', async () => {
    render(page());
    const input = await screen.findByLabelText('Six-digit code');
    expect(screen.queryByText('Private records')).toBeNull();
    mfa.challengeAndVerify
      .mockResolvedValueOnce({ error: {} })
      .mockResolvedValueOnce({ data: {} });
    fireEvent.change(input, { target: { value: '012345' } });
    fireEvent.click(screen.getByText('Verify and continue'));
    await screen.findByRole('alert');
    expect(screen.queryByText('Private records')).toBeNull();
    expect(input).toHaveValue('');
    mfa.getAuthenticatorAssuranceLevel.mockResolvedValue({
      data: { currentLevel: 'aal2' },
    });
    fireEvent.change(input, { target: { value: '123456' } });
    fireEvent.click(screen.getByText('Verify and continue'));
    await screen.findByText('Private records');
    expect(mfa.challengeAndVerify).toHaveBeenCalledWith({
      factorId: 'app',
      code: '123456',
    });
  });
  it('routes unverified factors to settings', async () => {
    mfa.listFactors.mockResolvedValue({
      data: { totp: [{ id: 'app', status: 'unverified' }] },
    });
    render(page());
    expect(await screen.findByText('Open settings')).toHaveAttribute(
      'href',
      '/settings',
    );
    expect(screen.queryByText('Private records')).toBeNull();
  });
  it('locks records again when the session changes or assurance fails', async () => {
    mfa.getAuthenticatorAssuranceLevel
      .mockResolvedValueOnce({ data: { currentLevel: 'aal2' } })
      .mockRejectedValueOnce(Error());
    const view = render(page());
    await screen.findByText('Private records');
    auth.session = { user: { id: 'hr' } };
    view.rerender(page());
    expect(screen.queryByText('Private records')).toBeNull();
    await screen.findByRole('alert');
  });
});
