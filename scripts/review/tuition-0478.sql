-- One transaction. No learner release, identity decision, creator grant or course copy.
do $tuition$
declare centre uuid; programme uuid; inserted uuid;
begin
 perform set_config('lock_timeout','3s',true);
 perform pg_catalog.pg_advisory_xact_lock(7218901,pg_catalog.hashtext('unipathway'));
 lock table public.programmes, public.modules in access exclusive mode;
 lock table oq_inbox.identity_review, oq_inbox.drafts, oq_inbox.copies in share mode;
 if not exists(select from pg_trigger where tgrelid='oq_inbox.drafts'::regclass and tgname='protect_course_identity'
   and tgenabled='O' and tgfoid='oq_inbox.prevent_duplicate_identity()'::regprocedure)
 then raise exception 'Missing course identity guard'; end if;
 select id into strict centre from public.tenants where slug='unipathway' and status::text='active';
 select id into strict programme from public.programmes
 where tenant_id=centre and course_number='UP-SCH-TUITION' and status::text='draft'
 and awarding_body::text='UNIPATHWAY_DRAFT' and modules_count=4 and enrolled=0 and launch_phase is null;
 if (select md5(prosrc) from pg_proc where oid='public.oq_review_course(jsonb)'::regprocedure)
     is distinct from '510e6ab99fd5cd61f4f1df48bcefcfda'
 or not exists(select from oq_inbox.identity_review r join oq_inbox.drafts d on d.event_id=r.old_event
    where d.institution='unipathway' and d.course=r.old_course and d.revision=r.old_revision
    and r.source_course='27ef2e95-b4c8-4bf5-ba3e-72c9d44981c1' and r.source_revision=1
    and d.state='pending_local_review' and d.payload->>'title'='Cambridge IGCSE Computer Science 0478'
    and jsonb_array_length(d.payload->'classes')=10
    and r.fingerprint=encode(sha256(convert_to(d.payload::text,'UTF8')),'hex')
    and r.fingerprint='f069778077719a351695f0afc7be93405b9a81ab996bb01820a92edfc5531dc6'
    and r.decision is null and r.withdrawn_at is null
    and not exists(select from oq_inbox.copies c where c.event_id=r.old_event)
    and not exists(select from oq_inbox.drafts x where x.course in (r.old_course,r.source_course) and x.event_id<>r.old_event))
 then raise exception 'Review the inbox and receiver before provisioning'; end if;
 if (select count(*) from public.modules where programme_id=programme)<>4
 or (select count(distinct code) from public.modules where programme_id=programme and tenant_id=centre
    and code in ('UP-SCH-TUITION-01','UP-SCH-TUITION-02','UP-SCH-TUITION-03','UP-SCH-TUITION-04')
    and status::text='draft' and lecturer_id is null)<>4
 or exists(select from public.modules where tenant_id=centre and (code ilike '%0478%' or title ilike '%0478%'))
 or (select count(*) from pg_class where oid in ('public.modules'::regclass,'public.programmes'::regclass) and relrowsecurity)<>2
 or not exists(select from pg_trigger where tgrelid='public.modules'::regclass and tgname='aa_school_draft_guard'
    and tgenabled='O' and tgfoid='unipathway_school_drafts.guard_module()'::regprocedure)
 or not exists(select from pg_trigger where tgrelid='public.programmes'::regclass and tgname='aa_school_draft_guard'
    and tgenabled='O' and tgfoid='unipathway_school_drafts.guard_programme()'::regprocedure)
 then raise exception 'Check protected tuition outline and guards'; end if;

 -- Same transactional provisioning pattern as 0088. Other guards and RLS remain in place.
 alter table public.modules disable trigger aa_school_draft_guard;
 insert into public.modules(tenant_id,programme_id,title,code,module_number,credits,lecturer_id,status)
 values (centre,programme,'Cambridge IGCSE Computer Science 0478','UP-SCH-TUITION-0478','5',0,null,'draft')
 returning id into strict inserted;
 alter table public.modules enable trigger aa_school_draft_guard;
 alter table public.programmes disable trigger aa_school_draft_guard;
 update public.programmes set modules_count=5 where id=programme and tenant_id=centre and modules_count=4;
 if not found then raise exception 'Outline changed'; end if;
 alter table public.programmes enable trigger aa_school_draft_guard;
 if not exists(select from public.modules where id=inserted and tenant_id=centre and status::text='draft'
    and lecturer_id is null and programme_id=programme and credits=0)
 or (select count(*) from pg_trigger where tgrelid in ('public.modules'::regclass,'public.programmes'::regclass)
     and tgname='aa_school_draft_guard' and tgenabled='O')<>2
 then raise exception 'Private state or guard mismatch'; end if;
end $tuition$;

-- A matching payload alone is never authority to stage a second identity.
-- The private decision must bind the precise legacy event, edition and active centre.
create function oq_inbox.reviewed_reissue(cid uuid, rev int, content jsonb, centre_id uuid)
returns boolean language sql stable set search_path='' as $$
 select exists (
  select from oq_inbox.identity_review r
  join oq_inbox.drafts d on d.event_id=r.old_event and d.course=r.old_course and d.revision=r.old_revision
  join public.tenants t on t.id=r.tenant and t.slug='unipathway' and t.status::text='active'
  where r.source_course=cid and r.source_revision=rev and r.tenant=centre_id
    and r.decision is not null and r.reviewer is not null and r.approved_at<=statement_timestamp()
    and r.withdrawn_at is null and d.institution='unipathway' and d.state='pending_local_review'
    and d.payload=content and r.fingerprint=encode(sha256(convert_to(content::text,'UTF8')),'hex')
    and not exists(select from oq_inbox.drafts x where x.course=d.course and x.event_id<>d.event_id)
    and not exists(select from oq_inbox.copies x where x.event_id=d.event_id)
 )
$$;
revoke all on function oq_inbox.reviewed_reissue(uuid,int,jsonb,uuid) from public,anon,authenticated,service_role;

create or replace function oq_inbox.prevent_duplicate_identity() returns trigger
language plpgsql set search_path='' as $$
declare centre_id uuid;
begin
 if new.institution is distinct from 'unipathway' then raise exception 'Unexpected institution'; end if;
 perform pg_catalog.pg_advisory_xact_lock(7218901,pg_catalog.hashtext(new.institution));
 if exists(select from oq_inbox.identity_review where old_course=new.course) then
  raise exception 'Legacy identity held for review';
 end if;
 if exists(select from oq_inbox.identity_review where source_course=new.course) then
  select id into strict centre_id from public.tenants where slug='unipathway' and status::text='active';
  if not oq_inbox.reviewed_reissue(new.course,new.revision,new.payload,centre_id)
    or exists(select from oq_inbox.drafts d where d.payload=new.payload and not exists(
      select from oq_inbox.identity_review r where r.source_course=new.course and r.old_event=d.event_id))
  then raise exception 'Independent course identity review required'; end if;
 elsif exists(select from oq_inbox.drafts d where d.institution=new.institution and d.course<>new.course and d.payload=new.payload)
 then raise exception 'Content already exists under another course. Reconcile before staging.'; end if;
 return new;
end $$;

create function oq_inbox.identity_held(cid uuid, rev int, content jsonb, centre_id uuid, actor_id uuid)
returns boolean language sql stable set search_path='' as $$
 select exists(select from oq_inbox.identity_review where old_course=cid or (source_course=cid and reviewer=actor_id))
   or ((coalesce(content->>'title','')='Cambridge IGCSE Computer Science 0478'
     or exists(select from oq_inbox.identity_review where source_course=cid))
     and not oq_inbox.reviewed_reissue(cid,rev,content,centre_id))
$$;
revoke all on function oq_inbox.identity_held(uuid,int,jsonb,uuid,uuid) from public,anon,authenticated,service_role;

create or replace function public.oq_review_course(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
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
  return (select coalesce(jsonb_agg(jsonb_build_object('id',d.event_id,'title',left(d.payload->>'title',300),'revision',d.revision,'count',jsonb_array_length(d.payload->'classes'),'version',left(d.payload->>'version',120),'identityHold',oq_inbox.identity_held(d.course,d.revision,d.payload,scope_id,actor),'copied',
  (select count(*) from oq_inbox.copies c where c.event_id=d.event_id and c.target=dest)) order by d.received_at desc),'[]'::jsonb)
  from (select a.* from oq_inbox.drafts a where a.institution='unipathway' and a.state='pending_local_review' and not exists(select from oq_inbox.drafts b where b.course=a.course and b.revision>a.revision) order by a.received_at desc limit 100) d);
 end if;
 select * into strict item from oq_inbox.drafts where event_id=(p->>'event')::uuid and institution='unipathway' and state='pending_local_review';
 perform pg_advisory_xact_lock(hashtextextended(item.course::text,0));
 if exists(select from oq_inbox.drafts where course=item.course and revision>item.revision) or item.revision is distinct from (p->>'revision')::int then raise exception 'Reload course';end if;
 -- A historic inbox event is never proof of release. Reissue only through the central review process.
 if op='copy' then
  perform 1 from oq_inbox.identity_review where old_course=item.course or source_course=item.course for share;
  if oq_inbox.identity_held(item.course,item.revision,item.payload,scope_id,actor) then raise exception 'Independent course identity review required'; end if;
  if (item.payload->>'title'='Cambridge IGCSE Computer Science 0478') is distinct from
    exists(select from public.modules m where m.id=dest and m.tenant_id=scope_id and m.code='UP-SCH-TUITION-0478')
  then raise exception 'Check the tuition destination'; end if;
 end if;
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
