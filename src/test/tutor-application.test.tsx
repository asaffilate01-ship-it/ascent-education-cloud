import { MemoryRouter } from 'react-router-dom';
import { it, expect } from 'vitest';
import {
  fields,
  emptyForm,
  readTutor,
  slots,
} from '../../supabase/functions/_shared/tutor-form';
import { tutorMatch, compareRate } from '@/lib/tutorMatching';
function fixture() {
  const a = emptyForm();
  for (const f of fields)
    a[f.key] =
      f.type === 'multi' ? [f.options![0]] : (f.options?.[0] ?? 'Example');
  return Object.assign(a, {
    phone: '+92 300 0000000',
    whatsapp: '03000000000',
    email: 'test@example.invalid',
    start: '2027-01-15',
    hours: '12',
    years: '4.5',
    industry: '1',
    consent: 'yes',
    cv: 'Teaching Mathematics, developing lesson planning skills in Jhelum. '
      .repeat(4)
      .trim(),
    subjects: ['Maths', 'AI', 'SQL'],
    tuition: '1000',
    professional: '',
    remote: '5000',
  });
}
it('accepts the complete application and all weekly windows', () => {
  const a = fixture();
  a.slots = slots;
  expect(slots).toHaveLength(28);
  expect(readTutor(a)).toEqual(a);
});
it('rejects files, broken data, forged fields and absent consent', () => {
  for (const patch of [
    { cv: {} },
    { file: 'x' },
    { cv: '%PDF-' + 'A'.repeat(200) },
    { whatsapp: 'invalid' },
    { email: 'x@a.pk,y@b.pk' },
    { email: 'x,y@b.pk' },
    { consent: 'no' },
    { years: '-1' },
    { start: '2027-02-29' },
    { slots: ['Monday'] },
    { modes: ['online only'] },
    { signature: 'another person' },
    { hours: '99' },
    { subjects: ['Maths', 'Maths'] },
    { tuition: '0' },
  ])
    expect(readTutor({ ...fixture(), ...patch })).toBeNull();
});
it('reports CV terms only within declared subjects, with whole-word matches', () => {
  expect(tutorMatch(fixture())).toMatchObject({
    mentioned: ['Maths'],
    check: ['AI', 'SQL'],
  });
});
it('does not mix pay units or infer missing numbers', () => {
  const a = fixture();
  expect(compareRate(a, 'tuition', '1000', '1500')).toBe('Request within band');
  expect(compareRate(a, 'professional', '1000', '1500')).toBe(
    'Rate to discuss',
  );
  expect(compareRate(a, 'remote', '1000', '1500')).toBe('Request above band');
});

import { vi, afterEach } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import TutorInbox from '@/pages/office/TutorInbox';
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/lib/db', () => ({ db: { rpc } }));
afterEach(() => {
  cleanup();
  rpc.mockReset();
});
it('keeps CV details behind an explicit scoped read, saves only a proposed allocation', async () => {
  const form = fixture();
  const row = {
    id: '1',
    state: 'New',
    name: form.name,
    reference: 'UP-000000000000',
    subjects: form.subjects,
    received: '2027-01-01',
  };
  const plan = {
    subject: 'Maths',
    skill: 'Lesson planning',
    mode: 'Online',
    slot: slots[0],
    unit: 'tuition',
    low: '800',
    high: '1200',
  };
  rpc
    .mockResolvedValueOnce({ data: { tenant: 'one', items: [row] } })
    .mockResolvedValueOnce({
      data: { tenant: 'one', ...row, form, revision: 1 },
    })
    .mockResolvedValueOnce({
      data: { tenant: 'one', ...row, form, proposal: plan, revision: 2 },
    });
  render(<MemoryRouter><TutorInbox tenant="one" /></MemoryRouter>);
  expect(rpc).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Find applications'));
  fireEvent.click(await screen.findByRole('button', { name: /Example/ }));
  await screen.findByText('Teaching options for review');
  expect(screen.getByRole('link',{name:'Case file'})).toHaveAttribute('href','/case-files');
  for (const [k, value] of Object.entries(plan).slice(0, 4)) {
    fireEvent.change(screen.getByLabelText('Proposed ' + k), {
      target: { value },
    });
  }
  fireEvent.change(screen.getByLabelText('Minimum'), {
    target: { value: '800' },
  });
  fireEvent.change(screen.getByLabelText('Maximum'), {
    target: { value: '1200' },
  });
  fireEvent.click(screen.getByText('Save proposal'));
  await screen.findByText(/Saved for review/);
  expect(rpc).toHaveBeenLastCalledWith(
    'review_tutor_intake',
    expect.objectContaining({
      p_plan: plan,
      p_action: 'propose',
      p_revision: 1,
    }),
  );
});
it('hides mismatched tenant results', async () => {
  rpc.mockResolvedValueOnce({ data: { tenant: 'two', items: [] } });
  render(<MemoryRouter><TutorInbox tenant="one" /></MemoryRouter>);
  fireEvent.click(screen.getByText('Find applications'));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Unable to verify',
  );
});
