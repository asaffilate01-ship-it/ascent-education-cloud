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
import { processLegacyContact } from '../../supabase/functions/_shared/legacy-contact';

const invoke = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke } },
}));
vi.mock('@/components/PublicNav', () => ({ default: () => null }));
vi.mock('@/components/PublicFooter', () => ({ default: () => null }));
vi.mock('@/components/Seo', () => ({ default: () => null }));
vi.mock('@/hooks/useTenantBranding', () => ({
  useTenantBranding: () => ({ brandName: 'UniPathway' }),
}));
afterEach(() => {
  cleanup();
  invoke.mockReset();
});
function mount() {
  render(
    <MemoryRouter
      initialEntries={['/find-a-course?area=tuition&campaign=recruitment']}
    >
      <CourseFinder />
    </MemoryRouter>,
  );
}
it('carries a parent’s class, fee, subjects and support request through the admissions handler', async () => {
  mount();
  fireEvent.click(screen.getByRole('button', { name: 'Jhelum' }));
  const card = within(
    screen
      .getByRole('heading', { name: 'Pakistan board · Class 10' })
      .closest('article')!,
  );
  expect(card.getByText(/PKR 4,500/)).toBeVisible();
  fireEvent.click(card.getByText('Register interest'));
  const d = within(screen.getByRole('dialog'));
  const enter = (label: RegExp, value: string) =>
    fireEvent.change(d.getByLabelText(label), { target: { value } });
  enter(/Parent or guardian name/, 'Synthetic Parent');
  enter(/Your email/, 'test@example.invalid');
  fireEvent.click(d.getByLabelText('Physics'));
  expect(d.getByText(/1 subject · Request a quote/)).toBeVisible();
  fireEvent.click(d.getByLabelText('English'));
  expect(d.getByRole('status')).toHaveTextContent('PKR 4,500 / month');
  expect(d.getByRole('status')).toHaveTextContent('6 sessions a week');
  expect(d.getByText('Send my interest')).toBeVisible();
  fireEvent.click(d.getByLabelText('Mathematics'));
  expect(d.getByText(/3 subjects · Request a quote/)).toBeVisible();
  fireEvent.click(d.getByLabelText('Biology'));
  expect(d.getByLabelText('Chemistry')).toBeDisabled();
  expect(d.getByText(/4 subjects · Request a quote/)).toBeVisible();
  expect(d.getByText(/12 weekly sessions/)).toBeVisible();
  fireEvent.click(d.getByLabelText(/instalments/));
  fireEvent.click(d.getByLabelText(/I agree/));
  const insertLead = vi.fn(async () => 'record');
  invoke
    .mockResolvedValueOnce({ error: true })
    .mockImplementation(async (endpoint, { body }) => {
      expect(endpoint).toBe('contact-form');
      const result = await processLegacyContact(body, {
        resolveActiveTenant: async (slug) =>
          slug === 'unipathway' ? 'tenant' : null,
        insertLead,
      });
      return { data: result.body };
    });
  fireEvent.click(d.getByText('Request a tuition quote'));
  await d.findByRole('alert');
  expect(d.getByLabelText(/Your email/)).toHaveValue('test@example.invalid');
  fireEvent.click(d.getByText('Request a tuition quote'));
  await d.findByText('Interest registered');
  expect(insertLead).toHaveBeenCalledWith(
    expect.objectContaining({
      tenant_id: 'tenant',
      stage: 'lead',
      notes: expect.stringMatching(
        /Class 10[\s\S]+Parent or guardian[\s\S]+Jhelum[\s\S]+4,500[\s\S]+Physics[\s\S]+Quote requested[\s\S]+12 × 45 min weekly[\s\S]+instalments/,
      ),
    }),
  );
});
it('recovers from a filtered mismatch and finds a course without making an enquiry', () => {
  mount();
  const search = screen.getByRole('searchbox');
  fireEvent.change(search, { target: { value: 'Python' } });
  expect(screen.getByText(/No matches/)).toBeVisible();
  fireEvent.click(screen.getByText('Clear filters'));
  fireEvent.change(search, { target: { value: 'Python' } });
  expect(screen.getByRole('heading', { name: 'Python' })).toBeVisible();
  expect(invoke).not.toHaveBeenCalled();
});

import {
  FamilyEnquiry,
  enquiryTitle,
} from '@/components/admissions/FamilyEnquiry';
it('distinguishes public interest from internal notes and displays submitted text safely', () => {
  const lead = {
    source: 'contact_form',
    notes:
      'Subject: Course interest - IELTS preparation\n\nApplicant message: Parent or guardian\n<test>Physics</test>',
    phone: '0300 1234567',
  };
  expect(enquiryTitle({ ...lead, source: 'other' })).toBe('');
  expect(enquiryTitle({ ...lead, notes: 'Unrelated notes' })).toBe('');
  render(<FamilyEnquiry lead={lead} />);
  fireEvent.click(screen.getByText(/Course interest · IELTS/));
  expect(screen.getByText(/<test>Physics/)).toBeInTheDocument();
  expect(screen.getByRole('link')).toHaveAttribute('href', 'tel:03001234567');
});

it.each([
  [
    'technology',
    'Microsoft Office and Digital Skills',
    'PKR 7,000',
    '36 hours',
    '',
  ],
  [
    'trading',
    'Professional Financial Markets & Trading',
    'PKR 45,000',
    'March 2027',
    '',
  ],
  ['ielts', 'IELTS preparation', 'PKR 18,000', '36 hours', 'General Training'],
  [
    'acca',
    'ACCA · BT, MA, FA',
    'PKR 22,000',
    '54 hours',
    'MA · Management Accounting',
  ],
])(
  'carries the %s Facebook offer through to registration',
  (area, title, fee, duration, focus) => {
    render(
      <MemoryRouter
        initialEntries={[
          '/find-a-course?channel=facebook&area=' + area + '&mode=centre',
        ]}
      >
        <CourseFinder />
      </MemoryRouter>,
    );
    const card = within(
      screen.getByRole('heading', { name: title }).closest('article')!,
    );
    if (focus)
      fireEvent.change(card.getByRole('combobox'), {
        target: { value: focus },
      });
    fireEvent.click(card.getByText('Register interest'));
    const dialog = screen.getByRole('dialog');
    for (const text of [
      title,
      fee,
      duration,
      focus,
      'Facebook',
      'Jhelum',
    ].filter(Boolean))
      expect(dialog).toHaveTextContent(text);
  },
);

it('compares both fees and sends only the chosen fee to the enquiry', () => {
  render(<MemoryRouter initialEntries={['/find-a-course?school=languages']}><CourseFinder /></MemoryRouter>);
  const card = within(screen.getByRole('heading',{name:'IELTS preparation'}).closest('article')!);
  expect(card.getByText('PKR 14,000')).toBeVisible();
  expect(card.getByText('PKR 18,000')).toBeVisible();
  expect(card.getByText('Online costs PKR 4,000 less')).toBeVisible();
  fireEvent.click(card.getByRole('button',{name:/In class/}));
  fireEvent.click(card.getByText('Register interest'));
  expect(screen.getByRole('dialog')).toHaveTextContent('Jhelum · PKR 18,000 / 8-week course');
  expect(screen.getByRole('dialog')).not.toHaveTextContent('PKR 14,000');
});

it('offers course guidance across every school and quotes for unpriced options', () => {
  render(<MemoryRouter initialEntries={['/find-a-course?school=aviation']}><CourseFinder /></MemoryRouter>);
  const filter=screen.getByLabelText('School or academy') as HTMLSelectElement;
  for(const opt of Array.from(filter.options).slice(1)){
    fireEvent.change(filter,{target:{value:opt.value}});
    expect(screen.getAllByRole('article').length).toBeGreaterThan(0);
  }
  fireEvent.change(filter,{target:{value:'travel'}});
  const travel=screen.getAllByRole('article');
  expect(travel).toHaveLength(12);
  const first=within(travel[0]);
  expect(first.getByText('Course details').getAttribute('href')).toContain('/schools/travel/courses?course=');
  expect(first.queryByText(/PKR/)).toBeNull();
  fireEvent.click(first.getByText('Request a fee quote'));
  expect(screen.getByRole('dialog')).toHaveTextContent('itemised fee quote');
});

it('keeps course comparisons across filters and uses the selected mode for budgeting', async()=>{
  sessionStorage.clear();
  render(<MemoryRouter initialEntries={['/find-a-course?school=languages']}><CourseFinder /></MemoryRouter>);
  const card=within(screen.getByRole('heading',{name:'IELTS preparation'}).closest('article')!);
  fireEvent.click(card.getByText('Add to shortlist'));
  fireEvent.click(card.getByText('Study plan, costs and careers'));
  expect(await card.findByText(/Estimated tuition PKR 14,000/)).toBeVisible();
  fireEvent.click(card.getByRole('button',{name:/In class/}));
  expect(card.getByText(/Estimated tuition PKR 18,000/)).toBeVisible();
  fireEvent.change(screen.getByLabelText('School or academy'),{target:{value:'beauty'}});
  const comparison=within(screen.getByRole('region',{name:'Course comparison'}));
  expect(comparison.getByText('IELTS preparation')).toBeVisible();
  fireEvent.click(comparison.getByText('Clear shortlist'));
  expect(screen.queryByRole('region',{name:'Course comparison'})).toBeNull();
});
