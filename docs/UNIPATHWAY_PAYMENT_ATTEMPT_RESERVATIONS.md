# Durable payment attempts — proposed forward activation

This phase adds a service-only invoice-attempt register. A partial unique index permits exactly one unresolved card attempt per invoice across Stripe and Adyen. Each reservation checks the current student/centre membership, unfunded balance in integer paisa, verified ledger totals and pending manual evidence. Retries reuse an existing attempt; a stale unknown creation or an expired link is not permission to issue a new provider checkout.

The proposed forward SQL is in scripts/activation/unipathway-payment-attempts-forward.sql. It is not a historical migration and must not be applied automatically by the ordinary production deploy pipeline. The actual historical schema and Stripe ledger are exercised in PGlite CI before the forward script. The table is RLS-enabled with no client access. The RPCs use SECURITY INVOKER and only grant service_role execution. A service worker must verify real provider responses; the database cannot establish that an evidence string came from a provider.

## Stripe receipt transaction

The reserved settlement function verifies attempt identity, provider, mode, student, tenant, invoice and exact amount, invokes the original verified Stripe ledger RPC, and closes the attempt in the same transaction. Repeated PaymentIntent delivery is idempotent; failed audit/ledger writes roll back the receipt and reservation state. A different intent cannot settle the completed attempt. A Stripe event does not settle an Adyen link.

## Remaining activation boundary

The Stripe invoice entry point now calls the reservation and binding RPC before exposing checkout, retrieves an already-bound session rather than creating a second one, and places the reserved attempt ID into signed PaymentIntent metadata. The webhook routes reserved events to the atomic receipt RPC. The provider receipt is verified against invoice, tenant, payer, PKR amount, mode, expiry and approved checkout origin. An unresolved attempt never falls back to an unreserved session. Adyen and local provider entry points still need complete reservation, ingestion and reconciliation adapters. Expired or uncertain requests require provider-confirmed closure; a browser cancellation is never enough. Adyen capture/settlement reports and local Raast/wallet adapters still require official merchant specifications and verified receipts.

The reservation index prevents competing participating checkout providers; legacy manual verification, invoice adjustment, pre-existing provider links and any unconverted writer are not yet covered by this index. Do not enable payment initiation until every writer has been reconciled and these cross-path concurrency and refund cases have passed. Do not run the source on Lovable production without backup, reviewed migration history, proper deployment mechanism and independently verified provider/test environment.

References: https://supabase.com/docs/guides/database/functions ; https://docs.adyen.com/account/payments-lifecycle ; https://docs.stripe.com/api/idempotent_requests ; https://docs.stripe.com/api/checkout/sessions/expire .

## Coordinated Stripe activation

New invoice checkout also requires server-side UNIPATHWAY_PAYMENT_RESERVATION_APPROVED=true, after complete writer review and actual provider acceptance. UNIPATHWAY_STRIPE_LEGACY_CALLBACKS_ENABLED=true is only for draining historical unreserved events while UNIPATHWAY_STRIPE_CHECKOUT_ENABLED is off. Before switching, reconcile every pre-existing link, outstanding event and manual evidence record. Reserved callbacks continue to process while new checkout is paused. Do not install the updated webhook on an existing processing endpoint without configuring the environment and safely draining old events. This branch does not enable the gate or apply SQL to Lovable.
