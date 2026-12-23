-- Additive forward candidate for the five remaining director and student directory readers.
-- Empty by design. No external provisioning, registration, publication or account changes.
create table public.microsoft_brand_profiles (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), name text not null default 'UniPathway',
 primary_hex text, logo_light_reference text, logo_dark_reference text, meeting_background_reference text, signin_background_reference text,
 invitation_logo_reference text, help_url text, privacy_url text, terms_url text, active boolean not null default false, unique(tenant_id,name)
);
alter table public.microsoft_brand_profiles enable row level security;
revoke all on public.microsoft_brand_profiles from public, anon, authenticated;
grant select on public.microsoft_brand_profiles to authenticated;
create policy centre_directory_read on public.microsoft_brand_profiles for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
  and active
);

create table public.teams_class_templates (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), name text not null,
 class_mode text not null check(class_mode in ('tutorial','seminar','workshop','lecture','webinar','townhall')),
 min_students integer not null default 1, max_students integer, mic_default boolean not null default false, camera_default boolean not null default false,
 whiteboard boolean not null default true, qna boolean not null default true, polls boolean not null default true, breakout boolean not null default false,
 moderator_required boolean not null default false, recording_default boolean not null default false, transcript_default boolean not null default false,
 teams_brand_theme text, active boolean not null default false, unique(tenant_id,name)
);
alter table public.teams_class_templates enable row level security;
revoke all on public.teams_class_templates from public, anon, authenticated;
grant select on public.teams_class_templates to authenticated;
create policy centre_directory_read on public.teams_class_templates for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'centre_director'::public.app_role))
  and active
);

create table public.student_life_activities (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id),
 name text not null, activity_type text not null check(activity_type in ('debate','technology','sports','chess','literature','arts','entrepreneurship','volunteering','academic','other')),
 description text, staff_lead_id uuid, capacity integer, active boolean not null default false, created_at timestamptz not null default now(),
 unique(tenant_id,id)
);
alter table public.student_life_activities enable row level security;
revoke all on public.student_life_activities from public, anon, authenticated;
grant select on public.student_life_activities to authenticated;
create policy centre_directory_read on public.student_life_activities for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'student'::public.app_role))
  and active
);

create table public.competitions (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), title text not null, competition_type text not null,
 scope text not null check(scope in ('intra_school','inter_school','inter_department','inter_centre','inter_university','external','sponsored')),
 host_name text, venue text, starts_at timestamptz, ends_at timestamptz, registration_deadline timestamptz, sponsor_name text, sponsor_value numeric,
 status text not null default 'draft' check(status in ('draft','open','confirmed','completed','cancelled')), rules text, created_at timestamptz not null default now()
);
alter table public.competitions add column city text;
alter table public.competitions add column province text;
alter table public.competitions add column competition_stage text not null default 'local' check(competition_stage in ('local','city','regional','provincial','national','inter_university','external'));
alter table public.competitions add column participant_fee numeric not null default 0;
alter table public.competitions add column fee_currency text not null default 'PKR';
alter table public.competitions add column fee_notes text;
alter table public.competitions enable row level security;
revoke all on public.competitions from public, anon, authenticated;
grant select on public.competitions to authenticated;
create policy centre_directory_read on public.competitions for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'student'::public.app_role))
  and status in ('open','confirmed')
);

create table public.activity_hubs (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references public.tenants(id), activity_id uuid not null,
 city text not null, province text, coordinator_user_id uuid, venue text, capacity integer, active boolean not null default false,
 unique(tenant_id,activity_id,city),
 foreign key(tenant_id,activity_id) references public.student_life_activities(tenant_id,id)
);
alter table public.activity_hubs enable row level security;
revoke all on public.activity_hubs from public, anon, authenticated;
grant select on public.activity_hubs to authenticated;
create policy centre_directory_read on public.activity_hubs for select to authenticated using (
  (select public.unipathway_institutional_access()) is true
  and tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  and (select public.has_role((select auth.uid()),'student'::public.app_role))
  and active and exists (select 1 from public.student_life_activities a where a.id=activity_hubs.activity_id and a.tenant_id=activity_hubs.tenant_id and a.active)
);
