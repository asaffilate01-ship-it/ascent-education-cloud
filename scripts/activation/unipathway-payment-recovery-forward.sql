-- Managed forward candidate only. No provider call, attempt closure or balance mutation.
DO $preflight$
BEGIN
 IF to_regprocedure('public.unipathway_institutional_access()') IS NULL
 OR to_regclass('public.unipathway_payment_attempts') IS NULL
 OR to_regclass('public.unipathway_stripe_receipts') IS NULL
 OR to_regclass('public.invoices') IS NULL THEN
  RAISE EXCEPTION 'Institutional identity, receipt ledger and payment reservations must be verified first';
 END IF;
 IF to_regprocedure('public.get_uni_payment_recovery(uuid,text)') IS NOT NULL THEN
  RAISE EXCEPTION 'Existing recovery routine requires reconciliation';
 END IF;
END $preflight$;
-- A deliberately minimal projection from the service-only attempt table.
-- No direct table grants or operational payment permissions are added.
CREATE FUNCTION public.get_uni_payment_recovery(p_tenant uuid,p_role text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $recovery$
DECLARE actor uuid:=auth.uid();
BEGIN
 IF actor IS NULL OR p_tenant IS NULL OR p_role IS NULL OR p_role NOT IN ('finance_officer','centre_director')
 OR public.unipathway_institutional_access() IS DISTINCT FROM TRUE
 OR NOT EXISTS(SELECT 1 FROM public.tenants t WHERE t.id=p_tenant AND t.slug='unipathway' AND t.status::text='active')
 OR NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.user_id=actor AND p.tenant_id=p_tenant)
 OR (SELECT count(*) FROM public.profiles p WHERE p.user_id=actor)<>1
 OR NOT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=actor AND r.tenant_id=p_tenant AND r.role::text=p_role)
 THEN RAISE EXCEPTION 'Verified centre finance access required' USING ERRCODE='42501'; END IF;
 IF EXISTS(SELECT 1 FROM public.unipathway_payment_attempts a LEFT JOIN public.invoices i ON i.id=a.invoice_id
 WHERE a.tenant_id=p_tenant AND a.status IN ('reserved','checkout_created')
 AND (i.id IS NULL OR i.tenant_id IS DISTINCT FROM a.tenant_id OR i.student_id IS DISTINCT FROM a.student_id))
 THEN RAISE EXCEPTION 'Attempt scope requires reconciliation'; END IF;
 RETURN jsonb_build_object('version','unipathway-payment-recovery-v1','tenant',p_tenant,'actor',actor,'role',p_role,
 'items',coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.created_at,r.id) FROM (
 SELECT a.id,a.invoice_id,a.provider,a.mode,a.status,a.amount_minor::text AS amount_minor,a.currency,a.created_at,a.provider_expires_at
 FROM public.unipathway_payment_attempts a
 WHERE a.tenant_id=p_tenant AND a.status IN ('reserved','checkout_created')
 ORDER BY a.created_at,a.id LIMIT 51
 )r),'[]'::jsonb));
END $recovery$;
REVOKE ALL ON FUNCTION public.get_uni_payment_recovery(uuid,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_uni_payment_recovery(uuid,text) TO authenticated;
