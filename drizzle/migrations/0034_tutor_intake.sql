-- Tracked hosted migration input. Requires institutional sessions. No public table access.
create schema tutor_intake;
revoke all on schema tutor_intake from public, anon, authenticated, service_role;
create table tutor_intake.applications(
 id uuid primary key, reference text unique not null default ('UP-'||upper(left(replace(gen_random_uuid()::text,'-',''),12))),
 tenant uuid not null references public.tenants(id),digest text not null check(digest ~ '^[0-9a-f]{64}$'),
 form jsonb not null check(jsonb_typeof(form)='object' and octet_length(form::text)<=160000
 and form ?& array['name','email','phone','whatsapp','cv','subjects','slots','modes','consent']
 and jsonb_typeof(form->'cv')='string' and length(form->>'cv') between 100 and 24000 and form->>'consent'='yes'),
 received timestamptz not null default now(), state text not null default 'New' check(state in ('New','Reviewing','Contacted','Closed')),
 mail_lease uuid,mail_attempt timestamptz,mail_accepted timestamptz,mail_first timestamptz,proposal jsonb,revision int not null default 1);
create index tutor_queue on tutor_intake.applications(tenant,received desc,id);
create index tutor_email on tutor_intake.applications(tenant,digest,received);
create table tutor_intake.events(
 application uuid references tutor_intake.applications(id) on delete cascade,actor uuid not null,
 action text not null, happened timestamptz not null default clock_timestamp());
alter table tutor_intake.applications enable row level security;
alter table tutor_intake.events enable row level security;
revoke all on all tables in schema tutor_intake from public,anon,authenticated,service_role;

create function public.save_tutor_intake(p_id uuid,p_digest text,p_form jsonb)
returns text language plpgsql security definer set search_path='' as $$
declare centre uuid; receipt text;
begin
 select id into strict centre from public.tenants where slug='unipathway' and status='active';
 perform pg_advisory_xact_lock(hashtextextended(p_digest,42));
 select reference into receipt from tutor_intake.applications where id=p_id and tenant=centre and digest=p_digest and form=p_form;
 if found then return receipt; end if;
 if (select count(*) from tutor_intake.applications where tenant=centre and digest=p_digest and received>now()-interval '24 hours')>=4 then raise exception 'Quota exceeded';end if;
 insert into tutor_intake.applications(id,tenant,digest,form) values(p_id,centre,p_digest,p_form) returning reference into receipt;
 return receipt;
end $$;
revoke all on function public.save_tutor_intake(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.save_tutor_intake(uuid,text,jsonb) to service_role;

create function public.review_tutor_intake(p_id uuid default null,p_offset integer default 0,p_action text default 'view',p_revision integer default null,p_query text default '',p_plan jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare centre uuid; actor uuid:=auth.uid(); items jsonb; app tutor_intake.applications;
begin
 if actor is null or unipathway_identity.session_approved() is not true then raise exception 'Access denied';end if;
 select t.id into strict centre from public.profiles p join public.tenants t on t.id=p.tenant_id
 where p.user_id=actor and t.slug='unipathway' and t.status='active'
 and exists(select from public.user_roles r where r.tenant_id=t.id and r.user_id=p.user_id and r.role::text in ('hr_officer','centre_director'));
 if p_id is null then
  if p_action is distinct from 'view' or p_offset is null or p_offset not between 0 and 100000 or p_query is null or length(p_query)>120 then raise exception 'Invalid search';end if;
  select coalesce(jsonb_agg(to_jsonb(q) order by q.received desc,q.id),'[]') into items from (
   select a.id,a.reference,a.received,a.state,a.mail_accepted,a.form->>'name' as name,a.form->'subjects' as subjects,
    exists(select from tutor_intake.applications b where b.tenant=centre and b.digest=a.digest and b.id<>a.id) as related
   from tutor_intake.applications a where a.tenant=centre and
    strpos(lower(concat_ws(' ',a.reference,a.form->>'name',a.form->>'email',a.form->>'phone',a.form->>'whatsapp',a.form->>'subjects',a.form->>'detail',a.form->>'skills',a.form->>'modes',a.form->>'slots',a.state)),lower(trim(p_query)))>0
   order by a.received desc,a.id offset p_offset limit 21) q;
  return jsonb_build_object('tenant',centre,'items',items);
 end if;
 select * into strict app from tutor_intake.applications where id=p_id and tenant=centre for update;
 if p_action='propose' then
  if app.state='Closed' or p_revision is distinct from app.revision or jsonb_typeof(p_plan) is distinct from 'object'
   or not p_plan ?& array['subject','skill','mode','slot','unit','low','high']
   or (p_plan-array['subject','skill','mode','slot','unit','low','high'])<>'{}'::jsonb
   or exists(select from jsonb_each(p_plan) e where jsonb_typeof(e.value)<>'string')
   or not ((app.form->'subjects') ? (p_plan->>'subject') and (app.form->'skills') ? (p_plan->>'skill')
    and (app.form->'modes') ? (p_plan->>'mode') and (app.form->'slots') ? (p_plan->>'slot'))
   or (p_plan->>'unit') not in ('tuition','professional','remote')
   or (p_plan->>'low') !~ '^[1-9][0-9]{0,6}$' or (p_plan->>'high') !~ '^[1-9][0-9]{0,6}$'
   or (p_plan->>'low')::int>(p_plan->>'high')::int
  then raise exception 'Invalid proposal';end if;
  update tutor_intake.applications set proposal=p_plan,revision=revision+1 where id=p_id returning * into app;
 elsif p_action is distinct from 'view' then
  if p_revision is distinct from app.revision or p_action is null or not (app.state='New' and p_action in ('Reviewing','Contacted','Closed') or app.state='Reviewing' and p_action in ('Contacted','Closed') or app.state='Contacted' and p_action='Closed') then raise exception 'Invalid or stale review';end if;
  update tutor_intake.applications set state=p_action,revision=revision+1 where id=p_id returning * into app;
 end if;
 insert into tutor_intake.events(application,actor,action) values(p_id,actor,p_action);
 return jsonb_build_object('tenant',centre,'id',app.id,'reference',app.reference,'state',app.state,'received',app.received,'mail_accepted',app.mail_accepted,'mail_first',app.mail_first,'proposal',app.proposal,'revision',app.revision,'form',app.form);
end $$;
revoke all on function public.review_tutor_intake(uuid,integer,text,integer,text,jsonb) from public,anon,service_role;
grant execute on function public.review_tutor_intake(uuid,integer,text,integer,text,jsonb) to authenticated;

-- A pending notification is created atomically with each application.
-- Lease a single attempt and always reuse the provider idempotency key.
create function public.tutor_mail_attempt(p_id uuid,p_lease uuid,p_accepted boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare app tutor_intake.applications;
begin
 if p_lease is null then raise exception 'Missing lease'; end if;
 if p_accepted then
   update tutor_intake.applications set mail_accepted=now(),mail_lease=null
    where id=p_id and mail_lease=p_lease and mail_accepted is null;
   return to_jsonb(found);
 end if;
 update tutor_intake.applications a set mail_lease=p_lease,mail_attempt=now(),mail_first=coalesce(a.mail_first,now())
 where a.id=p_id and a.mail_accepted is null
 and (a.mail_attempt is null or a.mail_attempt<now()-interval '1 minute')
 and (a.mail_first is null or a.mail_first>now()-interval '23 hours')
 and exists(select from public.tenants t where t.id=a.tenant and t.slug='unipathway' and t.status='active')
 returning * into app;
 if not found then return null;end if;
 return jsonb_build_object('reference',app.reference,'name',app.form->>'name','subjects',app.form->'subjects',
 'modes',app.form->'modes','slots',app.form->'slots','years',app.form->>'years');
end $$;
revoke all on function public.tutor_mail_attempt(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.tutor_mail_attempt(uuid,uuid,boolean) to service_role;
