# UniPathway integration health

The settings and director pages read the current centre's register. They do not run a provider probe. A report is evidence of a check at a point in time. It cannot grant access, approve teaching, clear an acceptance check or activate a service.

## Deployment

1. Run `node scripts/test-integration-health.mjs` against the isolated fixtures. Keep provider workers disabled. The SQL in `scripts/review/integration-health.sql` is a reviewed source for a tracked hosted migration. Committing it alone does not install it.
2. After migration approval, verify that only the service role has application execution rights and that the receipts table has no direct application grants. Compare the register before and after. Do not seed healthy reports.
3. Commission the specific centre and provider through the authorised operations process. Unconfigured, credentials-required and inapplicable rows reject reports. Never change a status merely to pass a check.
4. The approved server worker imports `healthPublisher` from `scripts/lib/integration-health.mjs` with its own environment and trusted Supabase server client. Bind one instance to `UNIPATHWAY_TENANT_ID`, `UNIPATHWAY_INTEGRATION_ID` and `UNIPATHWAY_PROVIDER_KEY`. Only a real production probe worker may set `UNIPATHWAY_ENVIRONMENT=production` and `UNIPATHWAY_HEALTH_REPORTS_ENABLED=true`. Do not pass secrets to the browser.
5. Supply a completed probe with environment, centre, integration, provider, stable UUID event, observed UTC ISO timestamp with milliseconds and signals. Use the exact keys in `requiredSignals`. Only all-success results produce healthy status. The supported signal values are ok, timeout, access_denied, mismatch and unavailable. Missing or unknown values produce incomplete results. Raw provider messages are never forwarded.
6. A service-role report is a trusted attestation. It cannot independently prove whether the originating worker actually ran a remote probe. Keep synthetic runners separate from production credentials. Never relay browser inputs or unverified callbacks.

## Recovery

Retry the same event after an uncertain acknowledgement. A replay cannot renew freshness. Conflicting events and new observations over five minutes old are rejected. Investigate clock drift and run a new authorised probe. Inspect failures through the centre register and restricted operator audit. Disable the worker before rotating its binding. Preserve history. A healthy report expires after 24 hours. If an integration is withdrawn, suspend it through the provider and centre administration process immediately.
