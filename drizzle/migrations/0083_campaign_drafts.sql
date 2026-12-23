-- Hosted adaptation of scripts/activation/unipathway-campaign-drafts-forward.sql (transaction wrapper removed).
-- Managed review candidate; do not install via untracked hosted DDL.
-- Draft content and independent consent review ONLY. No contact lists,
-- delivery jobs, provider calls, schedule execution, or marketing consent grant.
do $guard$
begin
 if to_regprocedure('unipathway_identity.session_approved()') is null
 or to_regclass('public.tenants') is null or to_regclass('public.profiles') is null or to_regclass('public.user_roles') is null
 then raise exception 'Reviewed institutional identity foundation required'; end if;
end $guard$;
create schema uni_campaign_private;
revoke all on schema uni_campaign_private from public,anon,authenticated;
grant usage on schema uni_campaign_private to authenticated;
create function uni_campaign_private.has_centre_role(p_tenant uuid,p_role text)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select auth.uid() is not null and p_tenant is not null
 and p_role in ('marketing_officer','centre_director')
 and unipathway_identity.session_approved() is true
 and exists(select 1 from public.tenants t where t.id=p_tenant and t.status::text='active')
 and exists(select 1 from public.profiles p where p.user_id=auth.uid() and p.tenant_id=p_tenant)
 and exists(select 1 from public.user_roles r where r.user_id=auth.uid() and r.tenant_id=p_tenant and r.role::text=p_role)
$fn$;
revoke all on function uni_campaign_private.has_centre_role(uuid,text) from public,anon,authenticated;
grant execute on function uni_campaign_private.has_centre_role(uuid,text) to authenticated;
create table public.uni_campaign_drafts(
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id) on delete restrict,
 campaign_id uuid not null, revision integer not null check(revision between 1 and 10000),
 name text not null check(length(btrim(name)) between 1 and 120 and name !~ '[[:cntrl:]]'),
 subject text not null check(length(btrim(subject)) between 1 and 180 and subject !~ '[[:cntrl:]]'),
 body text not null check(length(btrim(body)) between 1 and 10000),
 audience text not null check(audience in ('prospective_opt_in','enrolled_opt_in','alumni_opt_in')),
 consent_ref text not null check(consent_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 created_by uuid not null default auth.uid(), created_at timestamptz not null default now(),
 unique(tenant_id,campaign_id,revision), unique(tenant_id,campaign_id,id)
);
create table public.uni_campaign_reviews(
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null,campaign_id uuid not null,
 draft_id uuid not null unique,
 decision text not null check(decision in ('accepted_for_planning','changes_requested')),
 review_ref text not null check(review_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 reviewed_by uuid not null default auth.uid(), reviewed_at timestamptz not null default now(),
 foreign key(tenant_id,campaign_id,draft_id) references public.uni_campaign_drafts(tenant_id,campaign_id,id) on delete restrict
);
alter table public.uni_campaign_drafts enable row level security;
alter table public.uni_campaign_reviews enable row level security;
revoke all on public.uni_campaign_drafts,public.uni_campaign_reviews from public,anon,authenticated;
grant select on public.uni_campaign_drafts,public.uni_campaign_reviews to authenticated;
grant insert(tenant_id,campaign_id,revision,name,subject,body,audience,consent_ref) on public.uni_campaign_drafts to authenticated;
grant insert(tenant_id,campaign_id,draft_id,decision,review_ref) on public.uni_campaign_reviews to authenticated;
create policy campaign_draft_read on public.uni_campaign_drafts for select to authenticated using(
 uni_campaign_private.has_centre_role(tenant_id,'marketing_officer') or uni_campaign_private.has_centre_role(tenant_id,'centre_director'));
create policy campaign_review_read on public.uni_campaign_reviews for select to authenticated using(
 uni_campaign_private.has_centre_role(tenant_id,'marketing_officer') or uni_campaign_private.has_centre_role(tenant_id,'centre_director'));
create policy unipathway_approved_mfa_session on public.uni_campaign_drafts as restrictive for all to authenticated using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
create policy unipathway_approved_mfa_session on public.uni_campaign_reviews as restrictive for all to authenticated using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
create policy campaign_draft_append on public.uni_campaign_drafts for insert to authenticated with check(
 created_by=(select auth.uid()) and uni_campaign_private.has_centre_role(tenant_id,'marketing_officer')
);
-- Avoid recursive RLS expansion: the invoker trigger reads the existing
-- revision history through the SELECT policy. No additional privilege.
create function uni_campaign_private.check_draft_revision()
returns trigger language plpgsql security invoker set search_path=''
as $fn$
declare prior integer;
begin
 if not uni_campaign_private.has_centre_role(new.tenant_id,'marketing_officer') then
  raise exception 'Verified centre marketing role required' using errcode='42501';
 end if;
 select coalesce(max(d.revision),0) into prior from public.uni_campaign_drafts d where d.tenant_id=new.tenant_id and d.campaign_id=new.campaign_id;
 if new.revision<>prior+1 then raise exception 'Refresh campaign revision'; end if;
 return new;
end
$fn$;
revoke all on function uni_campaign_private.check_draft_revision() from public,anon,authenticated;
create trigger campaign_draft_revision_guard before insert on public.uni_campaign_drafts
 for each row execute function uni_campaign_private.check_draft_revision();
create policy campaign_review_append on public.uni_campaign_reviews for insert to authenticated with check(
 reviewed_by=(select auth.uid()) and uni_campaign_private.has_centre_role(tenant_id,'centre_director')
 and exists(select 1 from public.uni_campaign_drafts d where d.tenant_id=uni_campaign_reviews.tenant_id
 and d.campaign_id=uni_campaign_reviews.campaign_id and d.id=uni_campaign_reviews.draft_id and d.created_by<>(select auth.uid())
 and not exists(select 1 from public.uni_campaign_drafts n where n.tenant_id=d.tenant_id and n.campaign_id=d.campaign_id and n.revision>d.revision))
);
-- Draft acceptance is not permission to send. No recipients, SMTP/API credentials,
-- contacts, scheduler, dispatch or analytics exist in this schema.
