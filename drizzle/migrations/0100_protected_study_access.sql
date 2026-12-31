-- Apply via the institution's managed migration process. Empty gate at installation.
create schema study_guard;
--> statement-breakpoint
revoke all on schema study_guard from public, anon, authenticated;
--> statement-breakpoint
create table study_guard.bindings(
 centre uuid not null, source_id uuid not null, course uuid not null,
 edition text not null check(length(edition) between 1 and 128),
 current_copy boolean not null default false,
 protected boolean not null default false,
 primary key(centre,source_id));
--> statement-breakpoint
revoke all on study_guard.bindings from public,anon,authenticated;
--> statement-breakpoint
alter table study_guard.bindings enable row level security;
--> statement-breakpoint
create function study_guard.invalidate() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update study_guard.bindings set current_copy=false where source_id=old.id and current_copy;
 return null;
end $$;
--> statement-breakpoint
revoke all on function study_guard.invalidate() from public,anon,authenticated;
--> statement-breakpoint
create trigger invalidate_study_copy after update or delete on public.unipathway_lessons for each row execute function study_guard.invalidate();
--> statement-breakpoint
create function study_guard.is_locked(src uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from study_guard.bindings b where b.source_id=src and b.protected)
$$;
--> statement-breakpoint
revoke all on function study_guard.is_locked(uuid) from public,anon;
--> statement-breakpoint
grant usage on schema study_guard to authenticated,anon;
--> statement-breakpoint
grant execute on function study_guard.is_locked(uuid) to authenticated,anon;
--> statement-breakpoint
create policy protected_study_source on public.unipathway_lessons as restrictive for select to authenticated
 using (not study_guard.is_locked(id) or unipathway_acl.module_access(module_id,tenant_id,true));
--> statement-breakpoint
create policy protected_study_anon on public.unipathway_lessons as restrictive for select to anon using(not study_guard.is_locked(id));
--> statement-breakpoint
create function public.protected_study_access(p_centre uuid)
returns table (subject_id uuid, centre_id uuid, course_id uuid, source_id uuid, edition text)
language sql stable security definer set search_path='' as $$
 select distinct auth.uid(),b.centre,b.course,b.source_id,b.edition
 from study_guard.bindings b
 join public.unipathway_lessons l on l.id=b.source_id and l.tenant_id=b.centre
 join public.modules m on m.id=l.module_id and m.tenant_id=b.centre and m.programme_id=b.course
 join public.programmes p on p.id=b.course and p.tenant_id=b.centre
 join public.student_enrolments e on e.student_id=auth.uid() and e.tenant_id=b.centre and e.programme_id=b.course
 join public.user_roles r on r.user_id=auth.uid() and r.tenant_id=b.centre and r.role::text='student'
 where e.status='active' and p.status::text='active' and m.status::text='active'
 and l.status='published' and unipathway_acl.module_access(l.module_id,l.tenant_id) and unipathway_acl.enrolment_reader(e.student_id,e.programme_id,e.tenant_id)
 and auth.uid() is not null and b.centre=p_centre and b.current_copy
$$;
--> statement-breakpoint
revoke all on function public.protected_study_access(uuid) from public,anon;
--> statement-breakpoint
grant execute on function public.protected_study_access(uuid) to authenticated;
