-- Only for the disposable CI database. No production connection or credentials.
do $$ begin
 if current_database() <> 'academy_rehearsal' or exists(select from pg_namespace where nspname='auth')
 then raise exception 'Requires empty CI database'; end if;
end $$;
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false,banned_until timestamptz,deleted_at timestamptz);
create table auth.sessions(id uuid primary key,user_id uuid,aal text,not_after timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;
create function auth.uid() returns uuid language sql stable as $$select null::uuid$$;
CREATE TABLE public.tenants(id uuid PRIMARY KEY,name text,status text);
 CREATE TABLE public.profiles(user_id uuid PRIMARY KEY,tenant_id uuid,full_name text);
 CREATE TABLE public.user_roles(user_id uuid,tenant_id uuid,role text);
 CREATE TABLE public.student_enrolments(student_id uuid,tenant_id uuid,status text);
 CREATE TABLE public.unipathway_cctv_cameras(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,name text,location text,provider_camera_id text,enabled boolean,security_live boolean,security_playback boolean);
 CREATE TABLE public.cctv_access_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid,camera_id uuid,user_id uuid,mode text,reason text,starts_at timestamptz,ends_at timestamptz,created_at timestamptz DEFAULT now());
alter table public.unipathway_cctv_cameras enable row level security;
grant all on public.unipathway_cctv_cameras to anon, authenticated;
\ir activation/hosted-install.sql
\ir activation/camera-permissions.sql
\ir activation/institutional-session-check.sql
set role authenticated;
do $$ begin if public.unipathway_institutional_access() is distinct from false then raise exception 'Missing session was accepted'; end if; end $$;
reset role;
do $check$
begin
 if unipathway_identity.session_approved() or exists(select from campus_access.connectors) or exists(select from campus_access.owners) or exists(select from unipathway_site_ops.gate where writes_enabled or owner_reads_enabled) then raise exception 'Campus activated'; end if;
 if exists(select from pg_class where relnamespace='campus_access'::regnamespace and relkind='r' and (not relrowsecurity or has_table_privilege('authenticated',oid,'select') or has_table_privilege('anon',oid,'select'))) then raise exception 'Campus table access'; end if;
 if exists(select from pg_proc where pronamespace='public'::regnamespace and proname like 'campus_%' and has_function_privilege('anon',oid,'execute')) then raise exception 'Anonymous access'; end if;
 if to_regprocedure('public.campus_overview(uuid)') is null or to_regprocedure('public.campus_floor(uuid,text,text,uuid,text)') is null then raise exception 'Missing endpoint';end if;
 if campus_access.owner_ok(gen_random_uuid()) is true then raise exception 'Anonymous owner';end if;
end $check$;