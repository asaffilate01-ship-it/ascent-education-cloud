-- Review only. Depends on institutional access, school-trials and tutor-intake.
-- These are expressions of interest. No link or write to enrolments or bookings.
create schema january_planning;
revoke all on schema january_planning from public,anon,authenticated,service_role;
create table january_planning.learners(
 id uuid primary key default gen_random_uuid(), centre uuid not null references public.tenants(id),
 account uuid not null, nickname text not null check(length(trim(nickname)) between 1 and 36 and nickname !~ '[[:cntrl:]]'),
 unique(centre,account,id));
create unique index learner_alias on january_planning.learners(centre,account,lower(nickname));
create table january_planning.requests(
 id uuid primary key default gen_random_uuid(), centre uuid not null, account uuid not null, learner uuid not null,
 kind text not null check(kind in ('Trial','Admissions')), course text not null, mode text not null check(mode in ('centre','online','hybrid')),
 preference text not null check(length(trim(preference)) between 2 and 140 and preference !~ '[[:cntrl:]]'),
 consent_version text not null default 'jan27-v1', submitted timestamptz not null default now(),
 state text not null default 'Requested' check(state in ('Requested','Reviewing','Contacted','Closed','Withdrawn')),
 changed_by uuid, changed_at timestamptz,
 foreign key(centre,account,learner) references january_planning.learners(centre,account,id));
create unique index active_interest on january_planning.requests(learner,course,kind) where state not in ('Withdrawn','Closed');
create index request_queue on january_planning.requests(centre,submitted desc,id);
alter table january_planning.learners enable row level security;
alter table january_planning.requests enable row level security;
revoke all on all tables in schema january_planning from public,anon,authenticated,service_role;

create function public.january_planner(p_role text,p_action text default 'list',p jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); site uuid; family boolean; children jsonb; items jsonb; skip int:=coalesce((p->>'offset')::int,0);
begin
 if actor is null or public.unipathway_institutional_access() is not true or p_role is null
 or p_role not in ('parent_guardian','student','admissions_admin','centre_director','superadmin')
 or skip not between 0 and 100000 then raise exception 'Access denied'; end if;
 select id into strict site from public.tenants where slug='unipathway' and status='active';
 if p_role='superadmin' then
  if p_action is distinct from 'list' or not exists(select from public.user_roles where user_id=actor and tenant_id is null and role::text='superadmin') then raise exception 'Access denied'; end if;
  return jsonb_build_object('requests',(select count(*) from january_planning.requests where centre=site and state='Requested'),
   'candidates',(select count(*) from tutor_intake.applications where tenant=site and state='New'));
 end if;
 if not exists(select from public.profiles a join public.user_roles r on r.user_id=a.user_id and r.tenant_id=a.tenant_id
 where a.user_id=actor and a.tenant_id=site and r.role::text=p_role) then raise exception 'Access denied'; end if;
 family:=p_role in ('student','parent_guardian');
 if family then
  perform pg_advisory_xact_lock(hashtextextended(actor::text,27));
  skip:=0;
 end if;
 if family and p_action='add' then
  if (select count(*) from january_planning.learners where account=actor and centre=site)>= (case when p_role='student' then 1 else 20 end) then raise exception 'Learner limit';end if;
  insert into january_planning.learners(centre,account,nickname) values(site,actor,trim(p->>'name'));
 elsif family and p_action='request' then
  if p->'consent' is distinct from 'true'::jsonb or (p->>'course') is null or p->>'course' not in ('pk9','pk10','pk11','pk12','intl9','intl10','intl11','intl12','ielts8','foundation','knowledge','skills','essential','options','intro','python','web','fullstack','ai','genai','agentic','database','ml','ethical','azure','gcp','analytics','devops','networking','office','design','cloud','aws','cyber')
   or not exists(select from january_planning.learners where id=(p->>'learner')::uuid and account=actor and centre=site)
   or (select count(*) from january_planning.requests where account=actor and centre=site and submitted>now()-interval '1 day')>=40
   then raise exception 'Invalid request'; end if;
  insert into january_planning.requests(centre,account,learner,kind,course,mode,preference)
    values(site,actor,(p->>'learner')::uuid,p->>'kind',p->>'course',p->>'mode',trim(p->>'preference'));
 elsif family and p_action='withdraw' then
  update january_planning.requests set state='Withdrawn',changed_by=actor,changed_at=now()
   where account=actor and centre=site and id=(p->>'id')::uuid and state not in ('Withdrawn','Closed');
  if not found then raise exception 'Refresh request';end if;
 elsif not family and p_action='update' then
  update january_planning.requests set state=p->>'next',changed_by=actor,changed_at=now()
   where centre=site and id=(p->>'id')::uuid and state=p->>'before' and
   (state,p->>'next') in (('Requested','Reviewing'),('Reviewing','Contacted'),('Contacted','Closed'));
  if not found then raise exception 'Refresh request';end if;
 elsif p_action is distinct from 'list' then raise exception 'Action denied';
 end if;
 if family then
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',nickname) order by nickname),'[]') into children
 from january_planning.learners where centre=site and account=actor;
 end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.submitted desc,q.id),'[]') into items from (
 select r.id,r.learner,l.nickname,r.kind,r.course,r.mode,r.preference,r.state,r.submitted,case when not family then a.email end as email
 from january_planning.requests r join january_planning.learners l on l.id=r.learner
 join public.profiles a on a.user_id=r.account and a.tenant_id=r.centre
 where r.centre=site and (not family or r.account=actor)
 order by r.submitted desc,r.id offset skip limit case when family then null else 31 end) q;
 return jsonb_build_object('tenant',site,'account',actor,'learners',children,'items',items);
end $$;
revoke all on function public.january_planner(text,text,jsonb) from public,anon,service_role;
grant execute on function public.january_planner(text,text,jsonb) to authenticated;

-- Filter before paging. Reuse the intake access check and keep CV detail in the audited reader.
create function public.january_tutor_search(p_query text,p_offset int,p_filters jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare site uuid; items jsonb; unit text:=p_filters->>'unit';
begin
 site:=(public.review_tutor_intake(null,p_offset,'view',null,p_query,null)->>'tenant')::uuid;
 if site is null or unit is null or unit not in ('tuition','professional','remote') or length(p_filters::text)>2000 then raise exception 'Invalid search';end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.received desc,q.id),'[]') into items from (
  select a.id,a.reference,a.received,a.state,a.mail_accepted,a.form->>'name' as name,a.form->'subjects' as subjects,
   exists(select from tutor_intake.applications b where b.tenant=site and b.digest=a.digest and b.id<>a.id) as related
  from tutor_intake.applications a where a.tenant=site
   and strpos(lower(concat_ws(' ',a.reference,a.form->>'name',a.form->>'email',a.form->>'phone',a.form->>'whatsapp',a.form->>'subjects',a.form->>'detail',a.form->>'skills',a.form->>'modes',a.form->>'slots',a.state)),lower(trim(p_query)))>0
   and (coalesce(p_filters->>'state','')='' or a.state=p_filters->>'state')
   and (coalesce(p_filters->>'mode','')='' or (a.form->'modes') ? (p_filters->>'mode'))
   and (coalesce(p_filters->>'subject','')='' or (a.form->'subjects') ? (p_filters->>'subject'))
   and (coalesce(p_filters->>'slot','')='' or (a.form->'slots') ? (p_filters->>'slot'))
   and strpos(lower(coalesce(a.form->>'city','')),lower(coalesce(p_filters->>'city','')))>0
   and strpos(lower(coalesce(a.form->>'skills','')),lower(coalesce(p_filters->>'skill','')))>0
   and (coalesce(p_filters->>'years','')='' or nullif(a.form->>'years','')::numeric >= (p_filters->>'years')::numeric)
   and (coalesce(p_filters->>'min','')='' or nullif(a.form->>unit,'')::int >= (p_filters->>'min')::int)
   and (coalesce(p_filters->>'max','')='' or nullif(a.form->>unit,'')::int <= (p_filters->>'max')::int)
  order by a.received desc,a.id offset p_offset limit 21) q;
 return jsonb_build_object('tenant',site,'items',items);
end $$;
revoke all on function public.january_tutor_search(text,int,jsonb) from public,anon,service_role;
grant execute on function public.january_tutor_search(text,int,jsonb) to authenticated;

create table january_planning.notes(
 id uuid primary key default gen_random_uuid(),
 candidate uuid not null references tutor_intake.applications(id) on delete cascade,
 author uuid not null, body text not null check(length(trim(body)) between 1 and 1500),
 created timestamptz not null default clock_timestamp());
alter table january_planning.notes enable row level security;
revoke all on january_planning.notes from public,anon,authenticated,service_role;
create index candidate_history on january_planning.notes(candidate,created desc);
create function public.january_tutor_notes(p_id uuid,p_body text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare site uuid; notes jsonb;
begin
 if p_id is null then raise exception 'Missing candidate';end if;
 -- Validates the candidate, institutional session, active centre and HR/director membership. Logs access.
 site:=(public.review_tutor_intake(p_id)->>'tenant')::uuid;
 if site is null then raise exception 'Access denied';end if;
 if p_body is not null then
  insert into january_planning.notes(candidate,author,body) values(p_id,auth.uid(),trim(p_body));
 end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.created desc),'[]') into notes from
 (select id,body,created from january_planning.notes where candidate=p_id order by created desc limit 50) q;
 return jsonb_build_object('tenant',site,'candidate',p_id,'notes',notes);
end $$;
revoke all on function public.january_tutor_notes(uuid,text) from public,anon,service_role;
grant execute on function public.january_tutor_notes(uuid,text) to authenticated;
