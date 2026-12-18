import { afterEach, expect, it, vi } from 'vitest';
import {
  cleanup,
  render,
  screen,
  fireEvent,
  within,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LabPlanner from '@/components/labs/interactive/LabPlanner';
import ProgrammePreview from '@/components/promo/ProgrammePreview';
import AcquisitionCampaignLinks from '@/components/promo/AcquisitionCampaignLinks';
import TutorPreparation from '@/components/promo/TutorPreparation';
import WorkspaceShortcuts from '@/components/layout/WorkspaceShortcuts';
import { callCoach } from '@/lib/labs/labApi';
import { DASHBOARD_SHORTCUTS } from '@/lib/dashboardNavigation';
import { KNOWN_UNIPATHWAY_ROLES } from '@/lib/roleMembership';
vi.mock('@/lib/labs/labApi', () => ({ callCoach: vi.fn() }));
const viewer = vi.hoisted(() => ({
  id: 'user',
  tenantId: 't',
  role: 'student',
  roles: ['student'],
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: viewer }),
  ROLE_HOME: new Proxy({}, { get: () => '/home' }),
}));
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.clearAllMocks();
});
it('keeps home preferences inside the active role and ignores unlisted paths', () => {
  for (const role of KNOWN_UNIPATHWAY_ROLES) {
    viewer.role = role;
    viewer.roles = [role];
    const choices = DASHBOARD_SHORTCUTS[role];
    const mount = () =>
      render(
        <MemoryRouter initialEntries={['/home']}>
          <WorkspaceShortcuts />
        </MemoryRouter>,
      );
    mount();
    const nav = screen.getByRole('navigation', {
      name: 'Dashboard quick actions',
    });
    expect(within(nav).getAllByRole('link')[0]).toHaveAttribute(
      'href',
      choices[0][1],
    );
    fireEvent.change(screen.getByLabelText('First action for this tab'), {
      target: { value: choices[1][1] },
    });
    cleanup();
    mount();
    expect(
      within(
        screen.getByRole('navigation', { name: 'Dashboard quick actions' }),
      ).getAllByRole('link')[0],
    ).toHaveAttribute('href', choices[1][1]);
    cleanup();
  }
  viewer.roles = [];
  mountDenied();
  function mountDenied() {
    render(
      <MemoryRouter initialEntries={['/home']}>
        <WorkspaceShortcuts />
      </MemoryRouter>,
    );
    expect(screen.queryByRole('navigation')).toBeNull();
  }
});
it('offers a sample without transmitting answers and keeps channel and mode for a trial', () => {
  for (const programme of ['technology', 'ielts', 'tuition', 'acca'] as const) {
    render(
      <MemoryRouter>
        <ProgrammePreview
          programme={programme}
          market="jhelum"
          mode="online"
          channel="google"
        />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getAllByRole('button')[0]);
    expect(screen.getByText(/Correct\.|Try again\./)).toBeInTheDocument();
    const query = new URL(
      screen
        .getByRole('link', { name: 'Request a trial lesson' })
        .getAttribute('href')!,
      'https://unipathway.pk',
    ).searchParams;
    expect([...query.keys()].sort()).toEqual([
      'channel',
      'market',
      'mode',
      'programme',
    ]);
    expect(query.get('programme')).toBe(programme);
    expect(query.get('mode')).toBe('online');
    if (programme === 'technology') {
      const choice = screen.getByLabelText('Fee example') as HTMLSelectElement;
      const python = Array.from(choice.options).find(
        (o) => o.label === 'Python',
      )!;
      const getQuery = () =>
        new URL(
          screen
            .getByRole('link', { name: 'Request a trial lesson' })
            .getAttribute('href')!,
          'https://unipathway.pk',
        ).searchParams;
      fireEvent.change(choice, { target: { value: python.value } });
      expect(getQuery().get('intro_course')).toBe('python');
      expect([...getQuery().keys()].sort()).toEqual([
        'channel',
        'intro_course',
        'market',
        'mode',
        'programme',
      ]);
      fireEvent.change(choice, { target: { value: '-1' } });
      expect(getQuery().has('intro_course')).toBe(false);
    }
    cleanup();
  }
});
it('keeps tutor links separate and avoids automatic submissions', () => {
  render(
    <MemoryRouter>
      <AcquisitionCampaignLinks />
      <TutorPreparation />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Tutors' }));
  fireEvent.change(screen.getByLabelText('Advertising channel'), {
    target: { value: 'google' },
  });
  expect(screen.getByLabelText('Campaign link')).toHaveValue(
    'https://unipathway.pk/teach-with-us?channel=google',
  );
  expect(screen.queryByLabelText('Programme')).toBeNull();
  fireEvent.click(screen.getByText(/Prepare your teaching application/));
  expect(screen.getByText(/Paste your CV as plain text in step 5/)).toBeVisible();
  expect(screen.getByRole('link', { name: 'Apply to teach now' })).toHaveAttribute(
    'href',
    '/teach-with-us/apply',
  );
  screen.getAllByRole('checkbox').forEach((el) => fireEvent.click(el));
  expect(screen.getByText(/Nothing has been submitted/)).toBeInTheDocument();
});
it('only sends the standard sample and requires review after each edit', async () => {
  const apply = vi.fn();
  vi.mocked(callCoach).mockResolvedValueOnce({
    output: 'Draft with an exit ticket',
  });
  render(<LabPlanner kind="tech" apply={apply} />);
  fireEvent.click(screen.getByText('Prepare a 30-minute lab'));
  const input = screen.getByLabelText('Private working draft');
  const button = screen.getByText('Use topic as session title');
  expect(button).toBeDisabled();
  fireEvent.change(input, { target: { value: 'private content' } });
  expect(screen.getByText('Draft an AI variation')).toBeDisabled();
  fireEvent.click(screen.getByText('Restore sample'));
  fireEvent.click(screen.getByText('Draft an AI variation'));
  await screen.findByDisplayValue('Draft with an exit ticket');
  expect(JSON.stringify(vi.mocked(callCoach).mock.calls)).not.toContain(
    'private content',
  );
  expect(apply).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(button);
  expect(apply).toHaveBeenCalledWith('Python loops');
  fireEvent.change(input, { target: { value: 'modified' } });
  expect(button).toBeDisabled();
});
it('retains a local draft if the model is unavailable', async () => {
  vi.mocked(callCoach).mockRejectedValueOnce(Error());
  render(<LabPlanner kind="language" apply={() => {}} />);
  fireEvent.click(screen.getByText('Prepare a 30-minute lab'));
  fireEvent.click(screen.getByText('Draft an AI variation'));
  await screen.findByText(/No verified AI draft/);
  expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toContain(
    'IELTS speaking',
  );
});
