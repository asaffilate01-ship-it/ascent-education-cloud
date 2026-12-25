import { it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { acceptanceQueue, evidencePlans } from '@/lib/acceptanceActions';
import { AcceptanceQueue } from '@/components/progression/AcceptanceQueue';
import { baselineChecks, type ReadinessCheck } from '@/lib/readiness';
const additional = [
  'awarding_body_claims_verified',
  'ci_main_green',
  'critical_e2e_personas',
  'edge_function_authz_review',
  'exam_controls_verified',
  'generated_types_current',
  'launch_course_packs_approved',
  'live_class_300_workflow',
  'load_test_3000_learners',
  'marker_iqa_capacity',
  'migration_replay_clean',
  'mobile_responsive_smoke',
  'monitoring_alerts_verified',
  'pilot_cohort_complete',
  'placement_partners_verified',
  'private_storage_policy_tests',
  'residential_sop_verified',
  'rls_cross_tenant_negative_tests',
  'safeguarding_policies_approved',
];
const build = (keys: readonly string[], tenant_id: string) =>
  keys.map(
    (check_key, i) =>
      ({
        id: tenant_id + i,
        check_key,
        tenant_id,
        status: 'pending',
        revision: 1,
        evidence_reference: 'private evidence',
        notes: 'confidential',
        checked_by: null,
        checked_at: null,
        valid_until: null,
        category: 'test',
      }) as ReadinessCheck,
  );
const now = Date.now();
it('covers all 65 centre checks and keeps restricted evidence out of staff tasks', () => {
  const a = build([...baselineChecks, ...additional], 'A'),
    b = build(baselineChecks, 'B');
  expect(a.length + b.length).toBe(65);
  expect(Object.keys(evidencePlans).sort()).toEqual(
    a.map((c) => c.check_key).sort(),
  );
  for (const checks of [a, b]) {
    const rows = acceptanceQueue(checks, now);
    expect(rows.filter((r) => r.mandatory)).toHaveLength(14);
    expect(new Set(rows.map((r) => r.draft?.title))).toHaveLength(
      checks.length,
    );
    for (const r of rows) {
      expect(r.current).toBe(false);
      expect(r.draft!.title.length).toBeLessThan(120);
      expect(r.draft!.detail).not.toMatch(/private evidence|confidential/);
    }
  }
  expect(acceptanceQueue(build(['__proto__'], 'A'), now)[0].draft).toBeNull();
});
it('prepares a task for one selected pending requirement without recording a pass', async () => {
  const assign = vi.fn();
  const checks = build(baselineChecks, 'A');
  render(<AcceptanceQueue checks={checks} now={now} assign={assign} />);
  fireEvent.click(screen.getByText(/Collect launch evidence/));
  fireEvent.change(await screen.findByLabelText('Find a check'), {
    target: { value: 'Teams classroom' },
  });
  expect(screen.getByText('Showing 1 of 23 registered checks')).toBeVisible();
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Evidence tasks for teams classroom smoke test',
    }),
  );
  expect(assign).toHaveBeenCalledWith(
    expect.objectContaining({ title: 'Evidence · teams classroom smoke test' }),
  );
  expect(checks.every((c) => c.status === 'pending')).toBe(true);
});
