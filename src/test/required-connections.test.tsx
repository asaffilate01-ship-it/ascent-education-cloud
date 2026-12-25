import { render, fireEvent, screen } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import RequiredConnections from '@/components/progression/RequiredConnections';
import {
  connectionActions,
  requiredServiceGap,
} from '@/lib/integrationActions';
import { readinessGaps, type ReadinessIntegration } from '@/lib/readiness';

const keys = [
  'institutional_payments',
  'microsoft_education',
  'payment_gateway',
  'institutional_email',
  'microsoft_entra_graph',
  'stemcoach_sso',
  'stemcoach_progress_sync',
];
const now = Date.parse('2026-12-25T12:00:00Z');
const rows = keys.map(
  (integration_key, i) =>
    ({
      id: 'site-' + i,
      tenant_id: 'centre',
      integration_key,
      required_for_launch: true,
      category: 'test',
      status: 'not_configured',
      last_health_at: null,
      last_error: null,
    }) as ReadinessIntegration,
);
it('matches all seven primary and two Jhelum requirements without treating missing baseline records as healthy', () => {
  for (const list of [rows, rows.slice(0, 2), []]) {
    const services = connectionActions(list, now);
    expect(services.length).toBe(readinessGaps([], list, now).integrations);
    expect(services.every((s) => s.draft && s.plan && !s.current)).toBe(true);
  }
});
it('keeps a service gap visible after its related academic checks pass', () => {
  const item = {
    ...rows[5],
    status: 'healthy',
    last_health_at: new Date(now - 2000).toISOString(),
  };
  const keys = [item.integration_key];
  expect(requiredServiceGap(keys, [item], now)).toBe(false);
  expect(requiredServiceGap(keys, [item], now + 86400000)).toBe(true);
  expect(
    requiredServiceGap(keys, [{ ...item, last_error: 'sensitive data' }], now),
  ).toBe(true);
  expect(requiredServiceGap(['microsoft_education'], [], now)).toBe(true);
  expect(requiredServiceGap(['optional'], [], now)).toBe(false);
});
it('opens a provider-specific task without copying errors or changing provider status', () => {
  const assign = vi.fn();
  render(
    <RequiredConnections
      rows={rows.map((r) => ({ ...r, last_error: 'sensitive data' }))}
      now={now}
      assign={assign}
    />,
  );
  fireEvent.click(screen.getByText('Required connections · 0 of 7 current'));
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Follow up on StemCoach progress sync',
    }),
  );
  expect(assign.mock.calls[0][0].detail).toContain('progress receipt');
  expect(JSON.stringify(assign.mock.calls)).not.toContain('sensitive data');
  expect(screen.queryByText(/sensitive data/)).toBeNull();
});
