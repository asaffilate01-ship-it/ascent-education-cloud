// Server only. Each producer is pinned to a single configured centre and integration.
// The producer owns the external probes. Never pass browser or webhook input directly.
export const requiredSignals = Object.freeze({
  microsoft_education: [
    'organiser',
    'class_access',
    'attendance',
    'recording_access',
  ],
  microsoft_entra_graph: ['directory', 'approved_scopes', 'account_mapping'],
  institutional_email: [
    'admissions_delivery',
    'reply_match',
    'private_archive',
  ],
  institutional_payments: ['invoice_link', 'ledger_reconciliation', 'receipt'],
  payment_gateway: ['merchant', 'verified_webhook', 'settlement'],
  stemcoach_sso: ['centre_binding', 'account_link', 'consent', 'sign_in'],
  stemcoach_progress_sync: [
    'centre_binding',
    'consent',
    'progress_receipt',
    'deduplication',
  ],
});
const uuid = (value) =>
  typeof value === 'string' &&
  /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
export function healthPublisher(env, client) {
  if (env.UNIPATHWAY_HEALTH_REPORTS_ENABLED !== 'true')
    return async () => 'disabled';
  const centre = env.UNIPATHWAY_TENANT_ID,
    integration = env.UNIPATHWAY_INTEGRATION_ID,
    provider = env.UNIPATHWAY_PROVIDER_KEY;
  if (
    !uuid(centre) ||
    !uuid(integration) ||
    !Object.hasOwn(requiredSignals, provider) ||
    env.UNIPATHWAY_ENVIRONMENT !== 'production'
  )
    throw Error('Invalid health worker binding');
  return async (report) => {
    if (
      report?.environment !== 'production' ||
      report.centre !== centre ||
      report.integration !== integration ||
      report.provider !== provider ||
      !uuid(report.event)
    )
      throw Error('Unverified health report');
    const observed = Date.parse(report.observed);
    if (
      !Number.isFinite(observed) ||
      new Date(observed).toISOString() !== report.observed
    )
      throw Error('Invalid time');
    const results = requiredSignals[provider].map((k) =>
      Object.hasOwn(report.signals ?? {}, k) ? report.signals[k] : undefined,
    );
    const reason =
      ['access_denied', 'mismatch', 'unavailable', 'timeout'].find((r) =>
        results.includes(r),
      ) ?? (results.every((r) => r === 'ok') ? 'ok' : 'incomplete');
    const outcome =
      reason === 'ok'
        ? 'healthy'
        : reason === 'incomplete'
          ? 'degraded'
          : 'failed';
    const { data, error } = await client.rpc('uni_report_integration_health', {
      p_centre: centre,
      p_integration: integration,
      p_provider: provider,
      p_event: report.event,
      p_observed: report.observed,
      p_outcome: outcome,
      p_reason: reason,
      p_environment: 'production',
    });
    if (error || !['recorded', 'duplicate'].includes(data))
      throw Error('Health report not confirmed');
    return data;
  };
}
