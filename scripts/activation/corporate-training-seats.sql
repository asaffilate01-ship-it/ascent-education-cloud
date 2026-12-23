-- Directory records are director-readable only. No enrolment, invites, PII import or billing.
alter table public.corporate_learning_accounts
 add column employer_id uuid references public.unipathway_employer_organisations(id),
 add unique(tenant_id,employer_id);
alter table public.corporate_course_offers
 add column agreement_ref text, add column proposed_by uuid, add column reviewed_by uuid,
 add column review_ref text, add column seat_revision integer not null default 0,
 add unique(tenant_id,agreement_ref);
create table public.uni_corporate_events(
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, offer_id uuid not null,
 actor uuid not null, action text not null check(action in ('propose','confirm','reserve','release')),
 revision integer not null, references_used text[] not null, created_at timestamptz not null default now(),
 unique(offer_id,revision), foreign key(tenant_id,offer_id) references public.corporate_course_offers(tenant_id,id)
);
alter table public.uni_corporate_events enable row level security;
revoke all on public.uni_corporate_events from public,anon,authenticated,service_role;
grant select on public.uni_corporate_events to authenticated;
create policy corporate_history on public.uni_corporate_events for select to authenticated
 using (public.get_uni_employer_privacy_release(tenant_id,'centre_director')->>'ready'='true');

create function public.manage_uni_corporate_training(
 p_tenant uuid, p_action text, p_offer uuid default null, p_revision integer default null,
 p_employer uuid default null, p_course uuid default null, p_capacity integer default null,
 p_evidence text default null, p_refs text[] default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); item public.corporate_course_offers%rowtype;
 company public.unipathway_employer_organisations%rowtype;
 account uuid; employer uuid; course uuid; occupied int; changed int; refs text[];
begin
 if actor is null or p_tenant is null or public.get_uni_employer_privacy_release(p_tenant,'centre_director')
   is distinct from jsonb_build_object('version','unipathway-employer-privacy-v1','tenant',p_tenant,'actor',actor,'role','centre_director','ready',true)
 then raise exception 'Current centre director required'; end if;
 if p_action is null or p_action not in ('propose','confirm','reserve','release') then raise exception 'Invalid action'; end if;
 if p_action in ('propose','confirm') and (p_evidence is null or p_evidence !~ '^[A-Za-z0-9][A-Za-z0-9._/-]{4,79}$')
 then raise exception 'Agreement or review reference required'; end if;
 if p_action='propose' then
  if p_capacity is null or p_capacity not between 1 and 1000 then raise exception 'Invalid capacity'; end if;
  employer:=p_employer; course:=p_course;
 else
  select * into item from public.corporate_course_offers where tenant_id=p_tenant and id=p_offer for update;
  if not found or item.seat_revision is distinct from p_revision or item.proposed_by is null
    or item.seats is null or item.seats not between 1 and 1000 then raise exception 'Refresh agreement'; end if;
  select employer_id into employer from public.corporate_learning_accounts
   where tenant_id=p_tenant and id=item.corporate_account_id and active for share;
  course:=item.course_id;
 end if;
 if p_action<>'release' then
  select * into company from public.unipathway_employer_organisations
   where tenant_id=p_tenant and id=employer and status='verified' and verified_at is not null
    and verified_by is not null and nullif(btrim(verification_reference),'') is not null for share;
  if not found then raise exception 'Verified employer required'; end if;
  perform 1 from public.course_catalogue c join public.schools s on s.id=c.school_id and s.tenant_id=c.tenant_id
   where c.tenant_id=p_tenant and c.id=course and c.active and c.approval_status in ('approved','published')
    and s.active and s.code in ('technology','business','finance','health','travel','hospitality','aviation','construction','creative','beauty','languages','tuition')
    for share of c,s;
  if not found then raise exception 'Approved school course required'; end if;
 end if;
 if p_action='propose' then
  insert into public.corporate_learning_accounts(tenant_id,employer_id,company_name)
   values(p_tenant,company.id,company.name) on conflict(tenant_id,employer_id) do nothing;
  select id into account from public.corporate_learning_accounts where tenant_id=p_tenant and employer_id=company.id and active for share;
  if account is null then raise exception 'Inactive account'; end if;
  insert into public.corporate_course_offers(tenant_id,corporate_account_id,course_id,seats,agreement_ref,proposed_by)
   values(p_tenant,account,course,p_capacity,p_evidence,actor) returning * into item;
  refs:=array[p_evidence];
 elsif p_action='confirm' then
  if item.status<>'proposed' or item.proposed_by=actor or p_evidence=item.agreement_ref then raise exception 'Independent review required'; end if;
  update public.corporate_course_offers set status='confirmed',reviewed_by=actor,review_ref=p_evidence,seat_revision=seat_revision+1
   where id=item.id returning * into item;
  refs:=array[p_evidence];
 else
  if item.status<>'confirmed' or item.reviewed_by is null or item.reviewed_by=item.proposed_by then raise exception 'Confirmed agreement required'; end if;
  if p_refs is null or cardinality(p_refs) not between 1 and 100 or array_ndims(p_refs)<>1
   or exists(select from unnest(p_refs) r where r is null or r !~ '^[a-zA-Z0-9][a-zA-Z0-9_-]{2,39}$')
  then raise exception 'Use 1 to 100 employee codes'; end if;
  select array_agg(distinct upper(r)) into refs from unnest(p_refs) r;
  if cardinality(refs)<>cardinality(p_refs) then raise exception 'Duplicate codes'; end if;
  if p_action='reserve' then
   select count(*) into occupied from public.corporate_seat_allocations where offer_id=item.id and invitation_status<>'released';
   if occupied+cardinality(refs)>item.seats then raise exception 'Capacity exceeded'; end if;
   insert into public.corporate_seat_allocations as seats(tenant_id,offer_id,employee_name,employee_reference,invitation_status)
    select p_tenant,item.id,'Reserved seat',r,'reserved' from unnest(refs) r
    on conflict(offer_id,employee_reference) do update set invitation_status='reserved' where seats.invitation_status='released';
  else
   update public.corporate_seat_allocations set invitation_status='released'
    where tenant_id=p_tenant and offer_id=item.id and employee_reference=any(refs) and invitation_status='reserved'
      and learner_user_id is null and invited_at is null and accepted_at is null;
  end if;
  get diagnostics changed=row_count;
  if changed<>cardinality(refs) then raise exception 'Seat conflict'; end if;
  update public.corporate_course_offers set seat_revision=seat_revision+1 where id=item.id returning * into item;
 end if;
 insert into public.uni_corporate_events(tenant_id,offer_id,actor,action,revision,references_used)
  values(p_tenant,item.id,actor,p_action,item.seat_revision,refs);
 return jsonb_build_object('tenant',p_tenant,'offer',item.id,'revision',item.seat_revision,'action',p_action,'actor',actor);
end $$;
revoke all on function public.manage_uni_corporate_training(uuid,text,uuid,integer,uuid,uuid,integer,text,text[]) from public,anon,service_role;
grant execute on function public.manage_uni_corporate_training(uuid,text,uuid,integer,uuid,uuid,integer,text,text[]) to authenticated;
