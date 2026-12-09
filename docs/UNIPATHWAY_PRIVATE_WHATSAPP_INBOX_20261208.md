# Private WhatsApp admissions intake — source candidate, OFF by default

Replaces the incomplete ingress idea from draft #245 without enabling the earlier auto-reply code. The bilingual public enquiry and user-initiated WhatsApp link from #453 are already on main and remain separate.

## Verified predecessor
Read-only Lovable query on 8 December 2026 confirmed the institutional access RPC, both old WhatsApp tables and this new private schema are absent. All provider and database activation remains pending. The repository's SQL file in scripts/activation is a reviewed forward specification, not a managed migration. Do not run DDL through the Lovable query tool; use the project's managed workflow after independent review, backup and prerequisite installation.

## Data and security
- The new edge route accepts only Meta-signed raw-body text batches from the fixed configured business number and active UniPathway tenant. It validates bounded payloads, recent timestamps and provider IDs. A service-role-only RPC stores the entire batch atomically and ignores duplicate provider message IDs.
- No outbound send, template, automated reply, marketing action, media attachment, LLM call, transcript logging or student-record lookup. The inbox is a triage companion to the approved manual WhatsApp Business process, not a replacement messaging client.
- Access requires the institutional-access RPC plus exact admissions_admin or centre_director role and profile centre. RLS is on; raw private tables and helper are not accessible from browser roles. The staff UI projects the latest 50 messages, masked sender suffixes, review timestamps and no provider IDs. Message text may itself contain personal details; keep private and avoid copying it outside the approved admissions process.
- STOP/opt-out is visibly flagged; this release does not implement a permanent marketing consent register. No marketing or automated replies may be enabled. The 14-day review and purge policy requires institutional approval, notice, data-subject rights and a monitored retention schedule before ingress is enabled; actual retention obligations may differ.

## Activation order
1. Install and verify the institutional access foundation through the managed workflow, including live-session, MFA, role and revocation checks.
2. Rehearse and install the private inbox equivalent through the managed migration workflow. Leave tenant gate disabled. Verify raw privileges and negative JWT tests. Establish a monitored purge worker, provider quotas, incident handling, privacy notice and escalation/opt-out ownership.
3. Deploy the dedicated HMAC-authenticated webhook (JWT disabled only on this Meta callback) with server-only UNIPATHWAY_WA_PRIVATE_INGRESS_ENABLED, UNIPATHWAY_WA_PHONE_NUMBER_ID, UNIPATHWAY_WA_TENANT_ID, UNIPATHWAY_WA_VERIFY_TOKEN and UNIPATHWAY_WA_APP_SECRET. Never expose secrets to the browser or commit them.
4. Test challenge, invalid signature, duplicate/replayed batch, stale timestamp, cross-centre denial, disabled gate, malformed payload, real test-number delivery, retention and staff review. Only then approve the specific centre/number gate and set VITE_UNIPATHWAY_WHATSAPP_PRIVATE_INBOX_ENABLED=true on the approved build. Keep all earlier automation flags off.
5. Review consent/retention and operational delivery separately. This source candidate does not prove that Meta delivery, a provider number, staff training or hosted access is live.

Tests use fictional records only. No persistent hosted changes, provider messages, or Lovable AI calls were made.
