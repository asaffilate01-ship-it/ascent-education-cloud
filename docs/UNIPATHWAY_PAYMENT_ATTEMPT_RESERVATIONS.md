# Durable payment attempts — proposed forward activation

This phase adds a service-only invoice-attempt register. A partial unique index permits exactly one unresolved card attempt per invoice across Stripe and Adyen. Each reservation checks the current student/centre membership, unfunded balance in integer paisa, verified ledger totals and pending manual evidence. Retries reuse an existing attempt; a stale unknown creation or an expired link is not permission to issue a new provider checkout.

The proposed forward SQL is in scripts/activation/unipathway-payment-attempts-forward.sql. It is not a historical migration and must not be applied automatically by the ordinary production deploy pipeline. The actual historical schema and Stripe ledger are exercised in PGlite CI before the forward script. The table is RLS-enabled with no client access. The RPCs use SECURITY INVOKER and only grant service_role execution. A service worker must verify real provider responses; the database cannot establish that an evidence string came from a provider.

## Stripe receipt transaction

The reserved settlement function verifies attempt identity, provider, mode, student, tenant, invoice and exact amount, invokes the original verified Stripe ledger RPC, and closes the attempt in the same transaction. Repeated PaymentIntent delivery is idempotent; failed audit/ledger writes roll back the receipt and reservation state. A different intent cannot settle the completed attempt. A Stripe event does not settle an Adyen link.

## Remaining activation boundary

This SQL is a foundation, not live payment processing. All provider entry points must call the reservation/binding RPC before exposing checkout, then use matching attempt metadata on verified callbacks. Expired or uncertain requests require provider-confirmed closure; a browser cancellation is never enough. Adyen capture/settlement reports and local Raast/wallet adapters still require official merchant specifications and verified receipts.

The reservation index prevents competing participating checkout providers; legacy manual verification, invoice adjustment, pre-existing provider links and any unconverted writer are not yet covered by this index. Do not enable payment initiation until every writer has been reconciled and these cross-path concurrency and refund cases have passed. Do not run the source on Lovable production without backup, reviewed migration history, proper deployment mechanism and independently verified provider/test environment.

References: https://supabase.com/docs/guides/database/functions ; https://docs.adyen.com/account/payments-lifecycle ; https://docs.stripe.com/api/idempotent_requests ; https://docs.stripe.com/api/checkout/sessions/expire .
