import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ReceiptList } from '@/components/admissions/EmailReceipts';
import {
  enquiryReference,
  tuitionQuoteLead,
} from '@/components/admissions/FamilyEnquiry';
import { MemoryRouter } from 'react-router-dom';
import RoleRail from '@/components/school/RoleRail';
import { KNOWN_UNIPATHWAY_ROLES } from '@/lib/roleMembership';
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/lib/db', () => ({ db: { rpc } }));
vi.mock('@/components/auth/RecruitmentVerification', () => ({
  default: () => null,
}));
afterEach(() => {
  cleanup();
  rpc.mockReset();
});
const row = {
  reference: 'facab519-7a29-412d-9537-6ea01ec51626',
  received: '2026-12-18T08:00:00Z',
  staff_accepted: true,
  family_accepted: false,
};
it('filters receipts and locates the exact reference without showing provider IDs', async () => {
  const find = vi.fn();
  rpc.mockResolvedValue({ data: [{ ...row, team_email_id: 'hidden' }] });
  render(<ReceiptList centre="A" find={find} />);
  expect(await screen.findByText('Family · Unconfirmed')).toBeVisible();
  expect(screen.queryByText('hidden')).toBeNull();
  fireEvent.click(screen.getByLabelText(/Only unconfirmed/));
  fireEvent.click(await screen.findByText('Find enquiry'));
  expect(rpc).toHaveBeenLastCalledWith('admissions_email_status', {
    p_centre: 'A',
    p_pending: true,
    p_offset: 0,
  });
  expect(find).toHaveBeenCalledWith(row.reference);
  const lead = {
    source: 'contact_form',
    notes:
      'Subject: Course interest - Class 9\n\nApplicant message: Physics · Quote requested · 3 × 45 min weekly\n\nPrivacy notice acknowledged: yes\nReference: ' +
      row.reference,
  };
  expect(enquiryReference(lead)).toBe(row.reference);
  expect(tuitionQuoteLead(lead)).toBe(true);
  expect(
    tuitionQuoteLead({
      ...lead,
      notes: lead.notes.replace('Quote requested', 'PKR 3,000/month'),
    }),
  ).toBe(false);
});
it('clears old email state on denied refresh', async () => {
  rpc
    .mockResolvedValueOnce({ data: [row] })
    .mockResolvedValueOnce({ error: { code: '42501' } });
  render(<ReceiptList centre="A" find={() => {}} />);
  await screen.findByText(row.reference);
  fireEvent.click(screen.getByText('Refresh email status'));
  expect(await screen.findByRole('alert')).toBeVisible();
  expect(screen.queryByText(row.reference)).toBeNull();
});
it.each(KNOWN_UNIPATHWAY_ROLES)(
  'offers working quick navigation for %s',
  (role) => {
    const search = vi.fn();
    render(
      <MemoryRouter>
        <RoleRail role={role} home="/home" search={search} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByText('Quick workspace actions'));
    const links = screen
      .getAllByRole('link')
      .map((link) => link.getAttribute('href'));
    expect(links[0]).toBe('/home');
    expect(links.length).toBeGreaterThan(1);
    expect(new Set(links).size).toEqual(links.length);
    fireEvent.click(
      screen.getByRole('button', { name: 'Find more workspace pages' }),
    );
    expect(search).toHaveBeenCalledOnce();
  },
);
