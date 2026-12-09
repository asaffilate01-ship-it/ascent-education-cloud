-- Requires reviewed agent network and centre fee referral foundation migrations.
-- No seed, payout, provider activation, account creation or automatic commission.
create table if not exists uni_agent_network.subagent_links(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,parent_agent_id uuid not null,
 child_agent_id uuid not null,nomination_id uuid not null unique,approval_ref text not null,
 approved_by uuid not null,approved_at timestamptz not null default now(),
 unique(tenant_id,child_agent_id),check(parent_agent_id<>child_agent_id),
 foreign key(tenant_id,parent_agent_id,nomination_id) references uni_agent_network.entries(tenant_id,agent_id,id));
create table if not exists uni_agent_network.finance_gates(tenant_id uuid primary key,enabled boolean not null default false);
alter table uni_agent_network.subagent_links enable row level security;
alter table uni_agent_network.finance_gates enable row level security;
revoke all on uni_agent_network.subagent_links,uni_agent_network.finance_gates from public,anon,authenticated;
grant select,insert,update on uni_agent_network.finance_gates to service_role;
create or replace function uni_agent_network.assert_agent(p_tenant uuid,p_agent uuid)
returns void language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select 1 from public.user_roles r join public.profiles p on p.user_id=r.user_id and p.tenant_id=r.tenant_id
 where r.tenant_id=p_tenant and r.user_id=p_agent and r.role::text='agent') then
  raise exception 'Verified agent account required' using errcode='42501'; end if;
end $$;
revoke all on function uni_agent_network.assert_agent(uuid,uuid) from public,anon,authenticated;
create or replace function public.get_uni_agent_subagents(p_tenant uuid,p_role text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=uni_agent_network.actor(p_tenant,p_role);
begin
 if p_role not in ('agent','centre_director') then raise exception 'Not authorised' using errcode='42501';end if;
 if not exists(select 1 from uni_agent_network.gates g where g.tenant_id=p_tenant and g.enabled) then
 return jsonb_build_object('tenant',p_tenant,'actor',u,'enabled',false);end if;
 return jsonb_build_object('tenant',p_tenant,'actor',u,'enabled',true,'nominations',coalesce((
 select jsonb_agg(to_jsonb(n) order by n.name) from (
 select e.id,e.name,e.city,e.agent_id as parent_id,l.id as link_id,
 case when l.id is not null then (select count(*) from uni_agent_network.referrals r where r.tenant_id=p_tenant and r.agent_id=l.child_agent_id) else null end as referral_count,
 case when l.id is not null then (select count(*) from public.applications a where a.tenant_id=p_tenant and a.agent_id=l.child_agent_id and a.stage::text='enrolled') else null end as recorded_enrolments
 from uni_agent_network.entries e left join uni_agent_network.subagent_links l on l.tenant_id=e.tenant_id and l.nomination_id=e.id
 where e.tenant_id=p_tenant and e.kind='sub_agent' and (p_role='centre_director' or e.agent_id=u)
 order by e.created_at desc,e.id limit 101
 )n),'[]'::jsonb),'linked_as_subagent',exists(select 1 from uni_agent_network.subagent_links l where l.tenant_id=p_tenant and l.child_agent_id=u));
end $$;
revoke all on function public.get_uni_agent_subagents(uuid,text) from public,anon,authenticated;
grant execute on function public.get_uni_agent_subagents(uuid,text) to authenticated;
create or replace function public.approve_uni_agent_subagent(p_tenant uuid,p_nomination uuid,p_child uuid,p_reference text)
returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=uni_agent_network.actor(p_tenant,'centre_director'); e uni_agent_network.entries; existing uni_agent_network.subagent_links; result uuid;
begin
 if not exists(select 1 from uni_agent_network.gates g where g.tenant_id=p_tenant and g.enabled) then raise exception 'Network not enabled';end if;
 if p_reference is null or length(btrim(p_reference)) not between 10 and 200 then raise exception 'Reviewed agreement reference required';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_tenant::text,65));
 select * into e from uni_agent_network.entries x where x.tenant_id=p_tenant and x.id=p_nomination and x.kind='sub_agent';
 if not found then raise exception 'Nomination unavailable';end if;
 perform uni_agent_network.assert_agent(p_tenant,e.agent_id);
 perform uni_agent_network.assert_agent(p_tenant,p_child);
 select * into existing from uni_agent_network.subagent_links l where l.nomination_id=e.id;
 if found then
  if existing.child_agent_id=p_child and existing.approval_ref=btrim(p_reference) then return existing.id;end if;
  raise exception 'Nomination already linked';
 end if;
 if p_child=e.agent_id or exists(select 1 from uni_agent_network.subagent_links l where l.tenant_id=p_tenant and (l.child_agent_id in (e.agent_id,p_child) or l.parent_agent_id=p_child))
 then raise exception 'Only one non-circular sub-agent tier is allowed';end if;
 insert into uni_agent_network.subagent_links(tenant_id,parent_agent_id,child_agent_id,nomination_id,approval_ref,approved_by)
 values(p_tenant,e.agent_id,p_child,e.id,btrim(p_reference),u) returning id into result;
 return result;
end $$;
revoke all on function public.approve_uni_agent_subagent(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.approve_uni_agent_subagent(uuid,uuid,uuid,text) to authenticated;
create or replace function uni_agent_network.assert_finance_gate(p_tenant uuid)
returns void language plpgsql stable security definer set search_path='' as $$
begin
 if p_tenant is null or not exists(select 1 from public.tenants t where t.id=p_tenant and t.slug='unipathway' and t.status::text='active')
 or not exists(select 1 from uni_agent_network.gates g where g.tenant_id=p_tenant and g.enabled)
 or not exists(select 1 from uni_agent_network.finance_gates g where g.tenant_id=p_tenant and g.enabled)
 then raise exception 'Agent finance activation not confirmed';end if;
end $$;
revoke all on function uni_agent_network.assert_finance_gate(uuid) from public,anon,authenticated;
-- Resolve only accepted, centre-owned application lineage with a verified enrolled student.
create or replace function uni_agent_network.enrolled_referral_student(p_tenant uuid,p_referral uuid)
returns uuid language sql stable security definer set search_path='' as $$
 select case when count(distinct e.student_id)=1 then min(e.student_id::text)::uuid else null end
 from uni_agent_network.referrals r join public.applications a on a.id=r.application_id and a.tenant_id=r.tenant_id and a.agent_id=r.agent_id
 join public.student_enrolments e on e.application_id=a.id and e.tenant_id=a.tenant_id and e.student_id=a.user_id
 join public.profiles p on p.user_id=e.student_id and p.tenant_id=e.tenant_id
 where r.tenant_id=p_tenant and r.id=p_referral and r.state='accepted' and a.stage::text='enrolled' and e.status in ('active','completed')
 and exists(select 1 from public.user_roles ur where ur.tenant_id=e.tenant_id and ur.user_id=e.student_id and ur.role::text='student')
$$;
revoke all on function uni_agent_network.enrolled_referral_student(uuid,uuid) from public,anon,authenticated;
create or replace function public.get_uni_agent_commission_candidates(p_tenant uuid,p_role text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=uni_agent_network.actor(p_tenant,p_role);
begin
 if p_role not in ('centre_director','finance_officer') then raise exception 'Not authorised' using errcode='42501';end if;
 if not exists(select 1 from uni_agent_network.gates g where g.tenant_id=p_tenant and g.enabled)
 or not exists(select 1 from uni_agent_network.finance_gates g where g.tenant_id=p_tenant and g.enabled)
 then return jsonb_build_object('tenant',p_tenant,'actor',u,'enabled',false);end if;
 return jsonb_build_object('tenant',p_tenant,'actor',u,'enabled',true,'candidates',coalesce((
 select jsonb_agg(to_jsonb(q) order by q.student_name) from (
 select r.id,r.student_name,r.programme,r.agent_id,
 uni_agent_network.enrolled_referral_student(p_tenant,r.id) is not null as enrolled_verified,
 (select count(*)=1 from public.centre_fee_referrers c where c.tenant_id=p_tenant and c.user_id=r.agent_id and c.active and c.designation='referrer' and c.direct_bps=500) as contract_ready,
 exists(select 1 from public.centre_fee_attributions a join public.centre_fee_referrers c on c.tenant_id=a.tenant_id and c.id=a.referrer_id
 where a.tenant_id=p_tenant and a.student_user_id=uni_agent_network.enrolled_referral_student(p_tenant,r.id) and c.user_id=r.agent_id and a.evidence_ref='agent-referral:'||r.id::text) as attribution_locked
 from uni_agent_network.referrals r where r.tenant_id=p_tenant and r.state='accepted' order by r.created_at desc,r.id limit 101
 )q),'[]'::jsonb));
end $$;
revoke all on function public.get_uni_agent_commission_candidates(uuid,text) from public,anon,authenticated;
grant execute on function public.get_uni_agent_commission_candidates(uuid,text) to authenticated;
create or replace function public.approve_uni_agent_fee_contract(p_tenant uuid,p_referral uuid,p_reference text)
returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=uni_agent_network.actor(p_tenant,'centre_director');r uni_agent_network.referrals;existing public.centre_fee_referrers; result uuid; agent_name text;
begin
 perform uni_agent_network.assert_finance_gate(p_tenant);
 if p_reference is null or length(btrim(p_reference)) not between 10 and 200 then raise exception 'Signed agreement reference required';end if;
 select * into r from uni_agent_network.referrals x where x.tenant_id=p_tenant and x.id=p_referral and x.state='accepted';
 if not found then raise exception 'Accepted referral required';end if;
 perform uni_agent_network.assert_agent(p_tenant,r.agent_id);
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_tenant::text||r.agent_id::text,66));
 if (select count(*) from public.centre_fee_referrers c where c.tenant_id=p_tenant and c.user_id=r.agent_id)>1 then raise exception 'Ambiguous existing contract';end if;
 select * into existing from public.centre_fee_referrers c where c.tenant_id=p_tenant and c.user_id=r.agent_id;
 if found then
  if existing.designation='referrer' and existing.active and existing.direct_bps=500 and existing.contract_ref=btrim(p_reference) then return existing.id;end if;
  raise exception 'Existing contract requires separate commercial review';
 end if;
 select p.full_name into agent_name from public.profiles p where p.tenant_id=p_tenant and p.user_id=r.agent_id;
 if agent_name is null or length(btrim(agent_name))<2 then raise exception 'Verified agent profile required';end if;
 insert into public.centre_fee_referrers(tenant_id,user_id,display_name,designation,direct_bps,centre_bps,contract_ref)
 values(p_tenant,r.agent_id,btrim(agent_name),'referrer',500,0,btrim(p_reference)) returning id into result;
 insert into uni_agent_network.requests(tenant_id,actor_id,request_id,action,payload,result_id)
 values(p_tenant,u,gen_random_uuid(),'contract',jsonb_build_object('referral',p_referral,'reference',btrim(p_reference),'bps',500),result);
 return result;
end $$;
revoke all on function public.approve_uni_agent_fee_contract(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.approve_uni_agent_fee_contract(uuid,uuid,text) to authenticated;
create or replace function public.lock_uni_agent_fee_attribution(p_tenant uuid,p_referral uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=uni_agent_network.actor(p_tenant,'finance_officer');r uni_agent_network.referrals; learner uuid;payee uuid;existing public.centre_fee_attributions;result uuid;
begin
 perform uni_agent_network.assert_finance_gate(p_tenant);
 select * into r from uni_agent_network.referrals x where x.id=p_referral and x.tenant_id=p_tenant and x.state='accepted';
 if not found then raise exception 'Accepted referral required';end if;
 perform uni_agent_network.assert_agent(p_tenant,r.agent_id);
 learner:=uni_agent_network.enrolled_referral_student(p_tenant,p_referral);
 if learner is null then raise exception 'Verified enrolment and application lineage required';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_tenant::text||learner::text,67));
 if (select count(*) from public.centre_fee_referrers c where c.tenant_id=p_tenant and c.user_id=r.agent_id and c.active and c.designation='referrer' and c.direct_bps=500)<>1 then raise exception 'Approved 5 percent agent contract required';end if;
 select c.id into payee from public.centre_fee_referrers c where c.tenant_id=p_tenant and c.user_id=r.agent_id and c.active and c.designation='referrer' and c.direct_bps=500;
 select * into existing from public.centre_fee_attributions a where a.tenant_id=p_tenant and a.student_user_id=learner;
 if found then
  if existing.referrer_id=payee and existing.evidence_ref='agent-referral:'||p_referral::text then return existing.id;end if;
  raise exception 'Existing attribution requires independent owner review';
 end if;
 -- Never silently backdate a commission on already collected tuition.
 if exists(select 1 from public.invoices i where i.tenant_id=p_tenant and i.student_id=learner and i.type::text='tuition'
 and (i.paid>0 or exists(select 1 from public.payments p where p.invoice_id=i.id and p.tenant_id=p_tenant and p.status='verified')))
 then raise exception 'Prior fee receipts require separate reconciliation';end if;
 insert into public.centre_fee_attributions(tenant_id,student_user_id,referrer_id,evidence_ref,approved_by)
 values(p_tenant,learner,payee,'agent-referral:'||p_referral::text,u) returning id into result;
 return result;
end $$;
revoke all on function public.lock_uni_agent_fee_attribution(uuid,uuid) from public,anon,authenticated;
grant execute on function public.lock_uni_agent_fee_attribution(uuid,uuid) to authenticated;
-- Canonical invoice receipt adapter for a trusted reconciler only. No arbitrary client amount.
-- The verifier must separately confirm PKR, genuine bank/provider settlement and no refund.
create or replace function public.reconcile_uni_agent_tuition_receipt(p_tenant uuid,p_payment uuid,p_currency text,p_reference text)
returns uuid language plpgsql security definer set search_path='' as $$
declare receipt record;existing public.centre_fee_settlements;event_id uuid;
begin
 perform uni_agent_network.assert_finance_gate(p_tenant);
 if p_currency is distinct from 'PKR' or p_reference is null or length(btrim(p_reference)) not between 10 and 200 then raise exception 'Verified PKR settlement reference required';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_tenant::text||p_payment::text,68));
 select p.amount,p.verified_at,i.student_id,a.locked_at into receipt
 from public.payments p join public.invoices i on i.id=p.invoice_id and i.tenant_id=p.tenant_id
 join public.centre_fee_attributions a on a.tenant_id=i.tenant_id and a.student_user_id=i.student_id
 join public.centre_fee_referrers c on c.tenant_id=a.tenant_id and c.id=a.referrer_id
 join uni_agent_network.referrals r on a.evidence_ref='agent-referral:'||r.id::text and r.tenant_id=a.tenant_id and r.agent_id=c.user_id and r.state='accepted'
 where p.id=p_payment and p.tenant_id=p_tenant and p.status='verified' and p.verified_at is not null and p.verified_by is not null
 and p.verified_at<=now() and p.amount>0 and p.amount=round(p.amount,2) and p.amount<=i.paid and i.paid<=i.amount and i.type::text='tuition'
 and (select coalesce(sum(v.amount),0) from public.payments v where v.invoice_id=i.id and v.tenant_id=i.tenant_id and v.status='verified')<=i.paid
 and i.status::text in ('paid','partial') and coalesce(i.sponsor_amount,0)=0 and coalesce(i.sponsor_paid,0)=0
 and c.active and c.designation='referrer' and c.direct_bps=500 and p.verified_at>=a.locked_at
 and uni_agent_network.enrolled_referral_student(p_tenant,r.id)=i.student_id;
 if not found then raise exception 'No eligible verified tuition receipt with locked attribution';end if;
 -- Other receipt adapters must not book the same payment ID under a different rail.
 if (select count(*) from public.centre_fee_settlements s where s.tenant_id=p_tenant and s.source_payment_id=p_payment::text)>1 then raise exception 'Ambiguous duplicate settlement';end if;
 select * into existing from public.centre_fee_settlements s where s.tenant_id=p_tenant and s.source_payment_id=p_payment::text;
 if found then
  if existing.payment_system<>'uni-invoice-payment-v1' or existing.student_user_id<>receipt.student_id or existing.eligible_gross_pkr<>receipt.amount or existing.kind<>'settlement' then raise exception 'Existing receipt requires reconciliation';end if;
  perform public.accrue_centre_fee_commission(existing.id);return existing.id;
 end if;
 insert into public.centre_fee_settlements(tenant_id,student_user_id,payment_system,source_payment_id,kind,eligible_gross_pkr,verified_at,verification_ref)
 values(p_tenant,receipt.student_id,'uni-invoice-payment-v1',p_payment::text,'settlement',receipt.amount,receipt.verified_at,btrim(p_reference)) returning id into event_id;
 perform public.accrue_centre_fee_commission(event_id);
 return event_id;
end $$;
revoke all on function public.reconcile_uni_agent_tuition_receipt(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.reconcile_uni_agent_tuition_receipt(uuid,uuid,text,text) to service_role;
