-- Staging only. A trusted admissions operator maps a dedicated invoice to a
-- checked learner and an approved offering. Payment clients have no write path.
create schema tuition_delivery;
revoke all on schema tuition_delivery from public,anon,authenticated;
create table tuition_delivery.offers(
 id uuid primary key, institution uuid not null, destination uuid not null,
 capacity integer not null check(capacity between 1 and 500),
 amount_minor bigint not null check(amount_minor between 1 and 9007199254740991),
 starts_on date not null, ends_on date not null check(ends_on>=starts_on),
 subject_ids uuid[] not null default '{}', school_agreement uuid,
 enabled boolean not null default false
);
create table tuition_delivery.orders(
 invoice uuid primary key, offer uuid not null references tuition_delivery.offers,
 learner uuid not null, approved_by uuid not null check(approved_by<>learner),
 renewal_of uuid references tuition_delivery.orders(invoice),
 enrolment uuid, fulfilled_at timestamptz,
 unique(offer,learner),unique(renewal_of),
 check((enrolment is null)=(fulfilled_at is null))
);
create table tuition_delivery.events(
 id uuid primary key default gen_random_uuid(),
 invoice uuid unique not null references tuition_delivery.orders,
 recorded_at timestamptz not null default now(),
 delivered_at timestamptz
);
revoke all on all tables in schema tuition_delivery from public,anon,authenticated;
-- Call from a trusted reconciliation worker after the existing payment transaction
-- commits. Never accept fee, status, student or course from a checkout redirect.
create function tuition_delivery.fulfil(ref uuid) returns uuid
language plpgsql security invoker set search_path='' as $$
declare o tuition_delivery.orders; f tuition_delivery.offers; result uuid;
begin
 select * into strict o from tuition_delivery.orders where invoice=ref for update;
 if o.enrolment is not null then return o.enrolment; end if;
 select * into strict f from tuition_delivery.offers where id=o.offer for update;
 if not f.enabled or f.ends_on<current_date then raise exception 'Offer unavailable'; end if;
 if o.renewal_of is not null and not exists(
  select 1 from tuition_delivery.orders prior join tuition_delivery.offers old on prior.offer=old.id
  where prior.invoice=o.renewal_of and prior.learner=o.learner and prior.enrolment is not null
  and old.institution=f.institution and old.destination=f.destination and old.ends_on<f.starts_on
  and old.school_agreement is not distinct from f.school_agreement and old.subject_ids=f.subject_ids
 ) then raise exception 'Unverified renewal'; end if;
 -- Serialise approvals across offers for the same learner and destination.
 perform pg_advisory_xact_lock(hashtext(o.learner::text),hashtext(f.destination::text));
 if (select count(*) from tuition_delivery.orders where offer=f.id and enrolment is not null)>=f.capacity
 then raise exception 'Capacity reached, paid order requires review'; end if;
 if not exists(select 1 from public.invoices i where i.id=ref and i.tenant_id=f.institution
  and i.student_id=o.learner and i.status='paid' and i.amount*100=f.amount_minor and i.paid=i.amount
  and coalesce(i.sponsor_amount,0)=0 and i.amount=(select sum(p.amount) from public.payments p
   where p.tenant_id=f.institution and p.invoice_id=i.id and p.status='verified'
   and p.verified_by is not null and p.verified_by<>o.learner) for update)
 then raise exception 'Payment not verified'; end if;
 if not exists(select 1 from public.user_roles where tenant_id=f.institution and user_id=o.learner and role::text='student')
 or not exists(select 1 from public.school_tuition_tracks where id=f.destination and tenant_id=f.institution and active and launch_phase=1)
 or cardinality(f.subject_ids) not between 1 and 4 or cardinality(f.subject_ids)<>(select count(distinct id)
  from public.school_tuition_subjects where tenant_id=f.institution and track_id=f.destination and active and id=any(f.subject_ids))
 then raise exception 'Placement unavailable';end if;
 if exists(select 1 from public.tuition_enrolments where tenant_id=f.institution and student_id=o.learner
 and track_id=f.destination and status in ('active','paused') and coalesce(ends_on,'infinity'::date)>=f.starts_on
 and coalesce(starts_on,'-infinity'::date)<=f.ends_on) then raise exception 'Overlapping placement';end if;
 insert into public.tuition_enrolments(tenant_id,student_id,track_id,subject_ids,fee_pkr,starts_on,ends_on,status)
 values(f.institution,o.learner,f.destination,f.subject_ids,f.amount_minor/100.0,f.starts_on,f.ends_on,'active') returning id into result;
 update tuition_delivery.orders set enrolment=result,fulfilled_at=clock_timestamp() where invoice=ref;
 insert into tuition_delivery.events(invoice) values(ref);
 return result;
end $$;
revoke all on function tuition_delivery.fulfil(uuid) from public,anon,authenticated;
