create table public.uni_personal_books(
 centre uuid not null, author uuid not null references auth.users(id) on delete cascade,
 persona text not null check(persona in ('student','lecturer')), title text not null,
 revision integer not null, pages jsonb not null, updated_at timestamptz not null default now(),
 primary key(centre,author,persona,title)
);
alter table public.uni_personal_books enable row level security;
revoke all on public.uni_personal_books from public,anon,authenticated;
create function public.uni_personal_book(p_role text,p_action text,p_title text default null,p_revision integer default 0,p_pages jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); c uuid; item jsonb; stroke jsonb; v public.uni_personal_books;
begin
 if unipathway_identity.session_approved() is not true or u is null then raise exception 'Verify session' using errcode='42501';end if;
 select f.tenant_id into c from public.profiles f join public.user_roles r on r.user_id=f.user_id and r.tenant_id=f.tenant_id
 where f.user_id=u and r.role::text=p_role and p_role in ('student','lecturer') for update of f;
 if c is null then raise exception 'Access unavailable' using errcode='42501';end if;
 if p_action='list' then return (select jsonb_build_object('titles',coalesce(jsonb_agg(title order by updated_at desc),'[]'::jsonb)) from public.uni_personal_books where centre=c and author=u and persona=p_role);end if;
 if p_title is null or length(trim(p_title)) not between 1 and 80 or p_title<>trim(p_title) or p_title ~ '[[:cntrl:]]' then raise exception 'Invalid title';end if;
 select * into v from public.uni_personal_books where centre=c and author=u and persona=p_role and title=p_title;
 if p_action='read' then return jsonb_build_object('revision',coalesce(v.revision,0),'pages',v.pages);end if;
 if p_revision is distinct from coalesce(v.revision,0) then raise exception 'Revision changed' using errcode='40001';end if;
 if v.revision is null and (select count(*) from public.uni_personal_books where centre=c and author=u and persona=p_role)>=100 then raise exception 'Book limit';end if;
 if p_action is distinct from 'save' or p_pages is null or octet_length(p_pages::text)>1500000 or jsonb_typeof(p_pages)<>'array' or jsonb_array_length(p_pages) not between 1 and 20 then raise exception 'Invalid notebook';end if;
 for item in select value from jsonb_array_elements(p_pages) loop
 if jsonb_typeof(item)<>'object' or not (item ?& array['text','paper','ink']) or jsonb_typeof(item->'text')<>'string' or length(item->>'text')>8000 or coalesce(item->>'paper','') not in ('Plain','Grid','Ruled') or jsonb_typeof(item->'ink')<>'array' or jsonb_array_length(item->'ink')>1500 then raise exception 'Invalid page'; end if;
 for stroke in select value from jsonb_array_elements(item->'ink') loop
 if coalesce(stroke->>'color','') not in ('navy','red','green','highlight','eraser') or jsonb_typeof(stroke->'points') is distinct from 'string' or length(stroke->>'points')>60000 or (stroke->>'points') !~ '^[0-9]{1,3},[0-9]{1,3}( [0-9]{1,3},[0-9]{1,3})*$' then raise exception 'Invalid stroke';end if;
 end loop;end loop;

 insert into public.uni_personal_books(centre,author,persona,title,revision,pages) values(c,u,p_role,p_title,p_revision+1,p_pages)
 on conflict(centre,author,persona,title) do update set revision=excluded.revision,pages=excluded.pages,updated_at=now();
 return jsonb_build_object('revision',p_revision+1);
end $$;
revoke all on function public.uni_personal_book(text,text,text,integer,jsonb) from public,anon,authenticated;
grant execute on function public.uni_personal_book(text,text,text,integer,jsonb) to authenticated;