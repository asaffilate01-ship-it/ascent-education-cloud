-- Empty private planning table for proposed January 2027 teaching packs. No rows are seeded.
create table public.uni_teaching_review_queue(
 tenant_id uuid not null references public.tenants(id) on delete restrict,
 programme_id uuid not null references public.programmes(id) on delete restrict,
 module_id uuid primary key references public.modules(id) on delete restrict,
 programme_code text not null,
 module_code text not null,
 module_title text not null,
 lesson_sections jsonb not null,
 proposed_on date not null,
 start_time time not null,
 end_time time not null,
 room text not null,
 capacity integer not null,
 batch text not null default 'jan-2027-v1',
 created_at timestamptz default now(),
 constraint uni_teaching_review_queue_sections_check check (jsonb_typeof(lesson_sections)='array' and jsonb_array_length(lesson_sections) between 4 and 12),
 constraint uni_teaching_review_queue_date_check check (proposed_on between date '2027-01-04' and date '2027-01-30' and extract(isodow from proposed_on) between 1 and 6),
 constraint uni_teaching_review_queue_time_check check (start_time>=time '08:00' and end_time<=time '21:00' and end_time=start_time+interval '90 minutes'),
 constraint uni_teaching_review_queue_room_check check ((room='MAIN20' and capacity=20) or (room in ('ROOM10A','ROOM10B','ROOM10C') and capacity=10)),
 constraint uni_teaching_review_queue_batch_check check (batch='jan-2027-v1'),
 constraint uni_teaching_review_queue_room_overlap exclude using gist (batch with =, room with =, tsrange(proposed_on+start_time,proposed_on+end_time) with &&)
);
comment on table public.uni_teaching_review_queue is 'Private planning proposals only. Times are Pakistan local time. Not a timetable, lesson, approval or staff record.';
create index uni_teaching_review_queue_tenant_idx on public.uni_teaching_review_queue(tenant_id);
create index uni_teaching_review_queue_programme_idx on public.uni_teaching_review_queue(programme_id);

revoke all on public.uni_teaching_review_queue from public, anon, authenticated;
grant select on public.uni_teaching_review_queue to authenticated;
alter table public.uni_teaching_review_queue enable row level security;

create function public.uni_teaching_review_queue_validate() returns trigger language plpgsql set search_path='' as $$
begin
 if exists(select 1 from jsonb_array_elements(case when jsonb_typeof(new.lesson_sections)='array' then new.lesson_sections else '[]'::jsonb end) e
   where case when jsonb_typeof(e)<>'object' then true
    else (select count(*) from jsonb_object_keys(e))<>2
      or coalesce(jsonb_typeof(e->'label'),'')<>'string' or coalesce(jsonb_typeof(e->'text'),'')<>'string'
      or btrim(e->>'label')='' or btrim(e->>'text')='' end)
 then raise exception 'Teaching review queue: each lesson section needs only a label and text'; end if;
 perform 1 from public.modules m
  join public.programmes p on p.id=m.programme_id
  join public.tenants t on t.id=m.tenant_id
  where m.id=new.module_id and m.programme_id=new.programme_id and m.tenant_id=new.tenant_id and p.tenant_id=new.tenant_id
   and p.course_number=new.programme_code and m.code=new.module_code and m.title=new.module_title
   and ((t.slug='unipathway' and p.status::text='active' and m.status::text='active'
         and p.awarding_body::text<>'UNIPATHWAY_DRAFT' and upper(m.code)<>'BUS407')
     or (t.slug='jhelum' and p.awarding_body::text='UNIPATHWAY_DRAFT' and p.status::text='draft' and m.status::text='draft'))
  for share of m,p;
 if not found then raise exception 'Teaching review queue: centre, programme, module, codes and title must match an allowed module'; end if;
 return new;
end $$;
revoke all on function public.uni_teaching_review_queue_validate() from public, anon, authenticated;
create trigger uni_teaching_review_queue_validate before insert or update on public.uni_teaching_review_queue
 for each row execute function public.uni_teaching_review_queue_validate();

create function unipathway_school_drafts.review_queue_matches(t uuid,p uuid,m uuid,pc text,mc text,mt text) returns boolean
 language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.modules x join public.programmes y on y.id=x.programme_id
  where x.id=m and x.programme_id=p and x.tenant_id=t and y.tenant_id=t and y.course_number=pc and x.code=mc and x.title=mt)
$$;
revoke all on function unipathway_school_drafts.review_queue_matches(uuid,uuid,uuid,text,text,text) from public, anon;
grant execute on function unipathway_school_drafts.review_queue_matches(uuid,uuid,uuid,text,text,text) to authenticated;

create policy "centre managers read matching teaching proposals" on public.uni_teaching_review_queue for select to authenticated
 using ((select public.unipathway_institutional_access())
  and unipathway_school_drafts.can_read(tenant_id)
  and unipathway_school_drafts.review_queue_matches(tenant_id,programme_id,module_id,programme_code,module_code,module_title));

-- Self-check: every probe row is undone; the table must finish empty.
do $$
declare
 slot jsonb:='{"lesson_sections":[{"label":"a","text":"b"},{"label":"a","text":"b"},{"label":"a","text":"b"},{"label":"a","text":"b"}],"proposed_on":"2027-01-04","start_time":"08:00","end_time":"09:30","room":"MAIN20","capacity":20,"batch":"jan-2027-v1"}';
 cen jsonb[]; bus jsonb; jh jsonb; cdraft jsonb; cases jsonb[]; c jsonb; got text; i integer:=0;
begin
 select array_agg(j) into cen from (select jsonb_build_object('tenant_id',m.tenant_id,'programme_id',m.programme_id,'module_id',m.id,'programme_code',p.course_number,'module_code',m.code,'module_title',m.title) j
  from public.modules m join public.programmes p on p.id=m.programme_id join public.tenants t on t.id=m.tenant_id
  where t.slug='unipathway' and p.status::text='active' and m.status::text='active' and m.code<>'BUS407' order by m.id limit 3) s;
 select jsonb_build_object('tenant_id',m.tenant_id,'programme_id',m.programme_id,'module_id',m.id,'programme_code',p.course_number,'module_code',m.code,'module_title',m.title) into bus
  from public.modules m join public.programmes p on p.id=m.programme_id where m.code='BUS407' limit 1;
 select jsonb_build_object('tenant_id',m.tenant_id,'programme_id',m.programme_id,'module_id',m.id,'programme_code',p.course_number,'module_code',m.code,'module_title',m.title) into jh
  from public.modules m join public.programmes p on p.id=m.programme_id join public.tenants t on t.id=m.tenant_id where t.slug='jhelum' order by m.id limit 1;
 select jsonb_build_object('tenant_id',m.tenant_id,'programme_id',m.programme_id,'module_id',m.id,'programme_code',p.course_number,'module_code',m.code,'module_title',m.title) into cdraft
  from public.modules m join public.programmes p on p.id=m.programme_id join public.tenants t on t.id=m.tenant_id
  where t.slug='unipathway' and p.awarding_body::text='UNIPATHWAY_DRAFT' order by m.id limit 1;
 if cardinality(cen)<>3 or bus is null or jh is null or cdraft is null then raise exception 'Teaching review queue self-check: probe modules not found'; end if;
 cases:=array[
  jsonb_build_object('e','ok','r',cen[1]||slot),
  jsonb_build_object('e','excl','r',cen[2]||slot||'{"start_time":"09:00","end_time":"10:30"}'),
  jsonb_build_object('e','ok','r',cen[2]||slot||'{"start_time":"09:30","end_time":"11:00"}'),
  jsonb_build_object('e','trigger','r',bus||slot||'{"room":"ROOM10A","capacity":10}'),
  jsonb_build_object('e','trigger','r',cen[3]||slot||'{"room":"ROOM10A","capacity":10,"module_title":"Not the title"}'),
  jsonb_build_object('e','check','r',cen[3]||slot||'{"room":"ROOM10A","capacity":10,"proposed_on":"2027-01-10"}'),
  jsonb_build_object('e','check','r',cen[3]||slot||'{"room":"ROOM10A","capacity":10,"proposed_on":"2027-02-01"}'),
  jsonb_build_object('e','check','r',cen[3]||slot||'{"room":"MAIN20","capacity":10,"proposed_on":"2027-01-05"}'),
  jsonb_build_object('e','check','r',cen[3]||slot||'{"room":"ROOM10A","capacity":10,"lesson_sections":[{"label":"a","text":"b"},{"label":"a","text":"b"},{"label":"a","text":"b"}]}'),
  jsonb_build_object('e','trigger','r',cen[3]||slot||'{"room":"ROOM10A","capacity":10,"lesson_sections":[{"label":"a","text":"b","x":1},{"label":"a","text":"b"},{"label":"a","text":"b"},{"label":"a","text":"b"}]}'),
  jsonb_build_object('e','check','r',cen[3]||slot||'{"room":"ROOM10A","capacity":10,"end_time":"09:00"}'),
  jsonb_build_object('e','check','r',cen[3]||slot||'{"room":"ROOM10A","capacity":10,"start_time":"20:00","end_time":"21:30"}'),
  jsonb_build_object('e','check','r',cen[3]||slot||'{"room":"ROOM10A","capacity":10,"batch":"other"}'),
  jsonb_build_object('e','ok','r',jh||slot||'{"room":"ROOM10B","capacity":10}'),
  jsonb_build_object('e','trigger','r',cdraft||slot||'{"room":"ROOM10C","capacity":10}'),
  jsonb_build_object('e','trigger','r',cen[3]||slot||jsonb_build_object('room','ROOM10C','capacity',10,'tenant_id',jh->'tenant_id'))
 ];
 begin
  foreach c in array cases loop
   i:=i+1;
   begin
    insert into public.uni_teaching_review_queue select * from jsonb_populate_record(null::public.uni_teaching_review_queue,c->'r');
    got:='ok';
   exception when exclusion_violation then got:='excl'; when check_violation then got:='check';
    when others then got:=case when sqlerrm like 'Teaching review queue:%' then 'trigger' else 'other: '||sqlerrm end;
   end;
   if got<>c->>'e' then raise exception 'case % expected % got %',i,c->>'e',got; end if;
  end loop;
  begin
   update public.uni_teaching_review_queue set module_title='Changed' where module_id=(cen[1]->>'module_id')::uuid;
   got:='ok';
  exception when others then got:=case when sqlerrm like 'Teaching review queue:%' then 'trigger' else 'other: '||sqlerrm end;
  end;
  if got<>'trigger' then raise exception 'update case got %',got; end if;
  if (select count(*) from public.uni_teaching_review_queue)<>3 then raise exception 'accepted probe count differs'; end if;
  raise exception 'review_queue_probe_undo';
 exception when others then
  if sqlerrm<>'review_queue_probe_undo' then raise exception 'Teaching review queue self-check failed: %',sqlerrm; end if;
 end;

 if exists(select 1 from public.uni_teaching_review_queue) then raise exception 'Teaching review queue self-check: table is not empty'; end if;
 if not (select relrowsecurity from pg_class where oid='public.uni_teaching_review_queue'::regclass)
  or (select count(*) from pg_policies where schemaname='public' and tablename='uni_teaching_review_queue')<>1
  or (select count(*) from pg_policies where schemaname='public' and tablename='uni_teaching_review_queue' and cmd='SELECT' and roles='{authenticated}')<>1
  or has_table_privilege('anon','public.uni_teaching_review_queue','select,insert,update,delete,truncate,references,trigger')
  or not has_table_privilege('authenticated','public.uni_teaching_review_queue','select')
  or has_table_privilege('authenticated','public.uni_teaching_review_queue','insert,update,delete,truncate,references,trigger')
  or has_function_privilege('anon','public.uni_teaching_review_queue_validate()','execute')
  or has_function_privilege('authenticated','public.uni_teaching_review_queue_validate()','execute')
  or has_function_privilege('anon','unipathway_school_drafts.review_queue_matches(uuid,uuid,uuid,text,text,text)','execute')
 then raise exception 'Teaching review queue self-check: access differs from the intended private state'; end if;
end $$;