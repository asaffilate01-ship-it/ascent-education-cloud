import {cleanup, render, screen, within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import type {ComponentType, ReactNode} from 'react';
import ErrorBoundary from '@/components/ErrorBoundary';

const state = vi.hoisted(() => ({
  user: {id: 'learner', tenantId: 'centre', role: 'student', roles: ['student']},
  rpc: vi.fn(),
}));
vi.mock('@/contexts/AuthContext', () => ({useAuth: () => ({user: state.user})}));
vi.mock('@/integrations/supabase/client', () => ({supabase: {rpc: state.rpc}}));

let TechLabAccessGate: ComponentType<{children: ReactNode}>;
beforeEach(async () => {
  state.user = {id: 'learner', tenantId: 'centre', role: 'student', roles: ['student']};
  state.rpc.mockReset().mockResolvedValue({data: [], error: null});
  vi.stubEnv('VITE_UNIPATHWAY_TECH_LAB_ENTITLEMENTS_ENABLED', 'true');
  vi.resetModules();
  ({default: TechLabAccessGate} = await import('@/components/labs/TechLabAccessGate'));
});
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

function mountGate() {
  return render(<MemoryRouter><TechLabAccessGate><main>Authorised lab workspace</main></TechLabAccessGate></MemoryRouter>);
}
function expectFallback(role: 'status' | 'alert') {
  const main = screen.getByRole('main');
  expect(screen.getAllByRole('main')).toHaveLength(1);
  expect(main).toHaveAttribute('tabindex', '-1');
  expect(within(main).getByRole(role)).toBeInTheDocument();
  expect(screen.queryByText('Authorised lab workspace')).toBeNull();
}

it('keeps the lab authorisation loading status inside its own main', () => {
  state.rpc.mockReturnValue(new Promise(() => undefined));
  mountGate(); expectFallback('status');
});

it('preserves the main landmark when the selected role is not permitted', () => {
  state.user = {...state.user, role: 'lecturer', roles: ['lecturer', 'student']};
  mountGate(); expectFallback('alert'); expect(state.rpc).not.toHaveBeenCalled();
});

it.each(['empty', 'failed'])('preserves the main landmark for %s lab authorisation', async result => {
  if (result === 'failed') state.rpc.mockResolvedValue({data: null, error: {message: 'private backend detail'}});
  mountGate(); await screen.findByRole('alert'); expectFallback('alert');
  expect(screen.queryByText('private backend detail')).toBeNull();
});

it('keeps the inactive lab notice inside main without requesting entitlements', async () => {
  vi.stubEnv('VITE_UNIPATHWAY_TECH_LAB_ENTITLEMENTS_ENABLED', 'false');
  vi.resetModules();
  ({default: TechLabAccessGate} = await import('@/components/labs/TechLabAccessGate'));
  mountGate(); expectFallback('status'); expect(state.rpc).not.toHaveBeenCalled();
});

it('leaves main ownership to the authorised lab page after verification', async () => {
  state.rpc.mockResolvedValue({data: [{module_id: '00000000-0000-4000-8000-000000000001'}], error: null});
  mountGate(); await screen.findByText('Authorised lab workspace');
  expect(screen.getAllByRole('main')).toHaveLength(1);
  expect(screen.queryByRole('alert')).toBeNull();
});

it('offers a single focusable main when the full-page error boundary takes over', () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const BrokenPage = (): never => { throw new Error('Test render failure'); };
  try {
    render(<ErrorBoundary><BrokenPage/></ErrorBoundary>);
    const main = screen.getByRole('main');
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(main).toHaveAttribute('tabindex', '-1');
    expect(within(main).getByRole('heading', {name: 'Something went wrong'})).toBeInTheDocument();
    expect(within(main).getByRole('button', {name: 'Try Again'})).toBeInTheDocument();
  } finally { log.mockRestore(); }
});
