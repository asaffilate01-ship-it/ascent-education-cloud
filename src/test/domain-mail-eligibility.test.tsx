import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { canRequestDomainMail } from '@/lib/domainMailAccess';
import CommunicationsWorkspace from '@/pages/messaging/CommunicationsWorkspace';

const fixture = vi.hoisted(() => ({
  user: { id: 'fixture', tenantId: 'centre', email: 'learner@example.invalid', role: 'student', roles: ['student'] },
  session: { user: { id: 'fixture' } },
  level: vi.fn(), factors: vi.fn(), rpc: vi.fn(),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: fixture.user, session: fixture.session }) }));
vi.mock('@/components/layout/DashboardLayout', () => ({ default: ({ children }: any) => <main>{children}</main> }));
vi.mock('@/components/DomainMail', () => ({ domainMailEnabled: true, DomainMail: () => <p>Protected inbox</p> }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { mfa: { getAuthenticatorAssuranceLevel: fixture.level, listFactors: fixture.factors } } } }));
vi.mock('@/lib/db', () => ({ db: { rpc: fixture.rpc, from: () => {
  const q: any = { select: () => q, eq: () => q, is: () => q, order: () => q, limit: () => q, range: () => q, then: (resolve: any) => Promise.resolve({ data: [], error: null }).then(resolve) };
  return q;
} } }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
const open = (role: string, email: string, aal = 'aal1') => {
  fixture.user = { id: 'fixture', tenantId: 'centre', email, role, roles: [role] };
  fixture.rpc.mockResolvedValue({ data: [], error: null });
  fixture.level.mockResolvedValue({ data: { currentLevel: aal } });
  fixture.factors.mockResolvedValue({ data: { totp: [] } });
  render(<MemoryRouter><CommunicationsWorkspace /></MemoryRouter>);
};
it.each(['student', 'parent_guardian', 'lecturer'])('does not request email MFA for a %s without domain mail', async role => {
  open(role, 'learner@example.invalid');
  expect(await screen.findByText('No shared inbox is assigned to this role.')).toBeVisible();
  expect(screen.queryByText('Verify email access')).toBeNull();
  expect(fixture.level).not.toHaveBeenCalled();
  expect(fixture.rpc).not.toHaveBeenCalledWith('uni_email_history', expect.anything());
});
it.each([['admissions_admin', 'admin@unipathway.pk'], ['hr_officer', 'jobs@unipathway.pk'], ['hr_officer', 'delegate@example.invalid'], ['lecturer', 'teacher@unipathway.pk']])('keeps MFA for eligible %s %s', async (role, email) => {
  open(role, email);
  expect(await screen.findByText(/Set up two-factor authentication under Security/)).toBeVisible();
  expect(screen.queryByText('Protected inbox')).toBeNull();
});
it('opens the inbox only after session assurance passes', async () => {
  open('hr_officer', 'jobs@unipathway.pk', 'aal2');
  expect(await screen.findByText('Protected inbox')).toBeVisible();
});
it('fails closed without a centre or verified active role and rejects lookalike domains', () => {
  const user = { id: 'fixture', tenantId: 'centre', email: 'admin@unipathway.pk', role: 'admissions_admin', roles: ['admissions_admin'] };
  expect(canRequestDomainMail(user)).toBe(true);
  expect(canRequestDomainMail({ ...user, tenantId: undefined })).toBe(false);
  expect(canRequestDomainMail({ ...user, roles: ['student'] })).toBe(false);
  expect(canRequestDomainMail({ ...user, role: 'student', roles: ['student'], email: 'a@unipathway.pk.invalid' })).toBe(false);
  expect(canRequestDomainMail(null)).toBe(false);
});