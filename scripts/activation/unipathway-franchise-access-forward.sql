-- REVIEW CANDIDATE. Apply only through the approved managed migration mechanism
-- after the franchise foundation and institutional identity/overlay are reviewed.
-- This file does not enable a browser flag, create a lease, sign or post a payment.
-- In particular the existing blanket overlay does not automatically cover tables
-- created after it, so require the real institutional session on every new table.
begin;
do $block$
declare t text;
begin
 if to_regprocedure('unipathway_identity.session_approved()') is null then
  raise exception 'Institutional session gate required';
 end if;
 foreach t in array array['uni_franchise_plans','uni_franchise_evidence','uni_franchise_reviews','uni_franchise_monthly_returns','uni_franchise_return_reviews','uni_franchise_commercial_records'] loop
  if not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname=t and c.relrowsecurity) then
   raise exception 'Franchise RLS foundation required: %',t;
  end if;
  -- Existing overlay may already have installed this policy. Recreate it
  -- explicitly in this transaction to preserve the exact restrictive contract.
  execute format('drop policy if exists unipathway_approved_mfa_session on public.%I',t);
  execute format('create policy unipathway_approved_mfa_session on public.%I as restrictive for all to authenticated using ((select unipathway_identity.session_approved())) with check ((select unipathway_identity.session_approved()))',t);
 end loop;
end
$block$;
-- Tighten direct predicate invocation as well as table access. No caller-
-- supplied user id; approved current session and canonical role remain required.
create or replace function unipathway_franchise_private.is_hq()
returns boolean language sql stable security definer set search_path=''
as $fn$
 select auth.uid() is not null and unipathway_identity.session_approved()
 and exists(select 1 from public.profiles p where p.user_id=auth.uid())
 and exists(select 1 from public.user_roles r where r.user_id=auth.uid() and r.role='superadmin' and r.tenant_id is null)
$fn$;
create or replace function unipathway_franchise_private.is_centre_director(p_tenant uuid)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select auth.uid() is not null and p_tenant is not null and unipathway_identity.session_approved()
 and exists(select 1 from public.profiles p where p.user_id=auth.uid() and p.tenant_id=p_tenant)
 and exists(select 1 from public.user_roles r where r.user_id=auth.uid() and r.role='centre_director' and r.tenant_id=p_tenant)
$fn$;
revoke all on function unipathway_franchise_private.is_hq(),unipathway_franchise_private.is_centre_director(uuid) from public,anon,authenticated;
grant execute on function unipathway_franchise_private.is_hq(),unipathway_franchise_private.is_centre_director(uuid) to authenticated;
commit;
