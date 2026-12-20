create table public.uni_learning_comments(
 id uuid primary key, centre uuid not null, kind text not null check(kind in ('practice','assignment')),
 target uuid not null, learner uuid not null, tutor uuid not null, author uuid not null,
 personal boolean not null, body text not null check(length(btrim(body)) between 1 and 3000),
 sent_at timestamptz not null default clock_timestamp(),
 check(learner<>tutor and author in (learner,tutor))
);
create index uni_learning_comment_lookup on public.uni_learning_comments(centre,kind,target,learner,tutor,sent_at desc);
alter table public.uni_learning_comments enable row level security;
revoke all on public.uni_learning_comments from public,anon,authenticated,service_role;
create function public.uni_learning_thread(p_kind text,p_target uuid,p_teacher boolean,p_learner uuid default null,p_personal boolean default false,p_id uuid default null,p_body text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); c uuid; s uuid; t uuid; m uuid; course uuid;
begin
 if u is null or unipathway_identity.session_approved() is not true or p_teacher is null or p_personal is null then
 raise exception 'Approved session required' using errcode='42501'; end if;
 if p_kind='practice' then
 select x.tenant_id,p.student_id,x.lecturer_id,x.id,x.programme_id into c,s,t,m,course
 from public.unipathway_learning_tasks a join public.unipathway_learning_plans p on p.id=a.plan_id join public.modules x on x.id=p.module_id where a.id=p_target;
 elsif p_kind='assignment' then
 select x.tenant_id,x.lecturer_id,x.id,x.programme_id into c,t,m,course
 from public.unipathway_assessment_briefs b join public.modules x on x.id=b.module_id and x.tenant_id=b.tenant_id and x.lecturer_id=b.lecturer_id
 where b.id=p_target and b.status='published';
 s:=case when p_teacher then p_learner else u end;
 end if;
 if c is null or t is null or not exists(select 1 from public.profiles f join public.user_roles r on f.user_id=r.user_id and f.tenant_id=r.tenant_id
 where f.tenant_id=c and f.user_id=u and ((p_teacher and u=t and r.role='lecturer' and
 case when p_kind='practice' then public.can_manage_unipathway_module(m) else public.can_author_uni_assessment(m,c) end)
 or (not p_teacher and u=s and r.role='student' and
 case when p_kind='practice' then public.can_view_unipathway_module(m) else public.can_study_uni_assessment(p_target) end)))
 then raise exception 'Learning access unavailable' using errcode='42501'; end if;
 if p_kind='assignment' and p_teacher and s is null and p_body is null and p_id is null then
 return jsonb_build_object('roster',(select coalesce(jsonb_agg(jsonb_build_object('id',f.user_id,'name',f.full_name) order by f.full_name,f.user_id),'[]'::jsonb)
 from public.profiles f where f.tenant_id=c and f.user_id<>t and exists(select 1 from public.student_enrolments e where e.tenant_id=c and e.student_id=f.user_id and e.programme_id=course and e.status='active')
 and exists(select 1 from public.user_roles r where r.tenant_id=c and r.user_id=f.user_id and r.role='student')));
 end if;
 if s is null or s=t or (p_learner is not null and p_learner<>s) or not exists(
 select 1 from public.student_enrolments e join public.user_roles r on e.student_id=r.user_id and e.tenant_id=r.tenant_id
 join public.profiles f on f.user_id=e.student_id and f.tenant_id=e.tenant_id
 where e.tenant_id=c and e.student_id=s and e.programme_id=course and e.status='active' and r.role='student')
 then raise exception 'Learning access unavailable' using errcode='42501'; end if;
 if p_body is not null or p_id is not null then
 if p_body is null or p_id is null or length(trim(p_body)) not between 1 and 3000 or p_body !~ '[^[:space:]]' then raise exception 'Invalid comment';end if;
 insert into public.uni_learning_comments(id,centre,kind,target,learner,tutor,author,personal,body)
 values(p_id,c,p_kind,p_target,s,t,u,p_personal,btrim(p_body)) on conflict(id) do nothing;
 if not exists(select 1 from public.uni_learning_comments a where a.id=p_id and a.centre=c and a.kind=p_kind and a.target=p_target and a.learner=s and a.tutor=t and a.author=u and a.personal=p_personal and a.body=btrim(p_body)) then raise exception 'Request changed';end if;
 end if;
 return jsonb_build_object('receipt',p_id,'items',(select coalesce(jsonb_agg(q.entry order by q.sent_at,q.id),'[]'::jsonb) from (
 select a.sent_at,a.id,jsonb_build_object('id',a.id,'mine',a.author=u,'body',a.body,'sent',a.sent_at) entry from public.uni_learning_comments a
 where a.centre=c and a.kind=p_kind and a.target=p_target and a.learner=s and a.tutor=t and a.personal=p_personal and (not a.personal or a.author=u)
 order by a.sent_at desc,a.id desc limit 100) q));
end $$;
revoke all on function public.uni_learning_thread(text,uuid,boolean,uuid,boolean,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.uni_learning_thread(text,uuid,boolean,uuid,boolean,uuid,text) to authenticated;