-- Hosted adaptation of scripts/activation/unipathway-franchise-receipt-review-forward.sql (transaction wrapper removed).
-- REVIEW CANDIDATE. Requires franchise foundation, institutional access overlay
-- and verified Stripe receipt ledger. Read-only, no payment provider calls.
do $block$
begin
 if to_regclass('public.unipathway_stripe_receipts') is null or
    to_regprocedure('unipathway_identity.session_approved()') is null or
    to_regprocedure('unipathway_franchise_private.is_hq()') is null or
    not exists(select 1 from pg_policies where schemaname='public' and tablename='uni_franchise_plans' and policyname='unipathway_approved_mfa_session' and permissive='RESTRICTIVE') then
  raise exception 'Reviewed franchise access and Stripe ledger prerequisites required';
 end if;
end
$block$;
create index if not exists uni_franchise_stripe_period_idx on public.unipathway_stripe_receipts(tenant_id,recorded_at);
-- Hosted adaptation: unipathway_stripe_receipts_payment_idx already covers payment_id, so no duplicate index is added.
-- Private definer is necessary to aggregate the service-only receipt ledger.
-- It returns no student, invoice, payment, intent, event or bank identifiers.
create function unipathway_franchise_private.receipt_review(p_tenant uuid,p_month date)
returns jsonb language plpgsql stable security definer set search_path=''
as $fn$
declare result jsonb; month_begin timestamptz; month_end timestamptz;
begin
 if auth.uid() is null or not unipathway_identity.session_approved()
 or p_tenant is null or not (unipathway_franchise_private.is_hq() or unipathway_franchise_private.is_centre_director(p_tenant))
 then raise exception 'Verified franchise access required' using errcode='42501'; end if;
 if not exists(select 1 from public.uni_franchise_plans where tenant_id=p_tenant)
 then raise exception 'Verified franchise plan required' using errcode='42501'; end if;
 if p_month is null or extract(day from p_month)<>1 or p_month<date '2000-01-01'
 or p_month>=date_trunc('month',now() at time zone 'Asia/Karachi')::date
 then raise exception 'Completed reporting month required'; end if;
 month_begin:=p_month::timestamp at time zone 'Asia/Karachi';
 month_end:=(p_month+interval '1 month') at time zone 'Asia/Karachi';
 with classified as (
  select r.amount_minor,case
   when not r.live then 'test'
   when p.id is null or i.id is null
    or p.tenant_id is distinct from r.tenant_id or i.tenant_id is distinct from r.tenant_id
    or p.invoice_id is distinct from r.invoice_id or i.student_id is distinct from r.student_id
    or r.currency is distinct from 'pkr' or p.amount*100 is distinct from r.amount_minor::numeric
    or p.method::text is distinct from 'stripe' or p.reference_number is distinct from r.intent_id
    or p.status is distinct from 'verified' or p.verified_at is null
    or exists(select 1 from public.unipathway_stripe_receipts d where d.payment_id=r.payment_id and d.event_id<>r.event_id)
    or i.status::text not in ('paid','partial','overdue','pending') then 'review'
   when i.type::text='tuition' then 'matched_tuition'
   else 'other_type' end as category
  from public.unipathway_stripe_receipts r
  left join public.payments p on p.id=r.payment_id
  left join public.invoices i on i.id=r.invoice_id
  where r.tenant_id=p_tenant and r.recorded_at>=month_begin and r.recorded_at<month_end
 )
 select jsonb_build_object(
  'version','uni-franchise-receipt-review-v1','month',p_month::text,'currency','PKR','timezone','Asia/Karachi',
  'matched_tuition_count',count(*) filter(where category='matched_tuition'),
  'matched_tuition_minor',coalesce(sum(amount_minor) filter(where category='matched_tuition'),0)::text,
  'review_count',count(*) filter(where category='review'),
  'other_type_count',count(*) filter(where category='other_type'),
  'test_count',count(*) filter(where category='test')
 ) into result from classified;
 return result;
end
$fn$;
revoke all on function unipathway_franchise_private.receipt_review(uuid,date) from public,anon,authenticated;
grant execute on function unipathway_franchise_private.receipt_review(uuid,date) to authenticated;
create function public.get_uni_franchise_receipt_review(p_tenant uuid,p_month date)
returns jsonb language sql stable security invoker set search_path=''
as $fn$ select unipathway_franchise_private.receipt_review(p_tenant,p_month) $fn$;
revoke all on function public.get_uni_franchise_receipt_review(uuid,date) from public,anon,authenticated;
grant execute on function public.get_uni_franchise_receipt_review(uuid,date) to authenticated;
