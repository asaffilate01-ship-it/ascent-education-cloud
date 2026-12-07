-- SOURCE ONLY: requires reviewed agent network, governance and fee ledger migrations.
-- Separate default-off gate; no provider call, payout or production seed.
create table if not exists uni_agent_network.statement_gates(tenant_id uuid primary key,enabled boolean not null default false);
create table if not exists uni_agent_network.commission_reviews(
 line_id uuid primary key references public.centre_fee_commission_lines(id),
 tenant_id uuid not null,actor_id uuid not null,decision text not null check(decision in ('approved','disputed')),
 signed_pkr numeric(16,2) not null,review_reference text not null check(length(btrim(review_reference)) between 10 and 200),
 reviewed_at timestamptz not null default now()
);
alter table uni_agent_network.statement_gates enable row level security;
alter table uni_agent_network.commission_reviews enable row level security;
revoke all on uni_agent_network.statement_gates,uni_agent_network.commission_reviews from public,anon,authenticated;
grant select,insert,update on uni_agent_network.statement_gates to service_role;

create or replace function uni_agent_network.statement_enabled(p_tenant uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from uni_agent_network.gates g where g.tenant_id=p_tenant and g.enabled)
 and exists(select 1 from uni_agent_network.finance_gates g where g.tenant_id=p_tenant and g.enabled)
 and exists(select 1 from uni_agent_network.statement_gates g where g.tenant_id=p_tenant and g.enabled)
$$;
revoke all on function uni_agent_network.statement_enabled(uuid) from public,anon,authenticated;
-- Only the direct 5% line of a locked, accepted agent-referral lineage and the
-- verified invoice receipt rail (including linked refund adjustments) qualify.
create or replace function uni_agent_network.statement_lines(p_tenant uuid)
returns table(id uuid,agent_id uuid,agent_name text,event_kind text,signed_pkr numeric,
 status text,verified_at timestamptz,reviewed boolean)
language sql stable security definer set search_path='' as $$
 select l.id,c.user_id,c.display_name,s.kind,l.signed_pkr,l.status,s.verified_at,
 exists(select 1 from uni_agent_network.commission_reviews rv where rv.line_id=l.id and rv.tenant_id=l.tenant_id and rv.signed_pkr=l.signed_pkr)
 from public.centre_fee_commission_lines l
 join public.centre_fee_referrers c on c.tenant_id=l.tenant_id and c.id=l.payee_referrer_id
 join public.centre_fee_settlements s on s.tenant_id=l.tenant_id and s.id=l.settlement_id
 join public.centre_fee_attributions a on a.tenant_id=s.tenant_id and a.student_user_id=s.student_user_id and a.referrer_id=c.id
 join uni_agent_network.referrals r on r.tenant_id=a.tenant_id and a.evidence_ref='agent-referral:'||r.id::text and r.agent_id=c.user_id and r.state='accepted'
 join public.centre_fee_accrual_receipts ar on ar.tenant_id=s.tenant_id and ar.settlement_id=s.id
 where l.tenant_id=p_tenant and l.kind='direct' and l.bps=500 and c.designation='referrer' and c.user_id is not null
 and ((s.kind='settlement' and s.payment_system='uni-invoice-payment-v1' and l.signed_pkr>0)
 or (s.kind='refund' and l.signed_pkr<0 and exists(select 1 from public.centre_fee_settlements original
 where original.tenant_id=s.tenant_id and original.id=s.original_event_id and original.student_user_id=s.student_user_id
 and original.kind='settlement' and original.payment_system='uni-invoice-payment-v1')))
$$;
revoke all on function uni_agent_network.statement_lines(uuid) from public,anon,authenticated;
create or replace function public.get_uni_agent_commission_statement(p_tenant uuid,p_role text,p_month date)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=uni_agent_network.actor(p_tenant,p_role);
declare totals jsonb; items jsonb; total_count bigint;
begin
 if p_role not in ('agent','centre_director','finance_officer') then raise exception 'Not authorised' using errcode='42501';end if;
 if p_month is null or extract(day from p_month)<>1 or p_month<'2000-01-01'::date or p_month>='2100-01-01'::date then raise exception 'Valid statement month required';end if;
 if not uni_agent_network.statement_enabled(p_tenant) then return jsonb_build_object('tenant',p_tenant,'actor',u,'role',p_role,'month',p_month::text,'enabled',false);end if;
 with scoped as materialized (
  select x.* from uni_agent_network.statement_lines(p_tenant) x
  where (p_role<>'agent' or (x.agent_id=u and x.status in ('approved','paid')))
  and (x.verified_at at time zone 'Asia/Karachi')::date>=p_month
  and (x.verified_at at time zone 'Asia/Karachi')::date<(p_month+interval '1 month')::date
 )
 select count(*),jsonb_build_object(
 'approved',coalesce(sum(signed_pkr) filter(where status='approved'),0)::text,
 'paid',coalesce(sum(signed_pkr) filter(where status='paid'),0)::text,
 'pending',case when p_role='agent' then null else coalesce(sum(signed_pkr) filter(where status='pending_owner_approval'),0)::text end,
 'disputed',case when p_role='agent' then null else coalesce(sum(signed_pkr) filter(where status='disputed'),0)::text end),
 coalesce((select jsonb_agg(to_jsonb(z) order by z.verified_at desc,z.id) from (
  select id,case when p_role='agent' then null else agent_name end as agent_name,event_kind,signed_pkr::text,status,verified_at,reviewed
  from scoped order by verified_at desc,id limit 101) z),'[]'::jsonb)
 into total_count,totals,items from scoped;
 return jsonb_build_object('tenant',p_tenant,'actor',u,'role',p_role,'month',p_month::text,'enabled',true,'count',total_count,'totals',totals,'items',items);
end $$;
revoke all on function public.get_uni_agent_commission_statement(uuid,text,date) from public,anon,authenticated;
grant execute on function public.get_uni_agent_commission_statement(uuid,text,date) to authenticated;
-- Director review only; never transfers money or records a payout.
create or replace function public.review_uni_agent_commission_line(p_tenant uuid,p_line uuid,p_expected_amount numeric,p_decision text,p_reference text)
returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=uni_agent_network.actor(p_tenant,'centre_director');
declare existing uni_agent_network.commission_reviews;
declare line public.centre_fee_commission_lines;
declare e public.centre_fee_settlements;
begin
 if not uni_agent_network.statement_enabled(p_tenant) then raise exception 'Statement review not enabled';end if;
 if p_decision is null or p_decision not in ('approved','disputed') or p_reference is null or length(btrim(p_reference)) not between 10 and 200 or p_expected_amount is null then raise exception 'Review decision and evidence reference required';end if;
 select * into line from public.centre_fee_commission_lines l where l.id=p_line and l.tenant_id=p_tenant for update;
 if not found or not exists(select 1 from uni_agent_network.statement_lines(p_tenant) x where x.id=p_line) or line.signed_pkr<>p_expected_amount then raise exception 'Eligible commission line or expected amount could not be verified';end if;
 select * into existing from uni_agent_network.commission_reviews r where r.line_id=p_line and r.tenant_id=p_tenant;
 if found then
  if existing.actor_id=u and existing.decision=p_decision and existing.signed_pkr=p_expected_amount and existing.review_reference=btrim(p_reference) then return existing.line_id;end if;
  raise exception 'Already reviewed; separate reconciliation required';
 end if;
 if line.status<>'pending_owner_approval' then raise exception 'Commission line is no longer pending';end if;
 select * into e from public.centre_fee_settlements s where s.id=line.settlement_id and s.tenant_id=p_tenant;
 if p_decision='approved' and e.kind='settlement' and exists(
  select 1 from public.centre_fee_settlements refund where refund.tenant_id=p_tenant and refund.original_event_id=e.id and refund.kind='refund'
  and not exists(select 1 from public.centre_fee_accrual_receipts r where r.tenant_id=refund.tenant_id and r.settlement_id=refund.id))
 then raise exception 'Unaccrued refund requires reconciliation before approval';end if;
 insert into uni_agent_network.commission_reviews(line_id,tenant_id,actor_id,decision,signed_pkr,review_reference)
 values(line.id,p_tenant,u,p_decision,line.signed_pkr,btrim(p_reference));
 update public.centre_fee_commission_lines set status=p_decision where id=line.id and tenant_id=p_tenant and status='pending_owner_approval';
 if not found then raise exception 'Commission line changed';end if;
 return line.id;
end $$;
revoke all on function public.review_uni_agent_commission_line(uuid,uuid,numeric,text,text) from public,anon,authenticated;
grant execute on function public.review_uni_agent_commission_line(uuid,uuid,numeric,text,text) to authenticated;
