-- Private unipathway course review. No enrolment, approval or publication.
create table oq_inbox.copies(
 event_id uuid not null references oq_inbox.drafts(event_id), target uuid not null, ordinal int not null check(ordinal between 1 and 120),
 actor uuid not null, draft_id uuid not null unique, copied_at timestamptz not null default clock_timestamp(),
 primary key(event_id,target,ordinal)
);
alter table oq_inbox.copies enable row level security;
revoke all on table oq_inbox.copies from public,anon,authenticated,service_role;
create function public.oq_review_course(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); dest uuid:=(p->>'target')::uuid; persona text:=p->>'role'; op text:=p->>'action'; scope_id uuid;
 item oq_inbox.drafts; n int; lesson jsonb; slide jsonb; field text; body_text text; sections jsonb:='[]'::jsonb;
 native_id uuid; edition_id uuid; receipt oq_inbox.copies; labels text[]:=array['Objective','Explanation','Worked example','Activity','Lab','Practice question','Homework','Revision','Reading'];
 keys text[]:=array['objective','explanation','workedExample','activity','lab','quiz','homework','revision','reading'];
begin
 if actor is null or dest is null or op is null or op not in ('list','read','copy') or p->>'institution' is distinct from 'unipathway' then raise exception 'Invalid request';end if;
 if unipathway_identity.session_approved() is not true or persona is null or persona not in ('centre_director','programme_leader') then raise exception 'Restricted';end if;
 select m.tenant_id into scope_id from public.modules m join public.tenants t on t.id=m.tenant_id
 where m.id=dest and t.slug='unipathway' and t.status::text in ('active','onboarding') and m.tenant_id=public.get_user_tenant_id(actor)
 and exists(select 1 from public.user_roles r where r.user_id=actor and r.tenant_id=m.tenant_id and r.role::text=persona)
 and public.can_manage_unipathway_module(m.id) is true for update of m;
 if scope_id is null or not exists(select 1 from oq_inbox.binding where institution='unipathway' and enabled) then raise exception 'Unavailable';end if;
 if op='list' then
  return (select coalesce(jsonb_agg(jsonb_build_object('id',d.event_id,'title',left(d.payload->>'title',300),'revision',d.revision,'count',jsonb_array_length(d.payload->'classes'),'version',left(d.payload->>'version',120),'copied',
  (select count(*) from oq_inbox.copies c where c.event_id=d.event_id and c.target=dest)) order by d.received_at desc),'[]'::jsonb)
  from (select a.* from oq_inbox.drafts a where a.institution='unipathway' and a.state='pending_local_review' and not exists(select from oq_inbox.drafts b where b.course=a.course and b.revision>a.revision) order by a.received_at desc limit 100) d);
 end if;
 select * into strict item from oq_inbox.drafts where event_id=(p->>'event')::uuid and institution='unipathway' and state='pending_local_review';
 perform pg_advisory_xact_lock(hashtextextended(item.course::text,0));
 if exists(select from oq_inbox.drafts where course=item.course and revision>item.revision) or item.revision is distinct from (p->>'revision')::int then raise exception 'Reload course';end if;
 n:=(p->>'ordinal')::int;
 if n is null or n not between 1 and jsonb_array_length(item.payload->'classes') then raise exception 'Unknown class'; end if;
 lesson:=item.payload->'classes'->(n-1);
 if jsonb_typeof(lesson) is distinct from 'object' or (lesson-(keys||array['title','slides']))<>'{}'::jsonb or jsonb_typeof(lesson->'slides') is distinct from 'array' or jsonb_array_length(lesson->'slides')<>6 then raise exception 'Unexpected class';end if;
 foreach field in array keys||array['title'] loop
  if jsonb_typeof(lesson->field) is distinct from 'string' or length(trim(lesson->>field)) not between 1 and 3000 then raise exception 'Invalid text';end if;
 end loop;
 body_text:='';
 for j in 1..9 loop
  body_text:=body_text||labels[j]||E'\n'||(lesson->>keys[j])||E'\n\n';
  sections:=sections||jsonb_build_array(jsonb_build_object('heading',labels[j],'narration',lesson->>keys[j]));
 end loop;
 for slide in select value from jsonb_array_elements(lesson->'slides') loop
  if jsonb_typeof(slide) is distinct from 'object' or (slide-array['title','body','support'])<>'{}'::jsonb then raise exception 'Unexpected slide';end if;
  foreach field in array array['title','body','support'] loop
   if jsonb_typeof(slide->field) is distinct from 'string' or length(trim(slide->>field)) not between 1 and 400 then raise exception 'Invalid slide';end if;
  end loop;
  body_text:=body_text||(slide->>'title')||E'\n'||(slide->>'body')||E'\n'||(slide->>'support')||E'\n\n';
  sections:=sections||jsonb_build_array(jsonb_build_object('heading',slide->>'title','narration',(slide->>'body')||E'\n'||(slide->>'support')));
 end loop;
 select * into receipt from oq_inbox.copies where event_id=item.event_id and target=dest and ordinal=n;
 if op='read' then return jsonb_build_object('lesson',lesson,'id',item.event_id,'revision',item.revision,'ordinal',n,'draft',receipt.draft_id,'at',receipt.copied_at);end if;
 if receipt.draft_id is null then
  if p->>'confirmed' is distinct from 'true' or length(lesson->>'title') not between 2 and 150 or length(body_text)> 50000 then raise exception 'Review class';end if;
  native_id:=(public.uni_course_studio(p_role=>persona,p_action=>'save',p_module=>dest,p_title=>lesson->>'title',p_body=>body_text)->>'id')::uuid;
  insert into oq_inbox.copies(event_id,target,ordinal,actor,draft_id) values(item.event_id,dest,n,actor,native_id) returning * into receipt;
 end if;
 return jsonb_build_object('id',item.event_id,'target',dest,'revision',item.revision,'ordinal',n,'draft',receipt.draft_id,'at',receipt.copied_at);
end $$;
revoke all on function public.oq_review_course(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.oq_review_course(jsonb) to authenticated;

-- Assigned teaching staff can read independently reviewed teaching text only.
create function public.uni_reviewed_creator_material(p_module uuid, p_draft uuid default null, p_revision integer default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); centre_id uuid; output jsonb;
begin
 if actor is null or unipathway_identity.session_approved() is not true then raise exception 'Restricted';end if;
 select m.tenant_id into strict centre_id from public.modules m
 join public.programmes p on p.id=m.programme_id and p.tenant_id=m.tenant_id and p.status='active'
 join public.tenants t on t.id=m.tenant_id and t.slug='unipathway' and t.status::text='active'
 where m.id=p_module and m.lecturer_id=actor and m.status='active' and m.tenant_id=public.get_user_tenant_id(actor)
 and exists(select 1 from public.user_roles r where r.tenant_id=m.tenant_id and r.user_id=actor and r.role::text='lecturer');
 select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'revision',d.revision,'title',d.title,'module',d.module_id)
 ||case when p_draft is null then '{}'::jsonb else jsonb_build_object('body',d.body) end order by d.updated_at desc),'[]'::jsonb) into output
 from public.uni_course_drafts d join oq_inbox.copies c on c.draft_id=d.id and c.target=d.module_id
 join oq_inbox.drafts src on src.event_id=c.event_id and src.institution='unipathway'
 where d.centre=centre_id and d.module_id=p_module and d.stage='Approved' and d.author<>d.reviewer
 and (p_draft is null or (d.id=p_draft and d.revision=p_revision))
 and exists(select from oq_inbox.binding where institution=src.institution and enabled)
 and not exists(select from oq_inbox.drafts newer where newer.course=src.course and newer.revision>src.revision);
 return output;
end $$;
revoke all on function public.uni_reviewed_creator_material(uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.uni_reviewed_creator_material(uuid,uuid,integer) to authenticated;
