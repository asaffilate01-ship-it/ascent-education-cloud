-- Owner-only audio and ungraded checks. No storage in public buckets, no release or grade writes.
create schema uni_learning_private;
revoke all on schema uni_learning_private from public,anon,authenticated,service_role;
create table uni_learning_private.clips(
 id uuid primary key default gen_random_uuid(), centre uuid not null, author uuid not null,
 persona text not null, book text not null, mime text not null, audio bytea not null,
 created_at timestamptz not null default now(), check(octet_length(audio) between 16 and 900000),
 foreign key (centre,author,persona,book) references public.uni_personal_books(centre,author,persona,title) on delete cascade on update cascade
);
create index on uni_learning_private.clips(centre,author,persona,book);
create table uni_learning_private.checks(
 id uuid primary key default gen_random_uuid(), tenant uuid not null, lesson uuid not null, revision integer not null,
 at_second int not null check(at_second between 0 and 28800), question text not null check(length(question) between 4 and 500),
 options jsonb not null, answer integer not null check(answer in (0,1)), explanation text not null check(length(explanation) between 3 and 800),
 author uuid not null, created_at timestamptz not null default now(),unique(lesson,revision,at_second)
);
create table uni_learning_private.responses(
 checkpoint uuid references uni_learning_private.checks(id), learner uuid not null, choice int not null check(choice in (0,1)),
 correct boolean not null, answered_at timestamptz not null default now(),primary key(checkpoint,learner)
);
alter table uni_learning_private.clips enable row level security;
alter table uni_learning_private.checks enable row level security;
alter table uni_learning_private.responses enable row level security;
revoke all on all tables in schema uni_learning_private from public,anon,authenticated,service_role;
create function public.uni_book_audio(p_role text,p_book text,p_action text,p_id uuid default null,p_mime text default null,p_audio text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); t uuid; a bytea; v uni_learning_private.clips;
begin
 if u is null or unipathway_identity.session_approved() is not true then raise exception 'Verify session';end if;
 select f.tenant_id into t from public.profiles f join public.user_roles r on r.user_id=f.user_id and r.tenant_id=f.tenant_id
 where f.user_id=u and r.role::text=p_role and p_role in ('student','lecturer') for update of f;
 if t is null or not exists(select 1 from public.uni_personal_books where centre=t and author=u and persona=p_role and title=p_book)
 then raise exception 'Save your private notebook first';end if;
 if p_action='list' then
 return (select coalesce(jsonb_agg(jsonb_build_object('id',id,'created_at',created_at) order by created_at desc),'[]'::jsonb) from uni_learning_private.clips where centre=t and author=u and persona=p_role and book=p_book);
 elsif p_action='save' then
 if p_id is null or p_mime is null or p_mime not in ('audio/webm','audio/mp4','audio/ogg') or p_audio is null or length(p_audio)>1200000 then raise exception 'Unsupported audio';end if;
 a:=decode(p_audio,'base64');
 if not ((p_mime='audio/webm' and substring(a from 1 for 4)=decode('1a45dfa3','hex')) or
 (p_mime='audio/mp4' and substring(a from 5 for 4)=decode('66747970','hex')) or
 (p_mime='audio/ogg' and substring(a from 1 for 4)=decode('4f676753','hex'))) then raise exception 'Audio container mismatch';end if;
 if (select count(*) from uni_learning_private.clips where author=u and centre=t)>=25 then raise exception 'Audio limit';end if;
 insert into uni_learning_private.clips(id,centre,author,persona,book,mime,audio) values(p_id,t,u,p_role,p_book,p_mime,a);
 return jsonb_build_object('id',p_id);
 end if;
 select * into strict v from uni_learning_private.clips where id=p_id and centre=t and author=u and persona=p_role and book=p_book;
 if p_action='read' then return jsonb_build_object('id',v.id,'mime',v.mime,'audio',encode(v.audio,'base64'));
 elsif p_action='delete' then delete from uni_learning_private.clips where id=v.id;return jsonb_build_object('id',v.id);end if;
 raise exception 'Unknown action';
end $$;
revoke all on function public.uni_book_audio(text,text,text,uuid,text,text) from public,anon,service_role;
grant execute on function public.uni_book_audio(text,text,text,uuid,text,text) to authenticated;

create function public.uni_lesson_checks(p_lesson uuid,p_revision int,p_role text,p_action text,p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); t uuid; m uuid; teach boolean:=p_role='lecturer'; q uni_learning_private.checks; a uni_learning_private.responses; pick int;
begin
 if u is null or p_role is null or p_role not in ('lecturer','student') or unipathway_identity.session_approved() is not true then raise exception 'Verify session'; end if;
 select l.tenant_id,l.module_id into t,m from public.unipathway_lessons l
 join public.modules x on x.id=l.module_id and x.tenant_id=l.tenant_id and x.status='active'
 join public.programmes p on p.id=x.programme_id and p.tenant_id=x.tenant_id and p.status='active'
 join public.profiles f on f.user_id=u and f.tenant_id=l.tenant_id
 join public.user_roles r on r.user_id=u and r.tenant_id=l.tenant_id and r.role::text=p_role
 where l.id=p_lesson and l.revision=p_revision and l.status='published'
 and ((teach and x.lecturer_id=u) or (not teach and exists(select 1 from public.student_enrolments e where e.tenant_id=l.tenant_id and e.student_id=u and e.programme_id=p.id and e.status='active'))) for share of l,x,p;
 if t is null then raise exception 'Lesson unavailable'; end if;
 if p_action='list' then
 return (select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'at',c.at_second,'question',c.question,'options',c.options) ||
 case when teach then jsonb_build_object('responses',(select count(*) from uni_learning_private.responses z where z.checkpoint=c.id),
 'correct_count',(select count(*) from uni_learning_private.responses z where z.checkpoint=c.id and z.correct),'answer',c.answer,'explanation',c.explanation)
 when b.learner is not null then jsonb_build_object('choice',b.choice,'correct',b.correct,'explanation',c.explanation,'answered_at',b.answered_at)
 else '{}'::jsonb end order by c.at_second),'[]'::jsonb)
 from uni_learning_private.checks c left join uni_learning_private.responses b on b.checkpoint=c.id and b.learner=u
 where c.tenant=t and c.lesson=p_lesson and c.revision=p_revision);
 elsif p_action='add' and teach then
 perform pg_advisory_xact_lock(hashtext(p_lesson::text));
 if (select count(*) from uni_learning_private.checks where lesson=p_lesson and revision=p_revision)>=20
 or jsonb_typeof(p_data->'options') is distinct from 'array' or jsonb_array_length(p_data->'options')<>2
 or exists(select 1 from jsonb_array_elements(p_data->'options') x where jsonb_typeof(x)<>'string' or length(trim(x#>>'{}')) not between 1 and 200)
 or lower(trim(p_data->'options'->>0))=lower(trim(p_data->'options'->>1)) then raise exception 'Invalid question';end if;
 insert into uni_learning_private.checks(tenant,lesson,revision,at_second,question,options,answer,explanation,author)
 values(t,p_lesson,p_revision,(p_data->>'at')::int,trim(p_data->>'question'),p_data->'options',(p_data->>'answer')::int,trim(p_data->>'explanation'),u) returning * into q;
 return jsonb_build_object('id',q.id);
 elsif p_action='answer' and not teach then
 select * into strict q from uni_learning_private.checks where id=(p_data->>'id')::uuid and lesson=p_lesson and tenant=t and revision=p_revision;
 pick:=(p_data->>'choice')::int;
 insert into uni_learning_private.responses values(q.id,u,pick,pick=q.answer,now()) on conflict do nothing;
 select * into strict a from uni_learning_private.responses where checkpoint=q.id and learner=u;
 return jsonb_build_object('id',q.id,'choice',a.choice,'correct',a.correct,'answered_at',a.answered_at,'explanation',q.explanation);
 end if;
 raise exception 'Action unavailable';
end $$;
revoke all on function public.uni_lesson_checks(uuid,int,text,text,jsonb) from public,anon,service_role;
grant execute on function public.uni_lesson_checks(uuid,int,text,text,jsonb) to authenticated;
-- Narrow existing permissive SELECT policies only. No new grants or writes.
create policy "Limit attendance reads to learner, assigned lecturer or centre oversight"
on public.attendance_records as restrictive for select to authenticated
using (
  tenant_id = public.get_user_tenant_id(auth.uid())
  and (
    student_id = auth.uid()
    or public.has_role(auth.uid(),'centre_director'::public.app_role)
    or public.has_role(auth.uid(),'programme_leader'::public.app_role)
    or public.has_role(auth.uid(),'superadmin'::public.app_role)
    or (
      public.has_role(auth.uid(),'lecturer'::public.app_role)
      and exists (
        select 1 from public.modules m
        where m.id = attendance_records.module_id
          and m.tenant_id = attendance_records.tenant_id
          and m.lecturer_id = auth.uid()
      )
    )
  )
);