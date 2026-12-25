-- Server attestations only. No provider activation or launch decision.
create table public.uni_integration_receipts (
 event_id uuid primary key,
 tenant_id uuid not null,
 integration_id uuid not null,
 provider text not null,
 observed_at timestamptz not null,
 received_at timestamptz not null default clock_timestamp(),
 outcome text not null check(outcome in ('healthy','degraded','failed')),
 reason text not null check(reason in ('ok','timeout','unavailable','incomplete','access_denied','mismatch')),
 check((outcome='healthy')=(reason='ok'))
);
create index uni_receipt_history on public.uni_integration_receipts(tenant_id,integration_id,observed_at desc);
alter table public.uni_integration_receipts enable row level security;
revoke all on public.uni_integration_receipts from public,anon,authenticated,service_role;

create function public.uni_report_integration_health(
 p_centre uuid,p_integration uuid,p_provider text,p_event uuid,p_observed timestamptz,
 p_outcome text,p_reason text,p_environment text
) returns text language plpgsql security definer set search_path='' as $$
declare r public.production_integrations%rowtype;
 previous public.uni_integration_receipts%rowtype;
begin
 if p_environment is distinct from 'production' or p_event is null or p_observed is null or
 p_provider is null or p_provider not in ('institutional_payments','payment_gateway','microsoft_education','microsoft_entra_graph','institutional_email','stemcoach_sso','stemcoach_progress_sync')
 then raise exception 'Invalid production report'; end if;
 select i.* into r from public.production_integrations i join public.tenants t on t.id=i.tenant_id
 where i.tenant_id=p_centre and i.id=p_integration and i.integration_key=p_provider and i.required_for_launch
 and t.slug in ('unipathway','jhelum') and t.status::text in ('active','onboarding') for update of i;
 if not found or r.status not in ('configured','testing','healthy','failed','degraded')
 then raise exception 'Integration unavailable'; end if;
 select * into previous from public.uni_integration_receipts where event_id=p_event;
 if found then
 if row(previous.tenant_id,previous.integration_id,previous.provider,previous.observed_at,previous.outcome,previous.reason)
 is distinct from row(p_centre,p_integration,p_provider,p_observed,p_outcome,p_reason)
 then raise exception 'Conflicting event'; end if;
 return 'duplicate';
 end if;
 if p_observed>clock_timestamp() or p_observed<clock_timestamp()-interval '5 minutes' or
 p_observed<=r.last_health_at or exists(select 1 from public.uni_integration_receipts h where h.tenant_id=p_centre and h.integration_id=p_integration and h.observed_at>=p_observed)
 then raise exception 'Stale observation'; end if;
 insert into public.uni_integration_receipts(event_id,tenant_id,integration_id,provider,observed_at,outcome,reason)
 values(p_event,p_centre,p_integration,p_provider,p_observed,p_outcome,p_reason);
 update public.production_integrations set status=p_outcome,last_health_at=p_observed,
 last_error=case when p_outcome='healthy' then null else p_reason end
 where id=p_integration and tenant_id=p_centre;
 return 'recorded';
end $$;
revoke all on function public.uni_report_integration_health(uuid,uuid,text,uuid,timestamptz,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.uni_report_integration_health(uuid,uuid,text,uuid,timestamptz,text,text,text) to service_role;
