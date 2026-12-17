import { it, expect, vi, afterEach } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { calendarSlot } from '@/lib/studyReminder';
import PracticeRound from '@/components/labs/PracticeRound';
import LabRoster from '@/components/labs/LabRoster';
import CampusPlan from '@/components/security/CampusPlan';
import AcquisitionCampaignLinks from '@/components/promo/AcquisitionCampaignLinks';
import { callCoach, type Participant, type Attempt } from '@/lib/labs/labApi';
vi.mock('@/lib/labs/labApi', () => ({ callCoach: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
const click = (text: string) => fireEvent.click(screen.getByText(text));
it('uses explicit time zones for future classes and omits private metadata', () => {
  const start = '2027-01-14T16:00:00+05:00',
    now = Date.parse('2027-01-12T00:00:00Z');
  const file = calendarSlot(
    { kind: 'class', start, end: '2027-01-14T17:00:00+05:00' },
    now,
  );
  expect(file).toContain('DTSTART:20270114T110000Z\r\nDTEND:20270114T120000Z');
  expect(file).toContain('CLASS:PRIVATE');
  expect(calendarSlot({ kind: 'class', start, end: start }, now)).toBeNull();
  expect(
    calendarSlot({ kind: 'deadline', start: '2027-01-14T16:00' }, now),
  ).toBeNull();
  expect(
    calendarSlot({ kind: 'deadline', start }, Date.parse(start)),
  ).toBeNull();
  expect(calendarSlot({ kind: 'deadline', start }, now)).toContain(
    'TRIGGER:-PT1H',
  );
});
it('queues one retry for repeated mistakes without a trading AI call', () => {
  render(<PracticeRound topic="trading" />);
  click('29');
  click('21');
  click('100');
  click('Continue practice');
  click('Zero');
  click('Continue practice');
  click('25%');
  click('Continue practice');
  expect(screen.getByText(/Review · Simulation/)).toBeTruthy();
  click('100');
  click('Continue practice');
  expect(screen.getByText(/2 of 3 correct/)).toBeTruthy();
  expect(callCoach).not.toHaveBeenCalled();
});
it('calls the coach only by choice and discards unsafe responses', async () => {
  vi.mocked(callCoach).mockResolvedValue({ output: 'https://example.org' });
  render(<PracticeRound topic="tech" />);
  click('24');
  expect(callCoach).not.toHaveBeenCalled();
  click('Get an English and Urdu hint');
  expect(await screen.findByText(/Extra hint unavailable/)).toBeTruthy();
  expect(callCoach).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(/example.org/)).toBeNull();
});
it('resets manual observations on plan change', () => {
  render(<CampusPlan />);
  const field = () => screen.getByLabelText('Guest result');
  fireEvent.change(field(), { target: { value: 'Failed' } });
  expect(screen.getByText(/1 failed/)).toBeTruthy();
  click('Cloud servers');
  expect(field()).toHaveValue('Pending');
  expect(screen.getByText('Tunnel')).toBeTruthy();
});
it('filters the tutor roster and distinguishes unmarked attempts from zero', () => {
  const people = [
    {
      id: '1',
      user_id: 'one',
      display_name: 'A',
      status: 'stuck',
      location: 'remote',
    },
    {
      id: '2',
      user_id: 'two',
      display_name: 'B',
      status: 'done',
      location: 'in_class',
    },
  ] as Participant[];
  const attempts = [
    { user_id: 'one', activity_id: 'x', score: null },
    { user_id: 'two', activity_id: 'x', score: 0 },
  ] as Attempt[];
  render(
    <LabRoster
      people={people}
      attempts={attempts}
      activity="x"
      label={() => 'task'}
      online={() => true}
    />,
  );
  expect(screen.getByText(/current · 0%/)).toBeTruthy();
  fireEvent.change(screen.getByRole('combobox'), {
    target: { value: 'Needs help' },
  });
  expect(screen.queryByText('B')).toBeNull();
  expect(screen.getByText(/current · —/)).toBeTruthy();
});
it('keeps tutor and student Urdu links separate', () => {
  render(
    <MemoryRouter>
      <AcquisitionCampaignLinks />
    </MemoryRouter>,
  );
  click('Urdu advert · اردو');
  const copy = () =>
    screen.getByLabelText('Suggested advert') as HTMLTextAreaElement;
  expect(copy().value).toContain('پاکستان');
  click('Tutors');
  expect(copy().value).toContain(
    'https://unipathway.pk/teach-with-us?channel=facebook',
  );
  expect(copy().lang).toBe('ur');
});
