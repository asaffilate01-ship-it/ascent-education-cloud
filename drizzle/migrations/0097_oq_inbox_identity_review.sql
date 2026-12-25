create table if not exists oq_inbox.identity_review (
 old_event uuid primary key references oq_inbox.drafts(event_id),
 old_course uuid not null, old_revision integer not null check(old_revision>0),
 source_course uuid not null unique check(source_course<>old_course),
 source_revision integer not null check(source_revision>0),
 fingerprint text not null check(fingerprint ~ '^[a-f0-9]{64}$'),
 tenant uuid, decision uuid unique, reviewer uuid, approved_at timestamptz, withdrawn_at timestamptz,
 check(num_nonnulls(tenant,decision,reviewer,approved_at) in (0,4))
);
alter table oq_inbox.identity_review enable row level security;
revoke all on oq_inbox.identity_review from public,anon,authenticated,service_role;


do $review$
begin
 perform pg_catalog.pg_advisory_xact_lock(7218901,pg_catalog.hashtext('unipathway'));
 if not exists(select 1 from oq_inbox.drafts where event_id='1ae64564-c283-54be-a580-bb6e0b058bae' and institution='unipathway'
    and course='ecfcdeee-3897-5a3a-9d77-daed707cce59' and revision=1 and state='pending_local_review'
    and encode(sha256(convert_to(payload::text,'UTF8')),'hex')='f069778077719a351695f0afc7be93405b9a81ab996bb01820a92edfc5531dc6')
 or exists(select 1 from oq_inbox.drafts where course='27ef2e95-b4c8-4bf5-ba3e-72c9d44981c1' or (event_id<>'1ae64564-c283-54be-a580-bb6e0b058bae' and
    (course='ecfcdeee-3897-5a3a-9d77-daed707cce59' or encode(sha256(convert_to(payload::text,'UTF8')),'hex')='f069778077719a351695f0afc7be93405b9a81ab996bb01820a92edfc5531dc6')))
 then raise exception 'Stale or ambiguous mapping'; end if;
 insert into oq_inbox.identity_review(old_event,old_course,old_revision,source_course,source_revision,fingerprint)
 values('1ae64564-c283-54be-a580-bb6e0b058bae','ecfcdeee-3897-5a3a-9d77-daed707cce59',1,'27ef2e95-b4c8-4bf5-ba3e-72c9d44981c1',1,'f069778077719a351695f0afc7be93405b9a81ab996bb01820a92edfc5531dc6')
 on conflict(old_event) do nothing;
 if not exists(select 1 from oq_inbox.identity_review where old_event='1ae64564-c283-54be-a580-bb6e0b058bae' and old_course='ecfcdeee-3897-5a3a-9d77-daed707cce59'
    and old_revision=1 and source_course='27ef2e95-b4c8-4bf5-ba3e-72c9d44981c1' and source_revision=1
    and fingerprint='f069778077719a351695f0afc7be93405b9a81ab996bb01820a92edfc5531dc6' and withdrawn_at is null and decision is null)
 then raise exception 'Prior mapping differs or already decided'; end if;
end $review$;