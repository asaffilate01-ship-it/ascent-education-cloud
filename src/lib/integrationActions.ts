import { integrationCurrent, type ReadinessIntegration } from './readiness';
import { providerNames } from './settingsAccess';

const plans: Record<string, string> = {
  microsoft_education:
    'Verify the organiser, restricted class access, attendance import and recording permissions in the approved Microsoft tenant.',
  microsoft_entra_graph:
    'Verify the directory, approved Graph permissions and staff account mapping before provisioning.',
  institutional_email:
    'Verify admissions delivery, match a reply to the correct case and confirm private archiving. Mailbox access alone is insufficient.',
  institutional_payments:
    'Match the payment to the centre invoice, ledger and receipt. Check recovery before opening checkout.',
  payment_gateway:
    'Check the approved merchant, validated webhook and settlement reconciliation separately from the LMS ledger.',
  stemcoach_sso:
    'Verify the centre binding, learner account link, consent and authorised sign-in.',
  stemcoach_progress_sync:
    'Verify the centre and consent, then check a progress receipt and confirm that a retry leaves a single update.',
};
const issues: Record<string, string> = {
  timeout: 'Provider timed out',
  access_denied: 'Access denied',
  mismatch: 'Records did not match',
  unavailable: 'Service unavailable',
  incomplete: 'Incomplete probe results',
};
export const coreProviders = ['institutional_payments', 'microsoft_education'];
export function requiredServiceGap(
  keys: string[],
  rows: ReadinessIntegration[],
  now: number,
) {
  return keys.some((key) => {
    const r = rows.find((i) => i.integration_key === key);
    return (
      (coreProviders.includes(key) || r?.required_for_launch) &&
      (!r || !integrationCurrent(r, now))
    );
  });
}
export function connectionActions(rows: ReadinessIntegration[], now: number) {
  const keys = new Set([
    ...coreProviders,
    ...rows.filter((r) => r.required_for_launch).map((r) => r.integration_key),
  ]);
  return [...keys]
    .map((key) => {
      const row = rows.find((r) => r.integration_key === key);
      const name = Object.hasOwn(providerNames, key)
        ? providerNames[key]
        : 'Other required integration';
      const current = !!row && integrationCurrent(row, now);
      const state = !row
        ? 'Missing register entry'
        : current
          ? 'Current evidence'
          : row.status === 'healthy'
            ? 'Expired or inconsistent evidence'
            : row.status === 'not_configured'
              ? 'Not configured'
              : row.status === 'credentials_required'
                ? 'Credentials required'
                : row.last_error && Object.hasOwn(issues, row.last_error)
                  ? issues[row.last_error]
                  : 'Verification required';
      const plan = Object.hasOwn(plans, key) ? plans[key] : null;
      return {
        key,
        id: row?.id,
        name,
        current,
        state,
        plan,
        draft:
          plan && !current
            ? {
                title: 'Connection · ' + name,
                detail:
                  plan +
                  ' Use approved test arrangements. Record evidence in the restricted system. Never include credentials or personal data in this task.',
              }
            : null,
      };
    })
    .sort(
      (a, b) =>
        Number(a.current) - Number(b.current) || a.name.localeCompare(b.name),
    );
}
