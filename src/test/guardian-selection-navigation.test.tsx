import {MemoryRouter, useLocation, useNavigate} from 'react-router-dom';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import ParentDashboard from '@/pages/parent/ParentDashboard';
import {GuardianActivity, type Activity} from '@/components/guardian/GuardianAccess';
import type {Student} from '@/lib/guardianResults';

const mocks = vi.hoisted(() => ({rpc: vi.fn(), results: vi.fn(), activity: vi.fn()}));
vi.mock('@/lib/db', () => ({db: {rpc: mocks.rpc}}));
vi.mock('@/contexts/AuthContext', () => ({useAuth: () => ({
  user: {id: 'guardian', tenantId: 'centre', role: 'parent_guardian', roles: ['parent_guardian']},
})}));
vi.mock('@/components/layout/DashboardLayout', () => ({
  default: ({children}: {children: React.ReactNode}) => <main>{children}</main>,
}));
vi.mock('@/components/guardian/GuardianDiscussion', () => ({
  GuardianDiscussion: ({linkId}: {linkId: string}) => <section aria-label="Shared discussion">Discussion for {linkId}</section>,
}));

const unavailable = 'The requested learner could not be verified. Choose a linked learner or refresh the shared records.';
const result = (id: string): Student => ({
  id, verified: true, sharing: true, student_name: `Learner ${id}`,
  results: [{attempt_id: `attempt-${id}`, title: `Calculus practice ${id}`, final_score: id === 'a' ? 73 : 84,
    feedback: `Approved feedback for ${id}`, released_at: '2026-11-29T23:30:00Z', amended: false}],
});
const activity = (id: string): Activity => ({
  id, student_name: `Learner ${id}`, attendance_shared: true, schedule_shared: true, communication_shared: true,
  attendance: [{date: '2026-11-29', status: 'present', module: `Calculus practice ${id}`}],
  schedule: [{title: `Scheduled lesson ${id}`, starts_at: '2026-11-29T23:30:00Z', ends_at: '2026-11-30T00:30:00Z', status: 'scheduled'}],
});

function LocationControls() {
  const location = useLocation(), navigate = useNavigate();
  return <aside>
    <output aria-label="Current address">{location.pathname}{location.search}{location.hash}</output>
    <button onClick={() => navigate(-1)}>Browser back</button>
    <button onClick={() => navigate(1)}>Browser forward</button>
  </aside>;
}

const surfaces = [
  {name: 'results', path: '/parent/progress', component: <ParentDashboard/>, refresh: 'Refresh results',
    first: 'Approved feedback for a', second: 'Approved feedback for b'},
  {name: 'activity', path: '/parent/attendance', component: <GuardianActivity view="attendance"/>, refresh: 'Refresh shared activity',
    first: '2026-11-29 · Calculus practice a · present', second: '2026-11-29 · Calculus practice b · present'},
];

function show(component: React.ReactNode, address: string) {
  return render(<MemoryRouter initialEntries={[address]}>{component}<LocationControls/></MemoryRouter>);
}

beforeEach(() => {
  mocks.rpc.mockReset(); mocks.results.mockReset(); mocks.activity.mockReset();
  mocks.results.mockResolvedValue({data: [result('a'), result('b')], error: null});
  mocks.activity.mockResolvedValue({data: [activity('a'), activity('b')], error: null});
  mocks.rpc.mockImplementation((name: string) => name === 'get_unipathway_guardian_results'
    ? mocks.results() : name === 'get_unipathway_guardian_activity' ? mocks.activity() : Promise.resolve({data: [], error: null}));
});
afterEach(cleanup);

describe.each(surfaces)('guardian $name learner context', surface => {
  it.each(['missing', ''])('does not substitute another learner for explicit unavailable request %j', async requested => {
    const address = `${surface.path}?source=weekly&learner=${requested}#shared-records`;
    show(surface.component, address);
    expect(await screen.findByRole('alert')).toHaveTextContent(unavailable);
    expect(screen.getByLabelText('Learner')).toHaveValue('');
    expect(screen.getByRole('option', {name: 'Choose a learner'})).toBeDisabled();
    expect(screen.queryByText(surface.first)).toBeNull();
    expect(screen.queryByText(surface.second)).toBeNull();
    expect(screen.queryByRole('region', {name: 'Shared discussion'})).toBeNull();
    expect(screen.getByLabelText('Current address')).toHaveTextContent(address);
  });

  it('normalizes a verified default and keeps selection synchronized with browser history', async () => {
    show(surface.component, `${surface.path}?source=weekly#shared-records`);
    await screen.findByText(surface.first);
    await waitFor(() => expect(screen.getByLabelText('Current address')).toHaveTextContent(`${surface.path}?source=weekly&learner=a#shared-records`));
    expect(screen.getByLabelText('Learner')).toHaveValue('a');
    expect(screen.queryByText(surface.second)).toBeNull();
    fireEvent.change(screen.getByLabelText('Learner'), {target: {value: 'b'}});
    expect(await screen.findByText(surface.second)).toBeInTheDocument();
    expect(screen.queryByText(surface.first)).toBeNull();
    expect(screen.getByLabelText('Current address')).toHaveTextContent(`${surface.path}?source=weekly&learner=b#shared-records`);
    fireEvent.click(screen.getByText('Browser back'));
    expect(await screen.findByText(surface.first)).toBeInTheDocument();
    expect(screen.getByLabelText('Learner')).toHaveValue('a');
    expect(screen.queryByText(surface.second)).toBeNull();
    fireEvent.click(screen.getByText('Browser forward'));
    expect(await screen.findByText(surface.second)).toBeInTheDocument();
    expect(screen.getByLabelText('Learner')).toHaveValue('b');
    expect(screen.getByLabelText('Current address')).toHaveTextContent(`${surface.path}?source=weekly&learner=b#shared-records`);
  });

  it('restores only the requested learner when a shared address is reopened', async () => {
    show(surface.component, `${surface.path}?learner=b&source=weekly#shared-records`);
    expect(await screen.findByText(surface.second)).toBeInTheDocument();
    expect(screen.getByLabelText('Learner')).toHaveValue('b');
    expect(screen.queryByText(surface.first)).toBeNull();
  });

  it('withdraws a removed link on refresh and requires an explicit choice of another learner', async () => {
    const read = surface.name === 'results' ? mocks.results : mocks.activity;
    const record = surface.name === 'results' ? result('b') : activity('b');
    show(surface.component, `${surface.path}?learner=a&source=weekly#shared-records`);
    await screen.findByText(surface.first);
    read.mockResolvedValueOnce({data: [record], error: null});
    fireEvent.click(screen.getByText(surface.refresh));
    expect(screen.queryByText(surface.first)).toBeNull();
    expect(await screen.findByRole('alert')).toHaveTextContent(unavailable);
    expect(screen.queryByText(surface.second)).toBeNull();
    expect(screen.getByLabelText('Learner')).toHaveValue('');
    expect(screen.getByLabelText('Current address')).toHaveTextContent(`${surface.path}?learner=a&source=weekly#shared-records`);
    fireEvent.change(screen.getByLabelText('Learner'), {target: {value: 'b'}});
    expect(await screen.findByText(surface.second)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

it('does not mount another learner’s discussion for an unavailable communication link', async () => {
  show(<GuardianActivity view="communication"/>, '/parent/messages?learner=missing');
  expect(await screen.findByRole('alert')).toHaveTextContent(unavailable);
  expect(screen.queryByRole('region', {name: 'Shared discussion'})).toBeNull();
  fireEvent.change(screen.getByLabelText('Learner'), {target: {value: 'b'}});
  expect(await screen.findByRole('region', {name: 'Shared discussion'})).toHaveTextContent('Discussion for b');
  expect(screen.queryByText('Discussion for a')).toBeNull();
});

it('searches released results in any word order and restores focus when cleared', async () => {
  show(<ParentDashboard/>, '/parent/progress?learner=a');
  await screen.findByText('Approved feedback for a');
  const search = screen.getByLabelText('Search released results');
  fireEvent.change(search, {target: {value: 'practice Calculus'}});
  expect(screen.getByText('Calculus practice a')).toBeInTheDocument();
  fireEvent.change(search, {target: {value: 'unknown'}});
  expect(screen.getByText('No released results match this search.')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Clear search'));
  expect(search).toHaveFocus(); expect(search).toHaveValue('');
  expect(screen.getByText('Calculus practice a')).toBeInTheDocument();
  expect(screen.getByText('Released 30 Nov 2026, 04:30 PKT')).toBeInTheDocument();
});

it('searches activity in any word order, restores focus, and distinguishes dates from PKT instants', async () => {
  show(<GuardianActivity/>, '/parent/attendance?learner=a');
  await screen.findByText('2026-11-29 · Calculus practice a · present');
  const search = screen.getByLabelText('Search shared activity');
  fireEvent.change(search, {target: {value: 'present practice Calculus'}});
  expect(screen.getByText('2026-11-29 · Calculus practice a · present')).toBeInTheDocument();
  fireEvent.change(search, {target: {value: 'scheduled a lesson'}});
  expect(screen.getByText('Scheduled lesson a · 30 Nov 2026, 04:30 PKT – 30 Nov 2026, 05:30 PKT · scheduled')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Clear activity search'));
  expect(search).toHaveFocus(); expect(search).toHaveValue('');
  expect(screen.getByText('2026-11-29 · Calculus practice a · present')).toBeInTheDocument();
});
