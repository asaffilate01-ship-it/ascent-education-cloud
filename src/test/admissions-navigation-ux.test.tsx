import type {ReactNode} from 'react';
import {cleanup, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {MemoryRouter, Route, Routes, useLocation} from 'react-router-dom';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import AdmissionsCRM from '@/pages/admissions/AdmissionsCRM';
import AdmissionsReviewDesk from '@/pages/admissions/AdmissionsReviewDesk';
import {admissionReadiness} from '@/components/admissions/AdmissionsJourney';
import {admissionsPath,admissionRoleWorkflow} from '@/lib/admissionsNavigation';

const mocks = vi.hoisted(() => ({
  user: {id: 'officer', tenantId: 'centre-a', role: 'admissions_admin', roles: ['admissions_admin']} as {id: string; tenantId?: string; role: string; roles: string[]} | null,
  rows: [] as Array<Record<string, unknown>>,
  loading: false,
  error: null as string | null,
  query: vi.fn(),
  refetch: vi.fn(),
  from: vi.fn(),
}));
vi.mock('@/contexts/AuthContext', () => ({useAuth: () => ({user: mocks.user})}));
vi.mock('@/hooks/useSupabaseQuery', () => ({useSupabaseQuery: (table: string, options: unknown) => {
  mocks.query(table, options);
  return {data: mocks.rows, loading: mocks.loading, error: mocks.error, refetch: mocks.refetch};
}}));
vi.mock('@/components/layout/DashboardLayout', () => ({default: ({children, title, actions}: {children: ReactNode; title: string; actions?: ReactNode}) => <main><h1>{title}</h1>{actions}{children}</main>}));
vi.mock('@/components/admissions/AdmissionHandover', () => ({default: () => <section aria-label="Academic handover"/>}));
vi.mock('@/components/admissions/ServiceActivationQueue', () => ({default: () => null}));
vi.mock('@/components/admissions/KanbanBoard', () => ({default: () => <div>Kanban board</div>}));
vi.mock('@/components/modals/AddLeadModal', () => ({default: () => null}));
vi.mock('@/lib/db', () => ({db: {from: mocks.from}}));

const application = (id: string, student_name: string, stage = 'applied', tenant_id = 'centre-a') => ({
  id, student_name, stage, tenant_id,
  email: `${id}@example.invalid`, programme_name: 'Business programme', programme_id: null,
  user_id: null, intake: null, document_checklist: null, counsellor: null,
  source: 'ielts_preparation', destination: 'pakistan', updated_at: '2026-11-01T09:00:00Z',
});

function CurrentAddress() {
  const location = useLocation();
  return <output aria-label="Current address">{location.pathname}{location.search}</output>;
}

function mount(address: string) {
  return render(<MemoryRouter initialEntries={[address]}>
    <CurrentAddress/>
    <Routes>
      {['/admissions', '/admissions/applications', '/director/admissions'].map(path => <Route key={path} path={path} element={<AdmissionsCRM/>}/>)}
      {['/admissions/documents', '/admissions/eligibility', '/admissions/offers', '/admissions/allocations', '/director/allocations'].map(path => <Route key={path} path={path} element={<AdmissionsReviewDesk/>}/>)}
    </Routes>
  </MemoryRouter>);
}

const urlOf = (element: HTMLElement) => new URL(element.getAttribute('href')!, 'https://example.invalid');
const currentUrl = () => new URL(screen.getByLabelText('Current address').textContent!, 'https://example.invalid');
const selectedApplicant = () => within(screen.getByRole('region', {name: 'Selected applicant'}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.user = {id: 'officer', tenantId: 'centre-a', role: 'admissions_admin', roles: ['admissions_admin']};
  mocks.rows = [application('app-a', 'Aisha Khan', 'conditional_offer'), application('app-b', 'Usman Ali', 'under_review')];
  mocks.loading = false;
  mocks.error = null;
});
afterEach(cleanup);

describe('Admissions record navigation', () => {
  it('opens the exact application from mobile and desktop actions for each pipeline stage', () => {
    const expected = [
      ['lead', 'documents', 'Review documents'],
      ['contacted', 'documents', 'Review documents'],
      ['applied', 'documents', 'Review documents'],
      ['qualified', 'eligibility', 'Review eligibility'],
      ['under_review', 'eligibility', 'Review eligibility'],
      ['conditional_offer', 'offers', 'Review offer'],
      ['unconditional_offer', 'offers', 'Review offer'],
      ['deposit_paid', 'offers', 'Review offer'],
      ['enrolled', 'allocations', 'Review allocation'],
      ['lost', 'documents', 'Review application'],
      ['deferred', 'documents', 'Review application'],
    ];
    mocks.rows = expected.map(([stage], index) => application(`app-${index}`, `Applicant ${index}`, stage));
    mount('/admissions');
    const mobile = within(screen.getByRole('region', {name: 'Application task cards'}));
    const desktop = within(screen.getByRole('table'));
    expected.forEach(([, section, label], index) => {
      for (const surface of [mobile, desktop]) {
        const link = surface.getByRole('link', {name: `${label} for Applicant ${index}`});
        expect(urlOf(link).pathname).toBe(`/admissions/${section}`);
        expect(urlOf(link).searchParams.get('application')).toBe(`app-${index}`);
      }
    });
    expect(mocks.query).toHaveBeenCalledWith('applications', expect.objectContaining({enabled: true, filters: [{column: 'tenant_id', operator: 'eq', value: 'centre-a'}]}));
  });

  it('filters centre applications to the exact agent referral source, including deferred referrals',()=>{
    mocks.rows=[{...application('app-r','Referred applicant','deferred'),source:'agent_referral'},application('app-other','Other applicant','applied')];
    mount('/admissions?source=agent&stage=deferred');
    expect(screen.getByRole('combobox',{name:'Filter by lead source'})).toHaveTextContent('Agent referrals');
    expect(screen.getByRole('combobox',{name:'Filter by application stage'})).toHaveTextContent('Deferred');
    const mobile=within(screen.getByRole('region',{name:'Application task cards'}));
    expect(mobile.getByRole('link',{name:'Review application for Referred applicant'})).toBeInTheDocument();
    expect(mobile.queryByText('Other applicant')).toBeNull();
  });
  it('keeps the selected applicant across all four sections and restores pipeline filters', async () => {
    mount('/admissions?q=Aisha&stage=conditional_offer&source=ielts&destination=pakistan');
    const cards = within(screen.getByRole('region', {name: 'Application task cards'}));
    fireEvent.click(cards.getByRole('link', {name: 'Review offer for Aisha Khan'}));
    expect(selectedApplicant().getByRole('heading', {name: 'Aisha Khan'})).toBeInTheDocument();
    expect(selectedApplicant().getByText('Business programme')).toBeInTheDocument();
    expect(selectedApplicant().getByText('app-a@example.invalid')).toBeInTheDocument();
    expect(screen.getByRole('heading', {name: 'One application, nine evidence checks'})).toBeInTheDocument();
    expect(screen.queryByRole('region', {name: 'Choose an applicant'})).not.toBeInTheDocument();
    await screen.findByRole('link', {name: 'Open related workflow: Offer review and acceptance'});

    for (const section of ['Documents', 'Eligibility', 'Offers', 'Allocations']) {
      const nav = within(screen.getByRole('navigation', {name: 'Application review sections'}));
      fireEvent.click(nav.getByRole('link', {name: section}));
      expect(nav.getByRole('link', {name: section})).toHaveAttribute('aria-current', 'page');
      expect(currentUrl().searchParams.get('application')).toBe('app-a');
      expect(currentUrl().searchParams.get('q')).toBe('Aisha');
      expect(selectedApplicant().getByRole('heading', {name: 'Aisha Khan'})).toBeInTheDocument();
    }
    const back = screen.getByRole('link', {name: 'Back to pipeline'});
    expect(urlOf(back).searchParams.has('application')).toBe(false);
    fireEvent.click(back);
    expect(screen.getByRole('searchbox', {name: 'Search applications'})).toHaveValue('Aisha');
    expect(screen.getByRole('combobox', {name: 'Filter by application stage'})).toHaveTextContent('Conditional');
    expect(screen.getByRole('combobox', {name: 'Filter by lead source'})).toHaveTextContent('IELTS enquiries');
    expect(screen.getByRole('combobox', {name: 'Filter by study destination'})).toHaveTextContent('Pakistan');
    expect(screen.queryByRole('link', {name: 'Review eligibility for Usman Ali'})).not.toBeInTheDocument();
  });

  it('preserves a separate applicant search when changing the selected record and section', async () => {
    mount('/admissions/documents?application=app-a&q=Business&stage=applied');
    fireEvent.click(screen.getByRole('button', {name: 'Change applicant'}));
    fireEvent.change(screen.getByRole('textbox', {name: 'Find student, programme or current stage'}), {target: {value: 'Usman'}});
    expect(currentUrl().searchParams.get('application')).toBe('app-a');
    fireEvent.click(screen.getByRole('button', {name: /Usman Ali Business programme/}));
    expect(selectedApplicant().getByRole('heading', {name: 'Usman Ali'})).toBeInTheDocument();
    expect(selectedApplicant().getByRole('heading', {name: 'Usman Ali'})).toHaveFocus();
    expect(currentUrl().searchParams.get('q')).toBe('Business');
    expect(currentUrl().searchParams.get('stage')).toBe('applied');
    expect(currentUrl().searchParams.get('reviewSearch')).toBe('Usman');
    fireEvent.click(screen.getByRole('link', {name: 'Eligibility'}));
    expect(currentUrl().searchParams.get('application')).toBe('app-b');
    fireEvent.click(screen.getByRole('button', {name: 'Change applicant'}));
    expect(screen.getByRole('textbox', {name: 'Find student, programme or current stage'})).toHaveValue('Usman');
    await waitFor(() => expect(screen.getByRole('button', {name: 'Recheck source records'})).toBeEnabled());
  });

  it('adds record context to supported journey links without sending IDs to unrelated workflows', async () => {
    mount('/admissions/offers?application=app-a&q=Business&source=ielts&reviewSearch=Aisha');
    const eligibility = await screen.findByRole('link', {name: 'Open related workflow: Entry and awarding-body eligibility'});
    expect(urlOf(eligibility).searchParams.get('application')).toBe('app-a');
    expect(urlOf(eligibility).searchParams.get('reviewSearch')).toBe('Aisha');
    expect(urlOf(screen.getByRole('link', {name: 'Open related workflow: Offer review and acceptance'})).searchParams.get('application')).toBe('app-a');
    // This legacy document workspace does not consume the current application ID.
    expect(urlOf(screen.getByRole('link', {name: 'Open related workflow: Identity and academic evidence'})).search).toBe('');
    // Admissions Admin is never sent to Director-only pages and retains the exact applicant in the review desk.
    for (const [label,section] of [
      ['Funding, fee schedule and payment','offers'],
      ['Correct modules and lecturer allocation','allocations'],
      ['Intake dates, sessions and invitations','allocations'],
      ['Student ID card and document issuance','documents'],
    ]) {
      const target=urlOf(screen.getByRole('link', {name: `Open related workflow: ${label}`}));
      expect(target.pathname).toBe(`/admissions/${section}`);
      expect(target.searchParams.get('application')).toBe('app-a');
      expect(target.searchParams.get('reviewSearch')).toBe('Aisha');
    }
    expect(screen.getByText(/an authorised finance officer or director must separately approve funding/)).toBeInTheDocument();
    const handover = urlOf(screen.getByRole('link', {name: 'Open related workflow: Academic enrolment'}));
    expect(handover.searchParams.get('q')).toBe('Business');
    expect(handover.searchParams.has('application')).toBe(false);
    expect(handover.searchParams.has('reviewSearch')).toBe(false);
    expect(admissionsPath('/director/allocations', '?application=app-a')).toBe('/director/allocations?application=app-a');
  });

  it('keeps list search and view in the URL for refresh and return navigation', () => {
    mount('/admissions');
    fireEvent.change(screen.getByRole('searchbox', {name: 'Search applications'}), {target: {value: 'Aisha'}});
    expect(currentUrl().searchParams.get('q')).toBe('Aisha');
    fireEvent.click(screen.getByRole('button', {name: 'Kanban view'}));
    expect(currentUrl().searchParams.get('view')).toBe('kanban');
    expect(screen.getByRole('button', {name: 'Kanban view'})).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', {name: 'Table view'}));
    expect(currentUrl().searchParams.has('view')).toBe(false);
    expect(screen.getByRole('button', {name: 'Table view'})).toHaveAttribute('aria-pressed', 'true');
  });

  it('clears only pipeline filters, keeps the selected view and restores focus to the bounded search', () => {
    mount('/admissions?q=NoMatch&stage=applied&source=ielts&destination=uk&view=kanban&keep=record');
    const search = screen.getByRole('searchbox', {name: 'Search applications'});
    expect(screen.getByRole('status', {name: 'Application results'})).toHaveTextContent('0 of 2 applications match');
    fireEvent.click(screen.getByRole('button', {name: 'Clear filters'}));
    expect(search).toHaveFocus();
    expect(search).toHaveValue('');
    const params = currentUrl().searchParams;
    for (const key of ['q', 'stage', 'source', 'destination']) expect(params.has(key)).toBe(false);
    expect(params.get('view')).toBe('kanban');
    expect(params.get('keep')).toBe('record');
    expect(screen.getByRole('status', {name: 'Application results'})).toHaveTextContent('2 of 2 applications match');
    fireEvent.change(search, {target: {value: 'x'.repeat(140)}});
    expect(currentUrl().searchParams.get('q')).toHaveLength(120);
    expect(search).toHaveValue('x'.repeat(120));
  });

  it('keeps pipeline context on consultation review links without substituting another applicant', () => {
    mocks.rows = [{...application('consultation-a', 'Sara Khan', 'lead'), source: 'contact_form',
      notes: 'Subject: Education consultation\n\nI would like to request an initial education consultation.\nPreferred destination: United Kingdom\nMeeting preference: Online consultation\nPreferred time window: Morning (Pakistan time)'}];
    mount('/admissions?q=Business&stage=applied&source=consultation&destination=uk&view=kanban');
    const target = urlOf(screen.getByRole('link', {name: 'Review consultation request for Sara Khan'}));
    expect(target.pathname).toBe('/admissions/documents');
    expect(Object.fromEntries(target.searchParams)).toEqual({q: 'Business', stage: 'applied', source: 'consultation', destination: 'uk', view: 'kanban', application: 'consultation-a'});
  });

  it('distinguishes an empty centre from a filtered queue and refreshes the application source', () => {
    mocks.rows = [];
    mount('/admissions');
    expect(within(screen.getByRole('region', {name: 'Application task cards'})).getByText('No applications have been recorded for this centre.')).toBeInTheDocument();
    expect(screen.queryByText('No applications match your filters.')).not.toBeInTheDocument();
    expect(screen.getByRole('status', {name: 'Application results'})).toHaveTextContent('0 of 0 applications match');
    fireEvent.click(screen.getByRole('button', {name: 'Refresh applications'}));
    expect(mocks.refetch).toHaveBeenCalledOnce();
  });
});

describe('Admissions selection boundaries', () => {
  for (const user of [
    {id: 'officer', role: 'admissions_admin', roles: ['admissions_admin']},
    {id: 'officer', tenantId: 'centre-a', role: 'student', roles: ['student', 'admissions_admin']},
    {id: 'officer', tenantId: 'centre-a', role: 'admissions_admin', roles: ['student']},
    null,
  ]) it(`does not expose applicant details for an unassigned or denied session: ${JSON.stringify(user)}`, () => {
    mocks.user = user;
    mount('/admissions/documents?application=app-a');
    expect(screen.getByRole('alert')).toHaveTextContent('A verified Admissions Admin or Centre Director role and a centre assignment are required.');
    expect(screen.queryByText('Aisha Khan')).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation', {name: 'Application review sections'})).not.toBeInTheDocument();
    expect(mocks.query).toHaveBeenCalledWith('applications', expect.objectContaining({enabled: false}));
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('does not disclose an application from another centre or propagate its ID after a complete read', () => {
    mocks.rows.push(application('foreign-app', 'Foreign applicant', 'applied', 'centre-b'));
    mount('/admissions/documents?application=foreign-app');
    expect(screen.getByText('This application is not available in your assigned centre. Choose an application below.')).toBeInTheDocument();
    expect(screen.queryByText('Foreign applicant')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', {name: 'Selected applicant'})).not.toBeInTheDocument();
    for (const link of within(screen.getByRole('navigation', {name: 'Application review sections'})).getAllByRole('link')) {
      expect(urlOf(link).searchParams.has('application')).toBe(false);
    }
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it.each(['loading', 'error'])('withholds stale applicant details during a %s state and retains the requested selection for recovery', state => {
    mocks.loading = state === 'loading';
    mocks.error = state === 'error' ? 'Read failed' : null;
    mount('/admissions/documents?application=app-a');
    expect(screen.queryByRole('region', {name: 'Selected applicant'})).not.toBeInTheDocument();
    expect(screen.queryByText('Aisha Khan')).not.toBeInTheDocument();
    expect(urlOf(screen.getByRole('link', {name: 'Offers'})).searchParams.get('application')).toBe('app-a');
    expect(mocks.from).not.toHaveBeenCalled();
    if (state === 'error') {
      fireEvent.click(screen.getByRole('button', {name: 'Retry'}));
      expect(mocks.refetch).toHaveBeenCalledOnce();
    }
  });

  it('leaves nine evidence checks and exact academic handover requirements intact', () => {
    const app = {...application('app-a', 'Aisha Khan', 'deposit_paid'), programme_id: 'programme-a'};
    const evidence = {kyc: [], signatures: [], modules: [], lectures: [], enrolments: [{id: 'other', status: 'active', application_id: 'other-application', programme_id: 'programme-a'}], invoices: [{id: 'invoice', amount: 100, paid: 100, status: 'paid', sponsor_amount: null, sponsor_paid: null, sponsor_reference: null}]};
    const checks = admissionReadiness(app, evidence);
    expect(checks).toHaveLength(9);
    expect(checks.find(check => check.key === 'enrolment')?.status).toBe('review');
    expect(checks.find(check => check.key === 'funding')?.detail).toContain('do not prove funding approval or payment settlement');
    expect(checks.find(check => check.key === 'offer')?.status).toBe('manual');
    expect(checks.find(check => check.key === 'funding')?.status).toBe('manual');
  });
});

describe('role-safe admission service handoffs',()=>{
  it('does not send admissions staff into Director-only workflows or lose the reviewed applicant',()=>{
    const expected:Record<string,string>={
      '/director/funding':'/admissions/offers',
      '/director/programmes':'/admissions/allocations',
      '/director/schedule':'/admissions/allocations',
      '/director/students':'/admissions/documents',
    };
    for(const [requested,to] of Object.entries(expected)){
      const result=admissionRoleWorkflow(requested,'admissions_admin');
      expect(result.path).toBe(to);
      expect(result.handoff).toBeTruthy();
      const url=new URL(admissionsPath(result.path,'?application=app-a&q=business&reviewSearch=Aisha','app-a'),'https://example.invalid');
      expect(url.searchParams.get('application')).toBe('app-a');
      expect(url.searchParams.get('q')).toBe('business');
    }
  });
  it('preserves authorised director workflows and treats unknown targets conservatively',()=>{
    expect(admissionRoleWorkflow('/director/funding','centre_director')).toEqual({path:'/director/funding',handoff:null});
    expect(admissionRoleWorkflow('/director/schedule','centre_director')).toEqual({path:'/director/schedule',handoff:null});
    expect(admissionRoleWorkflow('/admissions/eligibility','admissions_admin')).toEqual({path:'/admissions/eligibility',handoff:null});
  });
});
