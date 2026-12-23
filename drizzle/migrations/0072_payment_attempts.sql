-- Forward port of scripts/activation/unipathway-payment-attempts-forward.sql for the live database.
-- Unchanged apart from: no transaction statements, the closing grant on profiles and user_roles is omitted
-- because the service role already holds it, two supporting indexes, and install checks before and after.
DO $pre$
BEGIN
 IF to_regclass('public.unipathway_payment_attempts') IS NOT NULL
 OR to_regprocedure('public.reserve_unipathway_invoice_payment(uuid,uuid,uuid,text,text,bigint)') IS NOT NULL
 OR to_regprocedure('public.bind_unipathway_invoice_checkout(uuid,text,text,text,timestamptz)') IS NOT NULL
 OR to_regprocedure('public.close_unipathway_unpaid_checkout(uuid,text,text,text,text)') IS NOT NULL
 OR to_regprocedure('public.reconcile_unipathway_reserved_stripe_payment(uuid,text,text,uuid,uuid,uuid,bigint,text,boolean)') IS NOT NULL
 THEN RAISE EXCEPTION 'Payment attempt objects already exist and require reconciliation'; END IF;
 IF to_regclass('public.unipathway_stripe_receipts') IS NULL
 OR to_regprocedure('public.record_unipathway_stripe_payment(text,text,uuid,uuid,uuid,bigint,text,boolean)') IS NULL
 OR NOT has_table_privilege('service_role','public.profiles','SELECT') OR NOT has_table_privilege('service_role','public.user_roles','SELECT')
 THEN RAISE EXCEPTION 'Receipt ledger prerequisites are missing'; END IF;
END $pre$;
-- Proposed forward-only payment activation. Do not run on a live database
-- until the historical Stripe ledger, provider configuration and full
-- integration acceptance have been independently reconciled.
CREATE TABLE public.unipathway_payment_attempts(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 invoice_id uuid NOT NULL REFERENCES public.invoices(id),
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 student_id uuid NOT NULL,
 provider text NOT NULL CHECK(provider IN ('stripe','adyen')),
 mode text NOT NULL CHECK(mode IN ('test','live')),
 amount_minor bigint NOT NULL CHECK(amount_minor BETWEEN 1 AND 9007199254740991),
 currency text NOT NULL DEFAULT 'PKR' CHECK(currency='PKR'),
 status text NOT NULL DEFAULT 'reserved' CHECK(status IN ('reserved','checkout_created','settled','closed_unpaid')),
 provider_reference text,
 provider_expires_at timestamptz,
 close_evidence text,
 settlement_reference text,
 payment_id uuid REFERENCES public.payments(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK((provider_reference IS NULL)=(provider_expires_at IS NULL)),
 CHECK(status <> 'checkout_created' OR provider_reference IS NOT NULL),
 CHECK(status <> 'settled' OR (payment_id IS NOT NULL AND settlement_reference IS NOT NULL AND provider_reference IS NOT NULL)),
 CHECK(status <> 'closed_unpaid' OR (provider_reference IS NOT NULL AND close_evidence IS NOT NULL)),
 UNIQUE(provider,mode,provider_reference),
 UNIQUE(provider,mode,settlement_reference)
);
-- The same invoice cannot start another provider while its outcome is unknown.
-- Time alone never releases an attempt, even after the provider expiry date.
CREATE UNIQUE INDEX unipathway_one_open_payment_attempt ON public.unipathway_payment_attempts(invoice_id)
 WHERE status IN ('reserved','checkout_created');
ALTER TABLE public.unipathway_payment_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.unipathway_payment_attempts FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT,UPDATE ON public.unipathway_payment_attempts TO service_role;

-- Both provider workers and the existing invoice ledger lock the invoice row.
-- All exposed functions use invoker permissions, not elevated user privileges.
CREATE FUNCTION public.reserve_unipathway_invoice_payment(
 p_invoice uuid,p_tenant uuid,p_student uuid,p_provider text,p_mode text,p_amount_minor bigint
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE inv public.invoices%ROWTYPE; a public.unipathway_payment_attempts%ROWTYPE; total numeric;
BEGIN
 IF p_invoice IS NULL OR p_tenant IS NULL OR p_student IS NULL OR p_provider IS NULL OR p_provider NOT IN ('stripe','adyen')
 OR p_mode IS NULL OR p_mode NOT IN ('test','live') OR p_amount_minor IS NULL OR p_amount_minor NOT BETWEEN 1 AND 9007199254740991 THEN
  RAISE EXCEPTION 'Invalid payment reservation';
 END IF;
 SELECT * INTO inv FROM public.invoices WHERE id=p_invoice FOR UPDATE;
 IF NOT FOUND OR inv.tenant_id IS DISTINCT FROM p_tenant OR inv.student_id IS DISTINCT FROM p_student
 OR NOT EXISTS(SELECT 1 FROM public.profiles p JOIN public.user_roles r ON r.user_id=p.user_id AND r.tenant_id=p.tenant_id
   WHERE p.user_id=p_student AND p.tenant_id=p_tenant AND r.role::text='student') THEN
  RAISE EXCEPTION 'Invoice scope or verified learner mismatch' USING ERRCODE='42501';
 END IF;
 IF inv.status::text NOT IN ('pending','partial','overdue') OR inv.amount IS NULL OR inv.paid IS NULL
 OR inv.amount<=0 OR inv.paid<0 OR inv.amount<=inv.paid OR coalesce(inv.sponsor_amount,0)<>0
 OR inv.amount*100<>trunc(inv.amount*100) OR inv.paid*100<>trunc(inv.paid*100)
 OR (inv.amount-inv.paid)*100<>p_amount_minor THEN RAISE EXCEPTION 'Current full unfunded balance required';END IF;
 SELECT coalesce(sum(amount),0) INTO total FROM public.payments WHERE invoice_id=p_invoice AND status='verified';
 IF total<>inv.paid OR EXISTS(SELECT 1 FROM public.payments WHERE invoice_id=p_invoice
   AND (status='pending' OR tenant_id IS DISTINCT FROM p_tenant OR (status='verified' AND amount<=0))) THEN
  RAISE EXCEPTION 'Resolve existing payment evidence before checkout';
 END IF;
 SELECT * INTO a FROM public.unipathway_payment_attempts WHERE invoice_id=p_invoice AND status IN('reserved','checkout_created') FOR UPDATE;
 IF FOUND THEN
  IF a.provider IS DISTINCT FROM p_provider OR a.mode IS DISTINCT FROM p_mode OR a.amount_minor IS DISTINCT FROM p_amount_minor
  OR a.tenant_id IS DISTINCT FROM p_tenant OR a.student_id IS DISTINCT FROM p_student THEN
   RAISE EXCEPTION 'A different payment attempt is unresolved';
  END IF;
  -- Never create another provider session on a stale unknown request.
  IF (a.status='reserved' AND a.created_at<=now()-interval '10 minutes')
   OR (a.status='checkout_created' AND a.provider_expires_at<=now()) THEN
    RAISE EXCEPTION 'Payment attempt requires provider outcome review';
  END IF;
  RETURN to_jsonb(a);
 END IF;
 INSERT INTO public.unipathway_payment_attempts(invoice_id,tenant_id,student_id,provider,mode,amount_minor)
 VALUES(p_invoice,p_tenant,p_student,p_provider,p_mode,p_amount_minor) RETURNING * INTO a;
 RETURN to_jsonb(a);
END $$;

CREATE FUNCTION public.bind_unipathway_invoice_checkout(
 p_attempt uuid,p_provider text,p_mode text,p_reference text,p_expires_at timestamptz
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE a public.unipathway_payment_attempts%ROWTYPE; inv public.invoices%ROWTYPE;
BEGIN
 SELECT * INTO a FROM public.unipathway_payment_attempts WHERE id=p_attempt;
 IF NOT FOUND THEN RAISE EXCEPTION 'Payment attempt unavailable';END IF;
 SELECT * INTO inv FROM public.invoices WHERE id=a.invoice_id FOR UPDATE;
 SELECT * INTO a FROM public.unipathway_payment_attempts WHERE id=p_attempt FOR UPDATE;
 IF a.provider IS DISTINCT FROM p_provider OR a.mode IS DISTINCT FROM p_mode OR p_reference IS NULL
 OR length(p_reference)>128 OR NOT (
  (p_provider='stripe' AND p_reference ~ ('^cs_'||p_mode||'_[A-Za-z0-9]+$')) OR
  (p_provider='adyen' AND p_reference ~ '^PL[A-Za-z0-9]+$')
 ) OR p_expires_at IS NULL OR p_expires_at<=now()
 OR p_expires_at>now()+interval '72 hours' THEN RAISE EXCEPTION 'Invalid provider checkout receipt';END IF;
 IF inv.tenant_id IS DISTINCT FROM a.tenant_id OR inv.student_id IS DISTINCT FROM a.student_id
 OR inv.status::text NOT IN ('pending','partial','overdue') OR coalesce(inv.sponsor_amount,0)<>0
 OR (inv.amount-inv.paid)*100 IS DISTINCT FROM a.amount_minor::numeric
 OR EXISTS(SELECT 1 FROM public.payments WHERE invoice_id=a.invoice_id AND
   (status='pending' OR tenant_id IS DISTINCT FROM a.tenant_id OR (status='verified' AND amount<=0)))
 OR (SELECT coalesce(sum(amount),0) FROM public.payments WHERE invoice_id=a.invoice_id AND status='verified') IS DISTINCT FROM inv.paid
 THEN RAISE EXCEPTION 'Invoice changed during checkout';END IF;
 IF a.status='checkout_created' AND a.provider_reference=p_reference AND a.provider_expires_at=p_expires_at THEN RETURN to_jsonb(a);END IF;
 IF a.status<>'reserved' OR a.created_at<=now()-interval '10 minutes' THEN RAISE EXCEPTION 'Payment attempt requires review';END IF;
 UPDATE public.unipathway_payment_attempts SET status='checkout_created',provider_reference=p_reference,provider_expires_at=p_expires_at,updated_at=now()
 WHERE id=p_attempt RETURNING * INTO a;
 RETURN to_jsonb(a);
END $$;

-- This RPC is for a trusted provider worker after it verifies terminal unpaid
-- status from the provider. A browser cancel, expiry clock or timeout is NOT
-- evidence. Unknown/unbound reservations deliberately remain blocked.
CREATE FUNCTION public.close_unipathway_unpaid_checkout(
 p_attempt uuid,p_provider text,p_mode text,p_reference text,p_evidence text
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE a public.unipathway_payment_attempts%ROWTYPE;
BEGIN
 SELECT * INTO a FROM public.unipathway_payment_attempts WHERE id=p_attempt;
 IF NOT FOUND THEN RAISE EXCEPTION 'Payment attempt unavailable';END IF;
 PERFORM 1 FROM public.invoices WHERE id=a.invoice_id FOR UPDATE;
 SELECT * INTO a FROM public.unipathway_payment_attempts WHERE id=p_attempt FOR UPDATE;
 IF a.provider IS DISTINCT FROM p_provider OR a.mode IS DISTINCT FROM p_mode
 OR a.provider_reference IS NULL OR a.provider_reference IS DISTINCT FROM p_reference
 OR p_evidence IS NULL OR length(btrim(p_evidence)) NOT BETWEEN 12 AND 160 THEN
  RAISE EXCEPTION 'Verified provider closure evidence required';
 END IF;
 IF a.status='closed_unpaid' AND a.close_evidence=p_evidence THEN RETURN to_jsonb(a);END IF;
 IF a.status<>'checkout_created' THEN RAISE EXCEPTION 'Only a bound unpaid attempt may close';END IF;
 UPDATE public.unipathway_payment_attempts SET status='closed_unpaid',close_evidence=p_evidence,updated_at=now()
 WHERE id=p_attempt RETURNING * INTO a;
 RETURN to_jsonb(a);
END $$;

-- Signed Stripe evidence must match the durable attempt before the original
-- atomic ledger RPC records it. One payment intent cannot settle two attempts.
-- The existing ledger is retained for migration of historical sessions.
CREATE FUNCTION public.reconcile_unipathway_reserved_stripe_payment(
 p_attempt uuid,p_event_id text,p_intent_id text,p_invoice_id uuid,p_tenant_id uuid,
 p_student_id uuid,p_amount_minor bigint,p_currency text,p_live boolean
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE a public.unipathway_payment_attempts%ROWTYPE; inv public.invoices%ROWTYPE; result jsonb;
BEGIN
 IF p_live IS NULL OR p_event_id IS NULL OR p_event_id !~ '^evt_[A-Za-z0-9]+$'
 OR p_intent_id IS NULL OR p_intent_id !~ '^pi_[A-Za-z0-9]+$' THEN RAISE EXCEPTION 'Invalid signed event';END IF;
 -- Match the original ledger's lock order (intent then invoice).
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_intent_id,0));
 SELECT * INTO inv FROM public.invoices WHERE id=p_invoice_id FOR UPDATE;
 SELECT * INTO a FROM public.unipathway_payment_attempts WHERE id=p_attempt FOR UPDATE;
 IF NOT FOUND OR a.provider<>'stripe' OR a.mode IS DISTINCT FROM (CASE WHEN p_live THEN 'live' ELSE 'test' END)
 OR a.invoice_id IS DISTINCT FROM p_invoice_id OR a.tenant_id IS DISTINCT FROM p_tenant_id
 OR a.student_id IS DISTINCT FROM p_student_id OR a.amount_minor IS DISTINCT FROM p_amount_minor
 OR p_currency IS DISTINCT FROM 'pkr' THEN RAISE EXCEPTION 'Signed payment does not match reserved attempt';END IF;
 IF EXISTS(SELECT 1 FROM public.unipathway_stripe_receipts WHERE event_id=p_event_id AND intent_id IS DISTINCT FROM p_intent_id) THEN
  RAISE EXCEPTION 'Event belongs to another payment intent';
 END IF;
 IF a.status='settled' THEN
  IF a.settlement_reference IS DISTINCT FROM p_intent_id THEN RAISE EXCEPTION 'Settlement identity mismatch';END IF;
  RETURN public.record_unipathway_stripe_payment(p_event_id,p_intent_id,p_invoice_id,p_tenant_id,p_student_id,p_amount_minor,p_currency,p_live);
 END IF;
 IF a.status<>'checkout_created' OR inv.tenant_id IS DISTINCT FROM p_tenant_id
 OR inv.student_id IS DISTINCT FROM p_student_id OR coalesce(inv.sponsor_amount,0)<>0
 OR (inv.amount-inv.paid)*100 IS DISTINCT FROM p_amount_minor::numeric
 OR EXISTS(SELECT 1 FROM public.payments WHERE invoice_id=p_invoice_id AND status='pending') THEN
  RAISE EXCEPTION 'Payment requires finance reconciliation';
 END IF;
 result:=public.record_unipathway_stripe_payment(p_event_id,p_intent_id,p_invoice_id,p_tenant_id,p_student_id,p_amount_minor,p_currency,p_live);
 IF result->>'status' <> 'recorded' OR result->>'payment_id' IS NULL THEN RAISE EXCEPTION 'New payment receipt required';END IF;
 UPDATE public.unipathway_payment_attempts SET status='settled',settlement_reference=p_intent_id,payment_id=(result->>'payment_id')::uuid,updated_at=now()
 WHERE id=p_attempt;
 RETURN result;
END $$;

REVOKE ALL ON FUNCTION public.reserve_unipathway_invoice_payment(uuid,uuid,uuid,text,text,bigint),
 public.bind_unipathway_invoice_checkout(uuid,text,text,text,timestamptz),
 public.close_unipathway_unpaid_checkout(uuid,text,text,text,text),
 public.reconcile_unipathway_reserved_stripe_payment(uuid,text,text,uuid,uuid,uuid,bigint,text,boolean)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_unipathway_invoice_payment(uuid,uuid,uuid,text,text,bigint),
 public.bind_unipathway_invoice_checkout(uuid,text,text,text,timestamptz),
 public.close_unipathway_unpaid_checkout(uuid,text,text,text,text),
 public.reconcile_unipathway_reserved_stripe_payment(uuid,text,text,uuid,uuid,uuid,bigint,text,boolean) TO service_role;
-- Deliberately no client write grant or policy; no provider credentials.
CREATE INDEX unipathway_payment_attempts_centre_open_idx ON public.unipathway_payment_attempts(tenant_id,status,created_at,id);
CREATE INDEX unipathway_payment_attempts_payment_idx ON public.unipathway_payment_attempts(payment_id);
DO $post$
BEGIN
 IF has_table_privilege('anon','public.unipathway_payment_attempts','SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
 OR has_table_privilege('authenticated','public.unipathway_payment_attempts','SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
 OR has_table_privilege('service_role','public.unipathway_payment_attempts','DELETE,TRUNCATE')
 OR NOT has_table_privilege('service_role','public.unipathway_payment_attempts','SELECT')
 OR NOT has_table_privilege('service_role','public.unipathway_payment_attempts','INSERT')
 OR NOT has_table_privilege('service_role','public.unipathway_payment_attempts','UPDATE')
 OR has_function_privilege('anon','public.reserve_unipathway_invoice_payment(uuid,uuid,uuid,text,text,bigint)','EXECUTE') OR has_function_privilege('authenticated','public.reserve_unipathway_invoice_payment(uuid,uuid,uuid,text,text,bigint)','EXECUTE') OR NOT has_function_privilege('service_role','public.reserve_unipathway_invoice_payment(uuid,uuid,uuid,text,text,bigint)','EXECUTE')
 OR has_function_privilege('anon','public.bind_unipathway_invoice_checkout(uuid,text,text,text,timestamptz)','EXECUTE') OR has_function_privilege('authenticated','public.bind_unipathway_invoice_checkout(uuid,text,text,text,timestamptz)','EXECUTE') OR NOT has_function_privilege('service_role','public.bind_unipathway_invoice_checkout(uuid,text,text,text,timestamptz)','EXECUTE')
 OR has_function_privilege('anon','public.close_unipathway_unpaid_checkout(uuid,text,text,text,text)','EXECUTE') OR has_function_privilege('authenticated','public.close_unipathway_unpaid_checkout(uuid,text,text,text,text)','EXECUTE') OR NOT has_function_privilege('service_role','public.close_unipathway_unpaid_checkout(uuid,text,text,text,text)','EXECUTE')
 OR has_function_privilege('anon','public.reconcile_unipathway_reserved_stripe_payment(uuid,text,text,uuid,uuid,uuid,bigint,text,boolean)','EXECUTE') OR has_function_privilege('authenticated','public.reconcile_unipathway_reserved_stripe_payment(uuid,text,text,uuid,uuid,uuid,bigint,text,boolean)','EXECUTE') OR NOT has_function_privilege('service_role','public.reconcile_unipathway_reserved_stripe_payment(uuid,text,text,uuid,uuid,uuid,bigint,text,boolean)','EXECUTE')
 OR (SELECT count(*) FROM public.unipathway_payment_attempts)<>0
 THEN RAISE EXCEPTION 'Payment attempt permissions are not as intended'; END IF;
END $post$;
