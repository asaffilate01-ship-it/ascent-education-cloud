import { it, expect, vi, afterEach } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  routes,
  boardsFor,
  yearsFor,
  estimate,
  validateChoice,
} from '@/lib/schoolPlanner';
import {
  introductoryPrefill,
  introductoryEnquiryUrl,
} from '@/lib/introductoryLearning';
import { publicSeo } from '@/lib/publicSeo';
import { nativeLearningPath } from '@/lib/native';
import { tuitionSubjects } from '@/lib/launchPhases';
import RevisionCheck from '@/components/school/RevisionCheck';
import TrialTimes from '@/components/school/TrialTimes';
import FamilyConversation from '@/components/guardian/FamilyConversation';
import RoleRail from '@/components/school/RoleRail';
const mock = vi.hoisted(() => ({ rpc: vi.fn(), coach: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/lib/db', () => ({ db: { rpc: mock.rpc } }));
vi.mock('@/lib/labs/labApi', () => ({ callCoach: mock.coach }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
const route = routes.find((r) => r.slug === 'o-levels')!;
const family = {
  slug: route.slug,
  year: 'intl9',
  board: 'Cambridge',
  subjects: ['Physics', 'English'],
  pace: 'Steady practice',
  contact: 'Parent or guardian',
  project: '',
};
it('covers each school page with a valid band, board and SEO entry', () => {
  expect(routes).toHaveLength(15);
  for (const r of routes) {
    expect(publicSeo['/tuition/' + r.slug].description).toContain(r.summary);
    expect(yearsFor(r).length).toBeGreaterThan(0);
    for (const y of yearsFor(r))
      expect(boardsFor(r, y.id).length).toBeGreaterThan(0);
  }
  expect(estimate(route, 'intl9', 'centre', 6, 2)).toBe(48000);
  expect(estimate(route, 'intl12', 'centre', 3)).toBeNull();
  expect(estimate(routes.at(-1)!, 'pk9', 'online', 3)).toBeNull();
  expect(estimate(route, 'intl9', 'online', -1)).toBeNull();
});
it('accepts only consistent course choices and leaves learner details out of links', () => {
  const url = introductoryEnquiryUrl(
    'trial',
    'tuition',
    'jhelum',
    'centre',
    'evening',
    'google',
    'intl9',
  );
  expect(url).not.toMatch(/Physics|guardian|English/);
  const query = new URL(url, 'https://unipathway.pk').searchParams;
  expect(introductoryPrefill(query, { family })?.note).toContain(
    'Physics + English',
  );
  for (const bad of [
    { board: 'Edexcel' },
    { subjects: [] },
    { subjects: ['Physics', 'Mathematics', 'English', 'Biology', 'Chemistry'] },
    { subjects: ['Physics', 'Physics'] },
    { contact: 'test' },
    { project: 'https://example.org' },
    { subjects: ['English', '<script>'] },
    { year: 'pk9' },
  ]) {
    expect(validateChoice({ ...family, ...bad }, 'intl9')).toBeUndefined();
  }
  query.set('area', 'technology');
  expect(introductoryPrefill(query, { family })?.note).not.toContain('Physics');
});
it('restricts new native routes to public destinations', () => {
  for (const { slug } of routes) {
    expect(nativeLearningPath('unipathway://learn/tuition/' + slug)).toBe(
      '/tuition/' + slug,
    );
  }
  expect(nativeLearningPath('unipathway://learn/tuition/unlisted')).toBeNull();
  expect(nativeLearningPath('unipathway://learn/tuition/plan')).toBe(
    '/tuition/plan',
  );
  expect(
    nativeLearningPath('unipathway://learn/prospectus?channel=google'),
  ).toBe('/prospectus?channel=google');
  expect(
    nativeLearningPath('unipathway://learn/tuition/plan?redirect=/admissions'),
  ).toBeNull();
});
it.each([...tuitionSubjects])(
  'offers two local questions without an AI call for %s',
  (subject) => {
    render(<RevisionCheck subjects={[subject]} />);
    fireEvent.click(screen.getAllByRole('button')[0]);
    fireEvent.click(screen.getAllByRole('button')[1]);
    expect(screen.getByText(/of 2 correct/)).toBeTruthy();
    expect(mock.coach).not.toHaveBeenCalled();
  },
);
it('keeps the guest timetable read only and rejects malformed capacity', async () => {
  const slot = {
    id: '11111111-1111-4111-8111-111111111111',
    starts: '2099-04-10T13:00:00Z',
    tutor: 'Example tutor',
    bio: 'Sample introduction',
    available: 1,
  };
  mock.rpc
    .mockResolvedValueOnce({ data: [slot] })
    .mockResolvedValueOnce({ data: [{ ...slot, available: -1 }] });
  render(<TrialTimes track="ics" mode="online" />);
  fireEvent.click(screen.getByText('Check trial times'));
  expect(await screen.findByText('Sample introduction')).toBeTruthy();
  expect(mock.rpc).toHaveBeenCalledWith('school_trial_v2_times', { p_track: 'ics', p_delivery: 'online' });
  expect(screen.queryByText('Reserve one place')).toBeNull();
  fireEvent.click(screen.getByText('Check trial times'));
  expect(
    await screen.findByText(/Availability could not be verified/),
  ).toBeTruthy();
  expect(screen.queryByText('Sample introduction')).toBeNull();
});
it('hides unshared counts and offers Urdu family guidance', () => {
  const view = render(<FamilyConversation lessons={null} feedback={null} />);
  expect(view.container.textContent).toBe('');
  view.rerender(<FamilyConversation lessons={2} feedback={null} />);
  fireEvent.click(screen.getByText('اردو'));
  expect(screen.getByText(/اس ہفتے کے شیڈول/)).toBeTruthy();
  expect(screen.queryByText(/نتائج/)).toBeNull();
});
it('limits the learner rail to student paths', () => {
  render(
    <MemoryRouter>
      <RoleRail role="student" home="/student" search={() => {}} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByText('Quick workspace actions'));
  expect(
    screen
      .getAllByRole('link')
      .every((a) => a.getAttribute('href')?.startsWith('/student')),
  ).toBe(true);
});

