-- REVIEW CANDIDATE ONLY. Not a tracked or applied migration.
-- Requires 0064 and existing module access helper. Apply in isolated rehearsal first.
-- Preserve the current baseline without inventing earlier review history.
create schema unipathway_course_studio;
revoke all on schema unipathway_course_studio from public,anon,authenticated;
create table unipathway_course_studio.revisions (
 draft_id uuid not null references public.uni_course_drafts(id) on delete restrict,
 revision int not null, snapshot jsonb not null, actor uuid,
 recorded_at timestamptz not null default now(), baseline boolean not null default false,
 primary key(draft_id,revision)
);
alter table unipathway_course_studio.revisions enable row level security;
revoke all on unipathway_course_studio.revisions from public,anon,authenticated;
-- Lock writes across baseline and trigger installation; apply as one transaction.
lock table public.uni_course_drafts in share row exclusive mode;
insert into unipathway_course_studio.revisions(draft_id,revision,snapshot,recorded_at,baseline)
select id,revision,to_jsonb(d),updated_at,true from public.uni_course_drafts d;
create function unipathway_course_studio.snapshot_revision() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and new.revision<>old.revision+1 then
  raise exception 'Course studio revision must advance';
 end if;
 insert into unipathway_course_studio.revisions(draft_id,revision,snapshot,actor)
 values(new.id,new.revision,to_jsonb(new),auth.uid());
 return new;
end $$;
revoke all on function unipathway_course_studio.snapshot_revision() from public,anon,authenticated;
create trigger uni_course_studio_snapshot after insert or update on public.uni_course_drafts
for each row execute function unipathway_course_studio.snapshot_revision();

create or replace function public.uni_course_studio(p_role text,p_action text,p_module uuid default null,p_member uuid default null,p_id uuid default null,p_revision integer default null,p_title text default null,p_body text default null,p_note text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); c uuid; admin boolean; manager boolean; d public.uni_course_drafts; result uuid;
begin
 if u is null or unipathway_identity.session_approved() is not true or not exists(
 select 1 from public.user_roles r join public.profiles f on f.user_id=r.user_id
 where r.user_id=u and r.role::text=p_role and
 ((p_role='superadmin' and r.tenant_id is null) or (r.tenant_id=f.tenant_id and p_role in ('centre_director','programme_leader','lecturer','assessor','office_admin','secretary','iqa_officer','marketing_officer'))))
 then raise exception 'Access denied' using errcode='42501';end if;
 select tenant_id into c from public.profiles where user_id=u;
 admin:=p_role in ('superadmin','centre_director'); manager:=admin or p_role='programme_leader';
 if p_action='modules' then
 return jsonb_build_object('modules',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'title',m.title,'code',m.code) order by m.title)
 from public.modules m where (p_role='superadmin' or m.tenant_id=c) and
 ((manager and public.can_manage_unipathway_module(m.id)) or exists(select 1 from public.uni_course_creators a where a.module_id=m.id and a.centre=m.tenant_id and a.member=u and a.enabled))),'[]'::jsonb));
 end if;
 select m.tenant_id into c from public.modules m where m.id=p_module and (p_role='superadmin' or m.tenant_id=c) for update;
 if c is null then raise exception 'Module unavailable' using errcode='42501';end if;
 manager:=manager and public.can_manage_unipathway_module(p_module) is true;
 -- Approved handover only: an assigned tutor need not be an author or reviewer.
 if p_action in ('handover_list','handover_read') then
  if p_role is distinct from 'lecturer' or not exists(
   select 1 from public.modules m where m.id=p_module and m.tenant_id=c and m.lecturer_id=u
  ) or not coalesce(unipathway_acl.module_access(p_module,c,true),false)
  then raise exception 'Assigned tutor required' using errcode='42501'; end if;
  if p_action='handover_list' then
   return jsonb_build_object('items',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'title',x.title,'revision',x.revision) order by x.updated_at desc)
    from public.uni_course_drafts x where x.module_id=p_module and x.centre=c and x.stage='Approved' and x.reviewer is not null and x.reviewer<>x.author),'[]'::jsonb));
  end if;
  select * into d from public.uni_course_drafts where id=p_id and module_id=p_module and centre=c and stage='Approved' and reviewer is not null and reviewer<>author;
  if d.id is null then raise exception 'Approved material unavailable' using errcode='42501';end if;
  if p_revision is distinct from d.revision then raise exception 'Reopen latest version' using errcode='40001';end if;
  return jsonb_build_object('id',d.id,'module_id',d.module_id,'title',d.title,'body',d.body,'stage',d.stage,'revision',d.revision);
 end if;
 if not manager and not exists(select 1 from public.uni_course_creators a where a.module_id=p_module and a.centre=c and a.member=u and a.enabled) then raise exception 'Access denied' using errcode='42501';end if;
 if p_action='view' then
 return jsonb_build_object(
 'admin',admin and manager,'manager',manager,
 'members',case when admin and manager then (select coalesce(jsonb_agg(jsonb_build_object('id',f.user_id,'name',f.full_name,'assigned',coalesce(a.enabled,false)) order by f.full_name),'[]'::jsonb) from public.profiles f left join public.uni_course_creators a on a.member=f.user_id and a.module_id=p_module and a.centre=c
 where f.tenant_id=c and f.user_id<>u and (a.enabled or exists(select 1 from public.user_roles r where r.tenant_id=c and r.user_id=f.user_id and r.role::text in ('lecturer','assessor','office_admin','secretary','iqa_officer','marketing_officer')))) else '[]'::jsonb end,
 'items',(select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'title',b.title,'stage',b.stage,'revision',b.revision,'mine',b.author=u) order by b.updated_at desc),'[]'::jsonb) from public.uni_course_drafts b where b.module_id=p_module and b.centre=c and (b.author=u or (manager and b.stage<>'Draft'))));
 end if;
 if p_action in ('grant','revoke') and admin and manager and p_member<>u then
 if p_action='grant' and not exists(select 1 from public.profiles f join public.user_roles r on r.user_id=f.user_id and f.tenant_id=r.tenant_id where f.user_id=p_member and f.tenant_id=c and r.role::text in ('lecturer','assessor','office_admin','secretary','iqa_officer','marketing_officer')) then raise exception 'Ineligible';end if;
 if p_action='revoke' then
 update public.uni_course_creators set enabled=false,changed_at=now(),assigned_by=u where member=p_member and module_id=p_module and centre=c;
 else
 insert into public.uni_course_creators(module_id,centre,member,assigned_by,enabled) values(p_module,c,p_member,u,true)
 on conflict(module_id,member) do update set enabled=true,assigned_by=u,changed_at=now(),centre=c;
 end if;
 return jsonb_build_object('ok',true);
 end if;
 if p_action in ('save','submit') and (coalesce(length(trim(p_title)),0) not between 1 and 150 or coalesce(length(trim(p_body)),0) not between 1 and 50000) then raise exception 'Check fields';end if;
 if p_id is null and p_action='save' then
 insert into public.uni_course_drafts(module_id,centre,author,title,body,stage) values(p_module,c,u,p_title,p_body,'Draft') returning id into result;
 return jsonb_build_object('id',result);end if;
 select * into d from public.uni_course_drafts where id=p_id and module_id=p_module and centre=c for update;
 if d.id is null or (d.author<>u and (not manager or d.stage='Draft')) then raise exception 'Access denied' using errcode='42501';end if;
 if p_action='read' then return jsonb_build_object('title',d.title,'body',d.body,'feedback',d.feedback,'revision',d.revision,'stage',d.stage,'mine',d.author=u,'id',d.id,
 'history',coalesce((select jsonb_agg(jsonb_build_object('revision',v.revision,'stage',v.snapshot->>'stage','feedback',case when v.snapshot->>'stage' in ('Changes','Approved') then v.snapshot->>'feedback' else null end,'at',v.recorded_at,'baseline',v.baseline) order by v.revision desc)
 from unipathway_course_studio.revisions v where v.draft_id=d.id and (d.author=u or v.snapshot->>'stage'<>'Draft')),'[]'::jsonb));end if;
 if p_revision is distinct from d.revision then raise exception 'Reopen latest version' using errcode='40001';end if;
 if p_action='submit' and (p_title is distinct from d.title or p_body is distinct from d.body) then raise exception 'Save exact content before submitting' using errcode='40001';end if;
 if p_action in ('save','submit') and d.author=u and d.stage in ('Draft','Changes') then
 update public.uni_course_drafts set title=p_title,body=p_body,stage=case when p_action='submit' then 'Review' else stage end,revision=revision+1,updated_at=now() where id=d.id;
 elsif p_action in ('approve','return') and manager and d.author<>u and d.stage='Review' and length(trim(p_note)) between 1 and 4000 then
 update public.uni_course_drafts set stage=case when p_action='approve' then 'Approved' else 'Changes' end,feedback=p_note,reviewer=u,revision=revision+1,updated_at=now() where id=d.id;
 else raise exception 'Transition denied' using errcode='42501';end if;
 return jsonb_build_object('id',d.id);
end $$;
revoke all on function public.uni_course_studio(text,text,uuid,uuid,uuid,integer,text,text,text) from public,anon,authenticated;
grant execute on function public.uni_course_studio(text,text,uuid,uuid,uuid,integer,text,text,text) to authenticated;
