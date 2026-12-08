-- REVIEW ONLY: this is a forward specification, not an installed migration.
-- Reconcile with the managed Lovable migration workflow and verify backups,
-- institutional auth and exact tenant/phone ownership before installation.
-- No default activation; never replay this over existing objects.
do $preflight$
begin
 if to_regprocedure('public.unipathway_institutional_access()') is null
 or to_regclass('public.tenants') is null or to_regclass('public.profiles') is null
 or to_regclass('public.user_roles') is null
 then raise exception 'Institutional authentication and centre foundations must be installed first'; end if;
 if to_regnamespace('uni_whatsapp_inbox') is not null or to_regclass('public.uni_whatsapp_messages') is not null or to_regclass('public.uni_whatsapp_conversations') is not null
 then raise exception 'Existing WhatsApp storage requires manual reconciliation'; end if;
end $preflight$;
create schema uni_whatsapp_inbox;
revoke all on schema uni_whatsapp_inbox from public,anon,authenticated,service_role;
create table uni_whatsapp_inbox.gates(
 tenant_id uuid primary key references public.tenants(id),
 phone_number_id text not null check(phone_number_id ~ '^[0-9]{6,24}$'),
 enabled boolean not null default false
);
create table uni_whatsapp_inbox.events(
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null references public.tenants(id),
 phone_number_id text not null check(phone_number_id ~ '^[0-9]{6,24}$'),
 provider_id text not null check(provider_id ~ '^wamid[.][A-Za-z0-9_=+/-]{1,220}$'),
 sender text not null check(sender ~ '^[0-9]{7,18}$'),
 sent_at timestamptz not null,received_at timestamptz not null default now(),
 kind text not null check(kind in ('text','opt_out')),
 body text not null check(char_length(body) between 1 and 2000),
 reviewed_at timestamptz, reviewed_by uuid,
 unique(tenant_id,phone_number_id,provider_id),
 check((reviewed_at is null)=(reviewed_by is null))
);
create index uni_whatsapp_inbox_recent on uni_whatsapp_inbox.events(tenant_id,received_at desc,id);
alter table uni_whatsapp_inbox.gates enable row level security;
alter table uni_whatsapp_inbox.events enable row level security;
revoke all on all tables in schema uni_whatsapp_inbox from public,anon,authenticated,service_role;
-- Service role may invoke only the ingestion and retention routines; no raw
-- browser table access. Gate configuration is a separate administrator action.
create function public.ingest_uni_whatsapp_events(p_tenant uuid,p_phone text,p_events jsonb)
returns integer language plpgsql security definer set search_path='' as $$
declare e jsonb; n integer:=0; changed integer; stamp timestamptz;
begin
 if not exists(select 1 from uni_whatsapp_inbox.gates g join public.tenants t on t.id=g.tenant_id
 where g.tenant_id=p_tenant and g.enabled and g.phone_number_id=p_phone and t.slug='unipathway' and t.status::text='active')
 then raise exception 'Inbox unavailable' using errcode='42501'; end if;
 if jsonb_typeof(p_events) is distinct from 'array' or jsonb_array_length(p_events)>100 then raise exception 'Invalid events';end if;
 for e in select value from jsonb_array_elements(p_events) loop
  if jsonb_typeof(e) is distinct from 'object' then raise exception 'Invalid event';end if;
  if (select count(*) from jsonb_object_keys(e))<>5 or not (e ?& array['provider_id','sender','sent_at','kind','body'])
    or jsonb_typeof(e->'provider_id') is distinct from 'string' or jsonb_typeof(e->'sender') is distinct from 'string'
    or jsonb_typeof(e->'sent_at') is distinct from 'string' or jsonb_typeof(e->'kind') is distinct from 'string' or jsonb_typeof(e->'body') is distinct from 'string'
    or e->>'provider_id' !~ '^wamid[.][A-Za-z0-9_=+/-]{1,220}$' or e->>'sender' !~ '^[0-9]{7,18}$'
    or e->>'kind' not in ('text','opt_out') or char_length(e->>'body') not between 1 and 2000
    or e->>'sent_at' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}([.][0-9]{1,3})?Z$'
  then raise exception 'Invalid event';end if;
  stamp:=(e->>'sent_at')::timestamptz;
  if stamp<now()-interval '7 days' or stamp>now()+interval '5 minutes' then raise exception 'Invalid event time';end if;
  insert into uni_whatsapp_inbox.events(tenant_id,phone_number_id,provider_id,sender,sent_at,kind,body)
  values(p_tenant,p_phone,e->>'provider_id',e->>'sender',stamp,e->>'kind',case when e->>'kind'='opt_out' then 'Contact opt-out requested.' else e->>'body' end)
  on conflict(tenant_id,phone_number_id,provider_id) do nothing;
  get diagnostics changed=row_count;n:=n+changed;
 end loop;
 return n;
end $$;
revoke all on function public.ingest_uni_whatsapp_events(uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.ingest_uni_whatsapp_events(uuid,text,jsonb) to service_role;
create function uni_whatsapp_inbox.staff(p_tenant uuid,p_role text)
returns uuid language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null or p_role not in ('centre_director','admissions_admin')
 or public.unipathway_institutional_access() is distinct from true
 or not exists(select 1 from public.profiles p where p.user_id=actor and p.tenant_id=p_tenant)
 or not exists(select 1 from public.user_roles r where r.user_id=actor and r.tenant_id=p_tenant and r.role::text=p_role)
 or not exists(select 1 from public.tenants t where t.id=p_tenant and t.slug='unipathway' and t.status::text='active')
 then raise exception 'Verified admissions membership required' using errcode='42501';end if;
 return actor;
end $$;
revoke all on function uni_whatsapp_inbox.staff(uuid,text) from public,anon,authenticated,service_role;
create function public.get_uni_whatsapp_inbox(p_tenant uuid,p_role text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=uni_whatsapp_inbox.staff(p_tenant,p_role);
declare enabled boolean:=exists(select 1 from uni_whatsapp_inbox.gates g where g.tenant_id=p_tenant and g.enabled);
begin
 if not enabled then return jsonb_build_object('tenant',p_tenant,'actor',actor,'role',p_role,'enabled',false,'items','[]'::jsonb);end if;
 return jsonb_build_object('tenant',p_tenant,'actor',actor,'role',p_role,'enabled',true,'items',coalesce((
 select jsonb_agg(to_jsonb(r) order by r.received_at desc,r.id) from (
 select e.id, '••••'||right(e.sender,4) as sender_suffix, e.kind,e.body,e.received_at,e.reviewed_at
 from uni_whatsapp_inbox.events e join uni_whatsapp_inbox.gates g on g.tenant_id=e.tenant_id and g.phone_number_id=e.phone_number_id and g.enabled
 where e.tenant_id=p_tenant and e.received_at>=now()-interval '14 days'
 order by e.received_at desc,e.id limit 51
 )r),'[]'::jsonb));
end $$;
revoke all on function public.get_uni_whatsapp_inbox(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.get_uni_whatsapp_inbox(uuid,text) to authenticated;
create function public.review_uni_whatsapp_event(p_tenant uuid,p_role text,p_event uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=uni_whatsapp_inbox.staff(p_tenant,p_role);receipt uuid;
begin
 update uni_whatsapp_inbox.events e set reviewed_at=now(),reviewed_by=actor
 where e.tenant_id=p_tenant and e.id=p_event and e.reviewed_at is null
 and e.received_at>=now()-interval '14 days' and exists(select 1 from uni_whatsapp_inbox.gates g where g.tenant_id=e.tenant_id and g.phone_number_id=e.phone_number_id and g.enabled)
 returning e.id into receipt;
 if receipt is null then raise exception 'Refresh inbox before reviewing';end if;
 return receipt;
end $$;
revoke all on function public.review_uni_whatsapp_event(uuid,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.review_uni_whatsapp_event(uuid,text,uuid) to authenticated;
-- Must be scheduled and independently monitored before enabling ingress.
create function public.purge_uni_whatsapp_events()
returns integer language plpgsql security definer set search_path='' as $$
declare n integer;
begin delete from uni_whatsapp_inbox.events where received_at<now()-interval '14 days';get diagnostics n=row_count;return n;end $$;
revoke all on function public.purge_uni_whatsapp_events() from public,anon,authenticated,service_role;
grant execute on function public.purge_uni_whatsapp_events() to service_role;
