-- REVIEW CANDIDATE. Private franchise document quarantine and independent
-- planning review. Install only via the approved managed migration process.
-- NO gate rows are seeded. A trusted scanner and approved retention process
-- must exist before any tenant gate is enabled. No e-signatures or activation.
begin;
do $guard$
begin
 if to_regprocedure('unipathway_identity.session_approved()') is null
 or to_regprocedure('unipathway_franchise_private.is_hq()') is null
 or to_regprocedure('unipathway_franchise_private.is_centre_director(uuid)') is null
 or to_regprocedure('storage.allow_any_operation(text[])') is null
 or not has_function_privilege('authenticated','storage.allow_any_operation(text[])','EXECUTE')
 or not exists(select 1 from pg_policies where schemaname='public' and tablename='uni_franchise_plans' and policyname='unipathway_approved_mfa_session' and permissive='RESTRICTIVE')
 or not exists(select 1 from pg_class where oid=to_regclass('storage.objects') and relrowsecurity)
 or not exists(select 1 from information_schema.columns where table_schema='storage' and table_name='objects' and column_name='version')
 or exists(select 1 from storage.buckets where id='uni-franchise-evidence')
 then raise exception 'Reviewed franchise, institutional session and private storage prerequisites required'; end if;
end $guard$;

create table unipathway_franchise_private.document_gates(
 tenant_id uuid primary key references public.tenants(id) on delete restrict,
 enabled boolean not null default false,
 retention_ref text not null check(retention_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 security_ref text not null check(security_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 valid_until timestamptz not null
);
alter table unipathway_franchise_private.document_gates enable row level security;
revoke all on unipathway_franchise_private.document_gates from public,anon,authenticated,service_role;
-- The owner-controlled managed process, not the application, enables a gate.

create table public.uni_franchise_documents(
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null,plan_id uuid not null,request_key uuid not null,
 kind text not null check(kind in ('operator_identity','company_registration','funding_evidence','landlord_consent','head_lease','sublease','franchise_agreement','academic_approval')),
 evidence_ref text not null check(evidence_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 declared_bytes integer not null check(declared_bytes between 5 and 10485760),
 declared_sha256 text not null check(declared_sha256 ~ '^[0-9a-f]{64}
 object_path text generated always as (tenant_id::text||'/'||plan_id::text||'/'||id::text||'.pdf') stored,
 created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id) references public.uni_franchise_plans(tenant_id,id) on delete restrict,
 unique(tenant_id,request_key),unique(tenant_id,plan_id,id),unique(object_path)
);
create table public.uni_franchise_document_submissions(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,plan_id uuid not null,document_id uuid not null unique,
 created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id,document_id) references public.uni_franchise_documents(tenant_id,plan_id,id) on delete restrict,
 unique(tenant_id,plan_id,document_id,id)
);
create table public.uni_franchise_document_scans(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,plan_id uuid not null,document_id uuid not null unique,submission_id uuid not null,
 object_version text not null check(length(object_version) between 1 and 200),
 content_sha256 text not null check(content_sha256 ~ '^[0-9a-f]{64}
 result text not null check(result in ('clean','quarantined')),
 scan_ref text not null check(scan_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 scanned_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id,document_id,submission_id) references public.uni_franchise_document_submissions(tenant_id,plan_id,document_id,id) on delete restrict
);
create table public.uni_franchise_document_reviews(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,plan_id uuid not null,document_id uuid not null unique,
 decision text not null check(decision in ('accepted_for_planning','changes_requested')),
 review_ref text not null check(review_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 reviewed_by uuid not null default auth.uid(),reviewed_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id,document_id) references public.uni_franchise_documents(tenant_id,plan_id,id) on delete restrict
);
create table public.uni_franchise_document_withdrawals(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,plan_id uuid not null,document_id uuid not null unique,
 evidence_ref text not null check(evidence_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id,document_id) references public.uni_franchise_documents(tenant_id,plan_id,id) on delete restrict
);
alter table public.uni_franchise_documents enable row level security;
revoke all on public.uni_franchise_documents from public,anon,authenticated,service_role;
grant select on public.uni_franchise_documents to authenticated;
create policy unipathway_approved_mfa_session on public.uni_franchise_documents as restrictive for all to authenticated
 using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
alter table public.uni_franchise_document_submissions enable row level security;
revoke all on public.uni_franchise_document_submissions from public,anon,authenticated,service_role;
grant select on public.uni_franchise_document_submissions to authenticated;
create policy unipathway_approved_mfa_session on public.uni_franchise_document_submissions as restrictive for all to authenticated
 using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
alter table public.uni_franchise_document_scans enable row level security;
revoke all on public.uni_franchise_document_scans from public,anon,authenticated,service_role;
grant select on public.uni_franchise_document_scans to authenticated;
create policy unipathway_approved_mfa_session on public.uni_franchise_document_scans as restrictive for all to authenticated
 using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
alter table public.uni_franchise_document_reviews enable row level security;
revoke all on public.uni_franchise_document_reviews from public,anon,authenticated,service_role;
grant select on public.uni_franchise_document_reviews to authenticated;
create policy unipathway_approved_mfa_session on public.uni_franchise_document_reviews as restrictive for all to authenticated
 using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
alter table public.uni_franchise_document_withdrawals enable row level security;
revoke all on public.uni_franchise_document_withdrawals from public,anon,authenticated,service_role;
grant select on public.uni_franchise_document_withdrawals to authenticated;
create policy unipathway_approved_mfa_session on public.uni_franchise_document_withdrawals as restrictive for all to authenticated
 using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
grant insert(tenant_id,plan_id,request_key,kind,evidence_ref,declared_bytes,declared_sha256) on public.uni_franchise_documents to authenticated;
grant insert(tenant_id,plan_id,document_id) on public.uni_franchise_document_submissions to authenticated;
grant insert(tenant_id,plan_id,document_id,decision,review_ref) on public.uni_franchise_document_reviews to authenticated;
grant insert(tenant_id,plan_id,document_id,evidence_ref) on public.uni_franchise_document_withdrawals to authenticated;
-- Only the separately trusted scanner service may attest a submitted object
-- version. Browser actors cannot write scans or override an attestation.
grant select on public.uni_franchise_documents,public.uni_franchise_document_submissions,public.uni_franchise_document_scans,public.uni_franchise_document_withdrawals to service_role;
grant insert(tenant_id,plan_id,document_id,submission_id,object_version,content_sha256,result,scan_ref) on public.uni_franchise_document_scans to service_role;

-- Private definer predicates exist solely to check current-caller scope and
-- object metadata without recursive table/storage RLS. No file or identity
-- data is returned; no caller-supplied user ID is accepted.
create function unipathway_franchise_private.document_gate(p_tenant uuid)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select auth.uid() is not null and unipathway_identity.session_approved() is true
 and (unipathway_franchise_private.is_hq() or unipathway_franchise_private.is_centre_director(p_tenant))
 and exists(select 1 from unipathway_franchise_private.document_gates g where g.tenant_id=p_tenant and g.enabled and g.valid_until>now())
$fn$;
create function unipathway_franchise_private.document_current_plan(p_tenant uuid,p_plan uuid)
returns boolean language sql stable security invoker set search_path=''
as $fn$
 select exists(select 1 from public.uni_franchise_plans p where p.tenant_id=p_tenant and p.id=p_plan
 and not exists(select 1 from public.uni_franchise_plans n where n.tenant_id=p.tenant_id and n.revision>p.revision))
$fn$;
create function unipathway_franchise_private.document_scope(p_tenant uuid,p_plan uuid,p_doc uuid)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select unipathway_franchise_private.document_gate(p_tenant)
 and exists(select 1 from public.uni_franchise_documents d where d.tenant_id=p_tenant and d.plan_id=p_plan and d.id=p_doc
 and (unipathway_franchise_private.is_hq() or (d.created_by=auth.uid() and unipathway_franchise_private.is_centre_director(p_tenant))))
$fn$;
create function unipathway_franchise_private.document_uploadable(p_path text)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select auth.uid() is not null and exists(select 1 from public.uni_franchise_documents d where d.object_path=p_path
 and d.created_by=auth.uid() and unipathway_franchise_private.is_centre_director(d.tenant_id)
 and unipathway_franchise_private.document_gate(d.tenant_id)
 and unipathway_franchise_private.document_current_plan(d.tenant_id,d.plan_id)
 and d.created_at>now()-interval '24 hours'
 and not exists(select 1 from public.uni_franchise_document_submissions s where s.document_id=d.id)
 and not exists(select 1 from public.uni_franchise_document_withdrawals w where w.document_id=d.id))
$fn$;
create function unipathway_franchise_private.document_stored(p_tenant uuid,p_plan uuid,p_doc uuid)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select auth.uid() is not null and exists(select 1 from public.uni_franchise_documents d
 join storage.objects o on o.bucket_id='uni-franchise-evidence' and o.name=d.object_path
 where d.tenant_id=p_tenant and d.plan_id=p_plan and d.id=p_doc
 and unipathway_franchise_private.document_uploadable(d.object_path)
 and o.version is not null and length(o.version::text) between 1 and 200
 and o.metadata->>'mimetype'='application/pdf'
 and case when o.metadata->>'size' ~ '^[0-9]{1,8}$' then (o.metadata->>'size')::integer=d.declared_bytes else false end)
$fn$;
create function unipathway_franchise_private.document_clean(p_tenant uuid,p_plan uuid,p_doc uuid)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select unipathway_franchise_private.document_scope(p_tenant,p_plan,p_doc)
 and exists(select 1 from public.uni_franchise_documents d
 join public.uni_franchise_document_submissions s on s.tenant_id=d.tenant_id and s.plan_id=d.plan_id and s.document_id=d.id
 join public.uni_franchise_document_scans c on c.tenant_id=d.tenant_id and c.plan_id=d.plan_id and c.document_id=d.id and c.submission_id=s.id
 join storage.objects o on o.bucket_id='uni-franchise-evidence' and o.name=d.object_path and o.version::text=c.object_version
 where d.tenant_id=p_tenant and d.plan_id=p_plan and d.id=p_doc and c.result='clean' and c.content_sha256=d.declared_sha256 and c.scanned_at>=s.created_at
 and o.metadata->>'mimetype'='application/pdf'
 and case when o.metadata->>'size' ~ '^[0-9]{1,8}$' then (o.metadata->>'size')::integer=d.declared_bytes else false end
 and not exists(select 1 from public.uni_franchise_document_withdrawals w where w.document_id=d.id))
$fn$;
create function unipathway_franchise_private.document_downloadable(p_path text)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select auth.uid() is not null and exists(select 1 from public.uni_franchise_documents d where d.object_path=p_path
 and unipathway_franchise_private.document_clean(d.tenant_id,d.plan_id,d.id))
$fn$;
revoke all on function unipathway_franchise_private.document_gate(uuid),
 unipathway_franchise_private.document_current_plan(uuid,uuid),
 unipathway_franchise_private.document_scope(uuid,uuid,uuid),
 unipathway_franchise_private.document_uploadable(text),
 unipathway_franchise_private.document_stored(uuid,uuid,uuid),
 unipathway_franchise_private.document_clean(uuid,uuid,uuid),
 unipathway_franchise_private.document_downloadable(text) from public,anon,authenticated;
grant execute on function unipathway_franchise_private.document_gate(uuid),
 unipathway_franchise_private.document_current_plan(uuid,uuid),
 unipathway_franchise_private.document_scope(uuid,uuid,uuid),
 unipathway_franchise_private.document_uploadable(text),
 unipathway_franchise_private.document_stored(uuid,uuid,uuid),
 unipathway_franchise_private.document_clean(uuid,uuid,uuid),
 unipathway_franchise_private.document_downloadable(text) to authenticated;

create function public.get_uni_franchise_document_gate(p_tenant uuid)
returns boolean language sql stable security invoker set search_path=''
as $fn$ select unipathway_franchise_private.document_gate(p_tenant) $fn$;
revoke all on function public.get_uni_franchise_document_gate(uuid) from public,anon,authenticated;
grant execute on function public.get_uni_franchise_document_gate(uuid) to authenticated;

-- Direct row predicate is required for INSERT ... RETURNING: do not
-- re-query the just-inserted row through a STABLE definer snapshot.
create policy franchise_document_scope_read on public.uni_franchise_documents for select to authenticated using(
 unipathway_franchise_private.document_gate(tenant_id)
 and (unipathway_franchise_private.is_hq() or (created_by=auth.uid() and unipathway_franchise_private.is_centre_director(tenant_id))));
create policy franchise_document_scope_read on public.uni_franchise_document_submissions for select to authenticated using(unipathway_franchise_private.document_scope(tenant_id,plan_id,document_id));
create policy franchise_document_scope_read on public.uni_franchise_document_scans for select to authenticated using(unipathway_franchise_private.document_scope(tenant_id,plan_id,document_id));
create policy franchise_document_scope_read on public.uni_franchise_document_reviews for select to authenticated using(unipathway_franchise_private.document_scope(tenant_id,plan_id,document_id));
create policy franchise_document_scope_read on public.uni_franchise_document_withdrawals for select to authenticated using(unipathway_franchise_private.document_scope(tenant_id,plan_id,document_id));
create policy franchise_document_reserve on public.uni_franchise_documents for insert to authenticated with check(
 created_by=(select auth.uid()) and unipathway_franchise_private.is_centre_director(tenant_id)
 and unipathway_franchise_private.document_gate(tenant_id)
 and unipathway_franchise_private.document_current_plan(tenant_id,plan_id));
-- Bound intake per actor and centre. The invoker trigger sees only the
-- caller's own reservations; the transaction lock serialises concurrent
-- reservations for that actor. No extra table or routine grants.
create function unipathway_franchise_private.document_reservation_limit()
returns trigger language plpgsql security invoker set search_path=''
as $fn$
begin
 if auth.uid() is null or new.created_by is distinct from auth.uid()
 or not unipathway_franchise_private.is_centre_director(new.tenant_id)
 or not unipathway_franchise_private.document_gate(new.tenant_id) then
  raise exception 'Verified evidence intake required' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('uni-franchise-evidence:'||new.tenant_id::text||':'||auth.uid()::text,0));
 if (select count(*) from public.uni_franchise_documents d where d.tenant_id=new.tenant_id and d.created_by=auth.uid() and d.created_at>now()-interval '24 hours')>=10 then
  raise exception 'Daily evidence reservation limit reached'; end if;
 return new;
end
$fn$;
revoke all on function unipathway_franchise_private.document_reservation_limit() from public,anon,authenticated;
create trigger franchise_document_reservation_limit before insert on public.uni_franchise_documents
 for each row execute function unipathway_franchise_private.document_reservation_limit();
create policy franchise_document_submit on public.uni_franchise_document_submissions for insert to authenticated with check(
 created_by=(select auth.uid()) and unipathway_franchise_private.document_stored(tenant_id,plan_id,document_id));
create policy franchise_document_review on public.uni_franchise_document_reviews for insert to authenticated with check(
 reviewed_by=(select auth.uid()) and unipathway_franchise_private.is_hq()
 and unipathway_franchise_private.document_clean(tenant_id,plan_id,document_id)
 and exists(select 1 from public.uni_franchise_documents d where d.tenant_id=uni_franchise_document_reviews.tenant_id and d.plan_id=uni_franchise_document_reviews.plan_id and d.id=uni_franchise_document_reviews.document_id and d.created_by<>(select auth.uid())));
create policy franchise_document_withdraw on public.uni_franchise_document_withdrawals for insert to authenticated with check(
 created_by=(select auth.uid()) and unipathway_franchise_private.document_scope(tenant_id,plan_id,document_id));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('uni-franchise-evidence','uni-franchise-evidence',false,10485760,array['application/pdf']);
-- A permissive policy on another bucket cannot override these restrictive
-- boundaries. No client overwrite/delete, public access or signed URL issue.
create policy franchise_vault_upload on storage.objects for insert to authenticated
 with check(bucket_id='uni-franchise-evidence' and unipathway_franchise_private.document_uploadable(name));
create policy franchise_vault_upload_boundary on storage.objects as restrictive for insert to authenticated
 with check(bucket_id<>'uni-franchise-evidence' or unipathway_franchise_private.document_uploadable(name));
create policy franchise_vault_download on storage.objects for select to authenticated
 using(bucket_id='uni-franchise-evidence' and storage.allow_any_operation(array['object.get_authenticated_info','object.get_authenticated']) and unipathway_franchise_private.document_downloadable(name));
create policy franchise_vault_download_boundary on storage.objects as restrictive for select to authenticated
 using(bucket_id<>'uni-franchise-evidence' or (storage.allow_any_operation(array['object.get_authenticated_info','object.get_authenticated']) and unipathway_franchise_private.document_downloadable(name)));
create policy franchise_vault_no_overwrite on storage.objects as restrictive for update to authenticated
 using(bucket_id<>'uni-franchise-evidence') with check(bucket_id<>'uni-franchise-evidence');
create policy franchise_vault_no_delete on storage.objects as restrictive for delete to authenticated using(bucket_id<>'uni-franchise-evidence');
create policy franchise_vault_no_anon on storage.objects as restrictive for all to anon
 using(bucket_id<>'uni-franchise-evidence') with check(bucket_id<>'uni-franchise-evidence');
-- Withdrawal stops new authorised reads; retention/deletion and already
-- downloaded copies need a separately approved operator procedure.
commit;
),
 object_path text generated always as (tenant_id::text||'/'||plan_id::text||'/'||id::text||'.pdf') stored,
 created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id) references public.uni_franchise_plans(tenant_id,id) on delete restrict,
 unique(tenant_id,request_key),unique(tenant_id,plan_id,id),unique(object_path)
);
create table public.uni_franchise_document_submissions(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,plan_id uuid not null,document_id uuid not null unique,
 created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id,document_id) references public.uni_franchise_documents(tenant_id,plan_id,id) on delete restrict,
 unique(tenant_id,plan_id,document_id,id)
);
create table public.uni_franchise_document_scans(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,plan_id uuid not null,document_id uuid not null unique,submission_id uuid not null,
 object_version text not null check(length(object_version) between 1 and 200),
 result text not null check(result in ('clean','quarantined')),
 scan_ref text not null check(scan_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 scanned_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id,document_id,submission_id) references public.uni_franchise_document_submissions(tenant_id,plan_id,document_id,id) on delete restrict
);
create table public.uni_franchise_document_reviews(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,plan_id uuid not null,document_id uuid not null unique,
 decision text not null check(decision in ('accepted_for_planning','changes_requested')),
 review_ref text not null check(review_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 reviewed_by uuid not null default auth.uid(),reviewed_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id,document_id) references public.uni_franchise_documents(tenant_id,plan_id,id) on delete restrict
);
create table public.uni_franchise_document_withdrawals(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,plan_id uuid not null,document_id uuid not null unique,
 evidence_ref text not null check(evidence_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id,document_id) references public.uni_franchise_documents(tenant_id,plan_id,id) on delete restrict
);
alter table public.uni_franchise_documents enable row level security;
revoke all on public.uni_franchise_documents from public,anon,authenticated,service_role;
grant select on public.uni_franchise_documents to authenticated;
create policy unipathway_approved_mfa_session on public.uni_franchise_documents as restrictive for all to authenticated
 using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
alter table public.uni_franchise_document_submissions enable row level security;
revoke all on public.uni_franchise_document_submissions from public,anon,authenticated,service_role;
grant select on public.uni_franchise_document_submissions to authenticated;
create policy unipathway_approved_mfa_session on public.uni_franchise_document_submissions as restrictive for all to authenticated
 using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
alter table public.uni_franchise_document_scans enable row level security;
revoke all on public.uni_franchise_document_scans from public,anon,authenticated,service_role;
grant select on public.uni_franchise_document_scans to authenticated;
create policy unipathway_approved_mfa_session on public.uni_franchise_document_scans as restrictive for all to authenticated
 using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
alter table public.uni_franchise_document_reviews enable row level security;
revoke all on public.uni_franchise_document_reviews from public,anon,authenticated,service_role;
grant select on public.uni_franchise_document_reviews to authenticated;
create policy unipathway_approved_mfa_session on public.uni_franchise_document_reviews as restrictive for all to authenticated
 using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
alter table public.uni_franchise_document_withdrawals enable row level security;
revoke all on public.uni_franchise_document_withdrawals from public,anon,authenticated,service_role;
grant select on public.uni_franchise_document_withdrawals to authenticated;
create policy unipathway_approved_mfa_session on public.uni_franchise_document_withdrawals as restrictive for all to authenticated
 using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
grant insert(tenant_id,plan_id,request_key,kind,evidence_ref,declared_bytes) on public.uni_franchise_documents to authenticated;
grant insert(tenant_id,plan_id,document_id) on public.uni_franchise_document_submissions to authenticated;
grant insert(tenant_id,plan_id,document_id,decision,review_ref) on public.uni_franchise_document_reviews to authenticated;
grant insert(tenant_id,plan_id,document_id,evidence_ref) on public.uni_franchise_document_withdrawals to authenticated;
-- Only the separately trusted scanner service may attest a submitted object
-- version. Browser actors cannot write scans or override an attestation.
grant select on public.uni_franchise_documents,public.uni_franchise_document_submissions,public.uni_franchise_document_scans,public.uni_franchise_document_withdrawals to service_role;
grant insert(tenant_id,plan_id,document_id,submission_id,object_version,result,scan_ref) on public.uni_franchise_document_scans to service_role;

-- Private definer predicates exist solely to check current-caller scope and
-- object metadata without recursive table/storage RLS. No file or identity
-- data is returned; no caller-supplied user ID is accepted.
create function unipathway_franchise_private.document_gate(p_tenant uuid)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select auth.uid() is not null and unipathway_identity.session_approved() is true
 and (unipathway_franchise_private.is_hq() or unipathway_franchise_private.is_centre_director(p_tenant))
 and exists(select 1 from unipathway_franchise_private.document_gates g where g.tenant_id=p_tenant and g.enabled and g.valid_until>now())
$fn$;
create function unipathway_franchise_private.document_current_plan(p_tenant uuid,p_plan uuid)
returns boolean language sql stable security invoker set search_path=''
as $fn$
 select exists(select 1 from public.uni_franchise_plans p where p.tenant_id=p_tenant and p.id=p_plan
 and not exists(select 1 from public.uni_franchise_plans n where n.tenant_id=p.tenant_id and n.revision>p.revision))
$fn$;
create function unipathway_franchise_private.document_scope(p_tenant uuid,p_plan uuid,p_doc uuid)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select unipathway_franchise_private.document_gate(p_tenant)
 and exists(select 1 from public.uni_franchise_documents d where d.tenant_id=p_tenant and d.plan_id=p_plan and d.id=p_doc
 and (unipathway_franchise_private.is_hq() or (d.created_by=auth.uid() and unipathway_franchise_private.is_centre_director(p_tenant))))
$fn$;
create function unipathway_franchise_private.document_uploadable(p_path text)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select auth.uid() is not null and exists(select 1 from public.uni_franchise_documents d where d.object_path=p_path
 and d.created_by=auth.uid() and unipathway_franchise_private.is_centre_director(d.tenant_id)
 and unipathway_franchise_private.document_gate(d.tenant_id)
 and unipathway_franchise_private.document_current_plan(d.tenant_id,d.plan_id)
 and d.created_at>now()-interval '24 hours'
 and not exists(select 1 from public.uni_franchise_document_submissions s where s.document_id=d.id)
 and not exists(select 1 from public.uni_franchise_document_withdrawals w where w.document_id=d.id))
$fn$;
create function unipathway_franchise_private.document_stored(p_tenant uuid,p_plan uuid,p_doc uuid)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select auth.uid() is not null and exists(select 1 from public.uni_franchise_documents d
 join storage.objects o on o.bucket_id='uni-franchise-evidence' and o.name=d.object_path
 where d.tenant_id=p_tenant and d.plan_id=p_plan and d.id=p_doc
 and unipathway_franchise_private.document_uploadable(d.object_path)
 and o.version is not null and length(o.version::text) between 1 and 200
 and o.metadata->>'mimetype'='application/pdf'
 and case when o.metadata->>'size' ~ '^[0-9]{1,8}$' then (o.metadata->>'size')::integer=d.declared_bytes else false end)
$fn$;
create function unipathway_franchise_private.document_clean(p_tenant uuid,p_plan uuid,p_doc uuid)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select unipathway_franchise_private.document_scope(p_tenant,p_plan,p_doc)
 and exists(select 1 from public.uni_franchise_documents d
 join public.uni_franchise_document_submissions s on s.tenant_id=d.tenant_id and s.plan_id=d.plan_id and s.document_id=d.id
 join public.uni_franchise_document_scans c on c.tenant_id=d.tenant_id and c.plan_id=d.plan_id and c.document_id=d.id and c.submission_id=s.id
 join storage.objects o on o.bucket_id='uni-franchise-evidence' and o.name=d.object_path and o.version::text=c.object_version
 where d.tenant_id=p_tenant and d.plan_id=p_plan and d.id=p_doc and c.result='clean' and c.scanned_at>=s.created_at
 and o.metadata->>'mimetype'='application/pdf'
 and case when o.metadata->>'size' ~ '^[0-9]{1,8}$' then (o.metadata->>'size')::integer=d.declared_bytes else false end
 and not exists(select 1 from public.uni_franchise_document_withdrawals w where w.document_id=d.id))
$fn$;
create function unipathway_franchise_private.document_downloadable(p_path text)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select auth.uid() is not null and exists(select 1 from public.uni_franchise_documents d where d.object_path=p_path
 and unipathway_franchise_private.document_clean(d.tenant_id,d.plan_id,d.id))
$fn$;
revoke all on function unipathway_franchise_private.document_gate(uuid),
 unipathway_franchise_private.document_current_plan(uuid,uuid),
 unipathway_franchise_private.document_scope(uuid,uuid,uuid),
 unipathway_franchise_private.document_uploadable(text),
 unipathway_franchise_private.document_stored(uuid,uuid,uuid),
 unipathway_franchise_private.document_clean(uuid,uuid,uuid),
 unipathway_franchise_private.document_downloadable(text) from public,anon,authenticated;
grant execute on function unipathway_franchise_private.document_gate(uuid),
 unipathway_franchise_private.document_current_plan(uuid,uuid),
 unipathway_franchise_private.document_scope(uuid,uuid,uuid),
 unipathway_franchise_private.document_uploadable(text),
 unipathway_franchise_private.document_stored(uuid,uuid,uuid),
 unipathway_franchise_private.document_clean(uuid,uuid,uuid),
 unipathway_franchise_private.document_downloadable(text) to authenticated;

create function public.get_uni_franchise_document_gate(p_tenant uuid)
returns boolean language sql stable security invoker set search_path=''
as $fn$ select unipathway_franchise_private.document_gate(p_tenant) $fn$;
revoke all on function public.get_uni_franchise_document_gate(uuid) from public,anon,authenticated;
grant execute on function public.get_uni_franchise_document_gate(uuid) to authenticated;

-- Direct row predicate is required for INSERT ... RETURNING: do not
-- re-query the just-inserted row through a STABLE definer snapshot.
create policy franchise_document_scope_read on public.uni_franchise_documents for select to authenticated using(
 unipathway_franchise_private.document_gate(tenant_id)
 and (unipathway_franchise_private.is_hq() or (created_by=auth.uid() and unipathway_franchise_private.is_centre_director(tenant_id))));
create policy franchise_document_scope_read on public.uni_franchise_document_submissions for select to authenticated using(unipathway_franchise_private.document_scope(tenant_id,plan_id,document_id));
create policy franchise_document_scope_read on public.uni_franchise_document_scans for select to authenticated using(unipathway_franchise_private.document_scope(tenant_id,plan_id,document_id));
create policy franchise_document_scope_read on public.uni_franchise_document_reviews for select to authenticated using(unipathway_franchise_private.document_scope(tenant_id,plan_id,document_id));
create policy franchise_document_scope_read on public.uni_franchise_document_withdrawals for select to authenticated using(unipathway_franchise_private.document_scope(tenant_id,plan_id,document_id));
create policy franchise_document_reserve on public.uni_franchise_documents for insert to authenticated with check(
 created_by=(select auth.uid()) and unipathway_franchise_private.is_centre_director(tenant_id)
 and unipathway_franchise_private.document_gate(tenant_id)
 and unipathway_franchise_private.document_current_plan(tenant_id,plan_id));
-- Bound intake per actor and centre. The invoker trigger sees only the
-- caller's own reservations; the transaction lock serialises concurrent
-- reservations for that actor. No extra table or routine grants.
create function unipathway_franchise_private.document_reservation_limit()
returns trigger language plpgsql security invoker set search_path=''
as $fn$
begin
 if auth.uid() is null or new.created_by is distinct from auth.uid()
 or not unipathway_franchise_private.is_centre_director(new.tenant_id)
 or not unipathway_franchise_private.document_gate(new.tenant_id) then
  raise exception 'Verified evidence intake required' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('uni-franchise-evidence:'||new.tenant_id::text||':'||auth.uid()::text,0));
 if (select count(*) from public.uni_franchise_documents d where d.tenant_id=new.tenant_id and d.created_by=auth.uid() and d.created_at>now()-interval '24 hours')>=10 then
  raise exception 'Daily evidence reservation limit reached'; end if;
 return new;
end
$fn$;
revoke all on function unipathway_franchise_private.document_reservation_limit() from public,anon,authenticated;
create trigger franchise_document_reservation_limit before insert on public.uni_franchise_documents
 for each row execute function unipathway_franchise_private.document_reservation_limit();
create policy franchise_document_submit on public.uni_franchise_document_submissions for insert to authenticated with check(
 created_by=(select auth.uid()) and unipathway_franchise_private.document_stored(tenant_id,plan_id,document_id));
create policy franchise_document_review on public.uni_franchise_document_reviews for insert to authenticated with check(
 reviewed_by=(select auth.uid()) and unipathway_franchise_private.is_hq()
 and unipathway_franchise_private.document_clean(tenant_id,plan_id,document_id)
 and exists(select 1 from public.uni_franchise_documents d where d.tenant_id=uni_franchise_document_reviews.tenant_id and d.plan_id=uni_franchise_document_reviews.plan_id and d.id=uni_franchise_document_reviews.document_id and d.created_by<>(select auth.uid())));
create policy franchise_document_withdraw on public.uni_franchise_document_withdrawals for insert to authenticated with check(
 created_by=(select auth.uid()) and unipathway_franchise_private.document_scope(tenant_id,plan_id,document_id));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('uni-franchise-evidence','uni-franchise-evidence',false,10485760,array['application/pdf']);
-- A permissive policy on another bucket cannot override these restrictive
-- boundaries. No client overwrite/delete, public access or signed URL issue.
create policy franchise_vault_upload on storage.objects for insert to authenticated
 with check(bucket_id='uni-franchise-evidence' and unipathway_franchise_private.document_uploadable(name));
create policy franchise_vault_upload_boundary on storage.objects as restrictive for insert to authenticated
 with check(bucket_id<>'uni-franchise-evidence' or unipathway_franchise_private.document_uploadable(name));
create policy franchise_vault_download on storage.objects for select to authenticated
 using(bucket_id='uni-franchise-evidence' and storage.allow_any_operation(array['object.get_authenticated_info','object.get_authenticated']) and unipathway_franchise_private.document_downloadable(name));
create policy franchise_vault_download_boundary on storage.objects as restrictive for select to authenticated
 using(bucket_id<>'uni-franchise-evidence' or (storage.allow_any_operation(array['object.get_authenticated_info','object.get_authenticated']) and unipathway_franchise_private.document_downloadable(name)));
create policy franchise_vault_no_overwrite on storage.objects as restrictive for update to authenticated
 using(bucket_id<>'uni-franchise-evidence') with check(bucket_id<>'uni-franchise-evidence');
create policy franchise_vault_no_delete on storage.objects as restrictive for delete to authenticated using(bucket_id<>'uni-franchise-evidence');
create policy franchise_vault_no_anon on storage.objects as restrictive for all to anon
 using(bucket_id<>'uni-franchise-evidence') with check(bucket_id<>'uni-franchise-evidence');
-- Withdrawal stops new authorised reads; retention/deletion and already
-- downloaded copies need a separately approved operator procedure.
commit;
),
 result text not null check(result in ('clean','quarantined')),
 scan_ref text not null check(scan_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 scanned_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id,document_id,submission_id) references public.uni_franchise_document_submissions(tenant_id,plan_id,document_id,id) on delete restrict
);
create table public.uni_franchise_document_reviews(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,plan_id uuid not null,document_id uuid not null unique,
 decision text not null check(decision in ('accepted_for_planning','changes_requested')),
 review_ref text not null check(review_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 reviewed_by uuid not null default auth.uid(),reviewed_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id,document_id) references public.uni_franchise_documents(tenant_id,plan_id,id) on delete restrict
);
create table public.uni_franchise_document_withdrawals(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,plan_id uuid not null,document_id uuid not null unique,
 evidence_ref text not null check(evidence_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id,document_id) references public.uni_franchise_documents(tenant_id,plan_id,id) on delete restrict
);
alter table public.uni_franchise_documents enable row level security;
revoke all on public.uni_franchise_documents from public,anon,authenticated,service_role;
grant select on public.uni_franchise_documents to authenticated;
create policy unipathway_approved_mfa_session on public.uni_franchise_documents as restrictive for all to authenticated
 using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
alter table public.uni_franchise_document_submissions enable row level security;
revoke all on public.uni_franchise_document_submissions from public,anon,authenticated,service_role;
grant select on public.uni_franchise_document_submissions to authenticated;
create policy unipathway_approved_mfa_session on public.uni_franchise_document_submissions as restrictive for all to authenticated
 using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
alter table public.uni_franchise_document_scans enable row level security;
revoke all on public.uni_franchise_document_scans from public,anon,authenticated,service_role;
grant select on public.uni_franchise_document_scans to authenticated;
create policy unipathway_approved_mfa_session on public.uni_franchise_document_scans as restrictive for all to authenticated
 using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
alter table public.uni_franchise_document_reviews enable row level security;
revoke all on public.uni_franchise_document_reviews from public,anon,authenticated,service_role;
grant select on public.uni_franchise_document_reviews to authenticated;
create policy unipathway_approved_mfa_session on public.uni_franchise_document_reviews as restrictive for all to authenticated
 using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
alter table public.uni_franchise_document_withdrawals enable row level security;
revoke all on public.uni_franchise_document_withdrawals from public,anon,authenticated,service_role;
grant select on public.uni_franchise_document_withdrawals to authenticated;
create policy unipathway_approved_mfa_session on public.uni_franchise_document_withdrawals as restrictive for all to authenticated
 using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
grant insert(tenant_id,plan_id,request_key,kind,evidence_ref,declared_bytes) on public.uni_franchise_documents to authenticated;
grant insert(tenant_id,plan_id,document_id) on public.uni_franchise_document_submissions to authenticated;
grant insert(tenant_id,plan_id,document_id,decision,review_ref) on public.uni_franchise_document_reviews to authenticated;
grant insert(tenant_id,plan_id,document_id,evidence_ref) on public.uni_franchise_document_withdrawals to authenticated;
-- Only the separately trusted scanner service may attest a submitted object
-- version. Browser actors cannot write scans or override an attestation.
grant select on public.uni_franchise_documents,public.uni_franchise_document_submissions,public.uni_franchise_document_scans,public.uni_franchise_document_withdrawals to service_role;
grant insert(tenant_id,plan_id,document_id,submission_id,object_version,result,scan_ref) on public.uni_franchise_document_scans to service_role;

-- Private definer predicates exist solely to check current-caller scope and
-- object metadata without recursive table/storage RLS. No file or identity
-- data is returned; no caller-supplied user ID is accepted.
create function unipathway_franchise_private.document_gate(p_tenant uuid)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select auth.uid() is not null and unipathway_identity.session_approved() is true
 and (unipathway_franchise_private.is_hq() or unipathway_franchise_private.is_centre_director(p_tenant))
 and exists(select 1 from unipathway_franchise_private.document_gates g where g.tenant_id=p_tenant and g.enabled and g.valid_until>now())
$fn$;
create function unipathway_franchise_private.document_current_plan(p_tenant uuid,p_plan uuid)
returns boolean language sql stable security invoker set search_path=''
as $fn$
 select exists(select 1 from public.uni_franchise_plans p where p.tenant_id=p_tenant and p.id=p_plan
 and not exists(select 1 from public.uni_franchise_plans n where n.tenant_id=p.tenant_id and n.revision>p.revision))
$fn$;
create function unipathway_franchise_private.document_scope(p_tenant uuid,p_plan uuid,p_doc uuid)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select unipathway_franchise_private.document_gate(p_tenant)
 and exists(select 1 from public.uni_franchise_documents d where d.tenant_id=p_tenant and d.plan_id=p_plan and d.id=p_doc
 and (unipathway_franchise_private.is_hq() or (d.created_by=auth.uid() and unipathway_franchise_private.is_centre_director(p_tenant))))
$fn$;
create function unipathway_franchise_private.document_uploadable(p_path text)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select auth.uid() is not null and exists(select 1 from public.uni_franchise_documents d where d.object_path=p_path
 and d.created_by=auth.uid() and unipathway_franchise_private.is_centre_director(d.tenant_id)
 and unipathway_franchise_private.document_gate(d.tenant_id)
 and unipathway_franchise_private.document_current_plan(d.tenant_id,d.plan_id)
 and d.created_at>now()-interval '24 hours'
 and not exists(select 1 from public.uni_franchise_document_submissions s where s.document_id=d.id)
 and not exists(select 1 from public.uni_franchise_document_withdrawals w where w.document_id=d.id))
$fn$;
create function unipathway_franchise_private.document_stored(p_tenant uuid,p_plan uuid,p_doc uuid)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select auth.uid() is not null and exists(select 1 from public.uni_franchise_documents d
 join storage.objects o on o.bucket_id='uni-franchise-evidence' and o.name=d.object_path
 where d.tenant_id=p_tenant and d.plan_id=p_plan and d.id=p_doc
 and unipathway_franchise_private.document_uploadable(d.object_path)
 and o.version is not null and length(o.version::text) between 1 and 200
 and o.metadata->>'mimetype'='application/pdf'
 and case when o.metadata->>'size' ~ '^[0-9]{1,8}$' then (o.metadata->>'size')::integer=d.declared_bytes else false end)
$fn$;
create function unipathway_franchise_private.document_clean(p_tenant uuid,p_plan uuid,p_doc uuid)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select unipathway_franchise_private.document_scope(p_tenant,p_plan,p_doc)
 and exists(select 1 from public.uni_franchise_documents d
 join public.uni_franchise_document_submissions s on s.tenant_id=d.tenant_id and s.plan_id=d.plan_id and s.document_id=d.id
 join public.uni_franchise_document_scans c on c.tenant_id=d.tenant_id and c.plan_id=d.plan_id and c.document_id=d.id and c.submission_id=s.id
 join storage.objects o on o.bucket_id='uni-franchise-evidence' and o.name=d.object_path and o.version::text=c.object_version
 where d.tenant_id=p_tenant and d.plan_id=p_plan and d.id=p_doc and c.result='clean' and c.scanned_at>=s.created_at
 and o.metadata->>'mimetype'='application/pdf'
 and case when o.metadata->>'size' ~ '^[0-9]{1,8}$' then (o.metadata->>'size')::integer=d.declared_bytes else false end
 and not exists(select 1 from public.uni_franchise_document_withdrawals w where w.document_id=d.id))
$fn$;
create function unipathway_franchise_private.document_downloadable(p_path text)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select auth.uid() is not null and exists(select 1 from public.uni_franchise_documents d where d.object_path=p_path
 and unipathway_franchise_private.document_clean(d.tenant_id,d.plan_id,d.id))
$fn$;
revoke all on function unipathway_franchise_private.document_gate(uuid),
 unipathway_franchise_private.document_current_plan(uuid,uuid),
 unipathway_franchise_private.document_scope(uuid,uuid,uuid),
 unipathway_franchise_private.document_uploadable(text),
 unipathway_franchise_private.document_stored(uuid,uuid,uuid),
 unipathway_franchise_private.document_clean(uuid,uuid,uuid),
 unipathway_franchise_private.document_downloadable(text) from public,anon,authenticated;
grant execute on function unipathway_franchise_private.document_gate(uuid),
 unipathway_franchise_private.document_current_plan(uuid,uuid),
 unipathway_franchise_private.document_scope(uuid,uuid,uuid),
 unipathway_franchise_private.document_uploadable(text),
 unipathway_franchise_private.document_stored(uuid,uuid,uuid),
 unipathway_franchise_private.document_clean(uuid,uuid,uuid),
 unipathway_franchise_private.document_downloadable(text) to authenticated;

create function public.get_uni_franchise_document_gate(p_tenant uuid)
returns boolean language sql stable security invoker set search_path=''
as $fn$ select unipathway_franchise_private.document_gate(p_tenant) $fn$;
revoke all on function public.get_uni_franchise_document_gate(uuid) from public,anon,authenticated;
grant execute on function public.get_uni_franchise_document_gate(uuid) to authenticated;

-- Direct row predicate is required for INSERT ... RETURNING: do not
-- re-query the just-inserted row through a STABLE definer snapshot.
create policy franchise_document_scope_read on public.uni_franchise_documents for select to authenticated using(
 unipathway_franchise_private.document_gate(tenant_id)
 and (unipathway_franchise_private.is_hq() or (created_by=auth.uid() and unipathway_franchise_private.is_centre_director(tenant_id))));
create policy franchise_document_scope_read on public.uni_franchise_document_submissions for select to authenticated using(unipathway_franchise_private.document_scope(tenant_id,plan_id,document_id));
create policy franchise_document_scope_read on public.uni_franchise_document_scans for select to authenticated using(unipathway_franchise_private.document_scope(tenant_id,plan_id,document_id));
create policy franchise_document_scope_read on public.uni_franchise_document_reviews for select to authenticated using(unipathway_franchise_private.document_scope(tenant_id,plan_id,document_id));
create policy franchise_document_scope_read on public.uni_franchise_document_withdrawals for select to authenticated using(unipathway_franchise_private.document_scope(tenant_id,plan_id,document_id));
create policy franchise_document_reserve on public.uni_franchise_documents for insert to authenticated with check(
 created_by=(select auth.uid()) and unipathway_franchise_private.is_centre_director(tenant_id)
 and unipathway_franchise_private.document_gate(tenant_id)
 and unipathway_franchise_private.document_current_plan(tenant_id,plan_id));
-- Bound intake per actor and centre. The invoker trigger sees only the
-- caller's own reservations; the transaction lock serialises concurrent
-- reservations for that actor. No extra table or routine grants.
create function unipathway_franchise_private.document_reservation_limit()
returns trigger language plpgsql security invoker set search_path=''
as $fn$
begin
 if auth.uid() is null or new.created_by is distinct from auth.uid()
 or not unipathway_franchise_private.is_centre_director(new.tenant_id)
 or not unipathway_franchise_private.document_gate(new.tenant_id) then
  raise exception 'Verified evidence intake required' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('uni-franchise-evidence:'||new.tenant_id::text||':'||auth.uid()::text,0));
 if (select count(*) from public.uni_franchise_documents d where d.tenant_id=new.tenant_id and d.created_by=auth.uid() and d.created_at>now()-interval '24 hours')>=10 then
  raise exception 'Daily evidence reservation limit reached'; end if;
 return new;
end
$fn$;
revoke all on function unipathway_franchise_private.document_reservation_limit() from public,anon,authenticated;
create trigger franchise_document_reservation_limit before insert on public.uni_franchise_documents
 for each row execute function unipathway_franchise_private.document_reservation_limit();
create policy franchise_document_submit on public.uni_franchise_document_submissions for insert to authenticated with check(
 created_by=(select auth.uid()) and unipathway_franchise_private.document_stored(tenant_id,plan_id,document_id));
create policy franchise_document_review on public.uni_franchise_document_reviews for insert to authenticated with check(
 reviewed_by=(select auth.uid()) and unipathway_franchise_private.is_hq()
 and unipathway_franchise_private.document_clean(tenant_id,plan_id,document_id)
 and exists(select 1 from public.uni_franchise_documents d where d.tenant_id=uni_franchise_document_reviews.tenant_id and d.plan_id=uni_franchise_document_reviews.plan_id and d.id=uni_franchise_document_reviews.document_id and d.created_by<>(select auth.uid())));
create policy franchise_document_withdraw on public.uni_franchise_document_withdrawals for insert to authenticated with check(
 created_by=(select auth.uid()) and unipathway_franchise_private.document_scope(tenant_id,plan_id,document_id));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('uni-franchise-evidence','uni-franchise-evidence',false,10485760,array['application/pdf']);
-- A permissive policy on another bucket cannot override these restrictive
-- boundaries. No client overwrite/delete, public access or signed URL issue.
create policy franchise_vault_upload on storage.objects for insert to authenticated
 with check(bucket_id='uni-franchise-evidence' and unipathway_franchise_private.document_uploadable(name));
create policy franchise_vault_upload_boundary on storage.objects as restrictive for insert to authenticated
 with check(bucket_id<>'uni-franchise-evidence' or unipathway_franchise_private.document_uploadable(name));
create policy franchise_vault_download on storage.objects for select to authenticated
 using(bucket_id='uni-franchise-evidence' and storage.allow_any_operation(array['object.get_authenticated_info','object.get_authenticated']) and unipathway_franchise_private.document_downloadable(name));
create policy franchise_vault_download_boundary on storage.objects as restrictive for select to authenticated
 using(bucket_id<>'uni-franchise-evidence' or (storage.allow_any_operation(array['object.get_authenticated_info','object.get_authenticated']) and unipathway_franchise_private.document_downloadable(name)));
create policy franchise_vault_no_overwrite on storage.objects as restrictive for update to authenticated
 using(bucket_id<>'uni-franchise-evidence') with check(bucket_id<>'uni-franchise-evidence');
create policy franchise_vault_no_delete on storage.objects as restrictive for delete to authenticated using(bucket_id<>'uni-franchise-evidence');
create policy franchise_vault_no_anon on storage.objects as restrictive for all to anon
 using(bucket_id<>'uni-franchise-evidence') with check(bucket_id<>'uni-franchise-evidence');
-- Withdrawal stops new authorised reads; retention/deletion and already
-- downloaded copies need a separately approved operator procedure.
commit;
),
 object_path text generated always as (tenant_id::text||'/'||plan_id::text||'/'||id::text||'.pdf') stored,
 created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id) references public.uni_franchise_plans(tenant_id,id) on delete restrict,
 unique(tenant_id,request_key),unique(tenant_id,plan_id,id),unique(object_path)
);
create table public.uni_franchise_document_submissions(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,plan_id uuid not null,document_id uuid not null unique,
 created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id,document_id) references public.uni_franchise_documents(tenant_id,plan_id,id) on delete restrict,
 unique(tenant_id,plan_id,document_id,id)
);
create table public.uni_franchise_document_scans(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,plan_id uuid not null,document_id uuid not null unique,submission_id uuid not null,
 object_version text not null check(length(object_version) between 1 and 200),
 result text not null check(result in ('clean','quarantined')),
 scan_ref text not null check(scan_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 scanned_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id,document_id,submission_id) references public.uni_franchise_document_submissions(tenant_id,plan_id,document_id,id) on delete restrict
);
create table public.uni_franchise_document_reviews(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,plan_id uuid not null,document_id uuid not null unique,
 decision text not null check(decision in ('accepted_for_planning','changes_requested')),
 review_ref text not null check(review_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 reviewed_by uuid not null default auth.uid(),reviewed_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id,document_id) references public.uni_franchise_documents(tenant_id,plan_id,id) on delete restrict
);
create table public.uni_franchise_document_withdrawals(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,plan_id uuid not null,document_id uuid not null unique,
 evidence_ref text not null check(evidence_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id,document_id) references public.uni_franchise_documents(tenant_id,plan_id,id) on delete restrict
);
alter table public.uni_franchise_documents enable row level security;
revoke all on public.uni_franchise_documents from public,anon,authenticated,service_role;
grant select on public.uni_franchise_documents to authenticated;
create policy unipathway_approved_mfa_session on public.uni_franchise_documents as restrictive for all to authenticated
 using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
alter table public.uni_franchise_document_submissions enable row level security;
revoke all on public.uni_franchise_document_submissions from public,anon,authenticated,service_role;
grant select on public.uni_franchise_document_submissions to authenticated;
create policy unipathway_approved_mfa_session on public.uni_franchise_document_submissions as restrictive for all to authenticated
 using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
alter table public.uni_franchise_document_scans enable row level security;
revoke all on public.uni_franchise_document_scans from public,anon,authenticated,service_role;
grant select on public.uni_franchise_document_scans to authenticated;
create policy unipathway_approved_mfa_session on public.uni_franchise_document_scans as restrictive for all to authenticated
 using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
alter table public.uni_franchise_document_reviews enable row level security;
revoke all on public.uni_franchise_document_reviews from public,anon,authenticated,service_role;
grant select on public.uni_franchise_document_reviews to authenticated;
create policy unipathway_approved_mfa_session on public.uni_franchise_document_reviews as restrictive for all to authenticated
 using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
alter table public.uni_franchise_document_withdrawals enable row level security;
revoke all on public.uni_franchise_document_withdrawals from public,anon,authenticated,service_role;
grant select on public.uni_franchise_document_withdrawals to authenticated;
create policy unipathway_approved_mfa_session on public.uni_franchise_document_withdrawals as restrictive for all to authenticated
 using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
grant insert(tenant_id,plan_id,request_key,kind,evidence_ref,declared_bytes) on public.uni_franchise_documents to authenticated;
grant insert(tenant_id,plan_id,document_id) on public.uni_franchise_document_submissions to authenticated;
grant insert(tenant_id,plan_id,document_id,decision,review_ref) on public.uni_franchise_document_reviews to authenticated;
grant insert(tenant_id,plan_id,document_id,evidence_ref) on public.uni_franchise_document_withdrawals to authenticated;
-- Only the separately trusted scanner service may attest a submitted object
-- version. Browser actors cannot write scans or override an attestation.
grant select on public.uni_franchise_documents,public.uni_franchise_document_submissions,public.uni_franchise_document_scans,public.uni_franchise_document_withdrawals to service_role;
grant insert(tenant_id,plan_id,document_id,submission_id,object_version,result,scan_ref) on public.uni_franchise_document_scans to service_role;

-- Private definer predicates exist solely to check current-caller scope and
-- object metadata without recursive table/storage RLS. No file or identity
-- data is returned; no caller-supplied user ID is accepted.
create function unipathway_franchise_private.document_gate(p_tenant uuid)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select auth.uid() is not null and unipathway_identity.session_approved() is true
 and (unipathway_franchise_private.is_hq() or unipathway_franchise_private.is_centre_director(p_tenant))
 and exists(select 1 from unipathway_franchise_private.document_gates g where g.tenant_id=p_tenant and g.enabled and g.valid_until>now())
$fn$;
create function unipathway_franchise_private.document_current_plan(p_tenant uuid,p_plan uuid)
returns boolean language sql stable security invoker set search_path=''
as $fn$
 select exists(select 1 from public.uni_franchise_plans p where p.tenant_id=p_tenant and p.id=p_plan
 and not exists(select 1 from public.uni_franchise_plans n where n.tenant_id=p.tenant_id and n.revision>p.revision))
$fn$;
create function unipathway_franchise_private.document_scope(p_tenant uuid,p_plan uuid,p_doc uuid)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select unipathway_franchise_private.document_gate(p_tenant)
 and exists(select 1 from public.uni_franchise_documents d where d.tenant_id=p_tenant and d.plan_id=p_plan and d.id=p_doc
 and (unipathway_franchise_private.is_hq() or (d.created_by=auth.uid() and unipathway_franchise_private.is_centre_director(p_tenant))))
$fn$;
create function unipathway_franchise_private.document_uploadable(p_path text)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select auth.uid() is not null and exists(select 1 from public.uni_franchise_documents d where d.object_path=p_path
 and d.created_by=auth.uid() and unipathway_franchise_private.is_centre_director(d.tenant_id)
 and unipathway_franchise_private.document_gate(d.tenant_id)
 and unipathway_franchise_private.document_current_plan(d.tenant_id,d.plan_id)
 and d.created_at>now()-interval '24 hours'
 and not exists(select 1 from public.uni_franchise_document_submissions s where s.document_id=d.id)
 and not exists(select 1 from public.uni_franchise_document_withdrawals w where w.document_id=d.id))
$fn$;
create function unipathway_franchise_private.document_stored(p_tenant uuid,p_plan uuid,p_doc uuid)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select auth.uid() is not null and exists(select 1 from public.uni_franchise_documents d
 join storage.objects o on o.bucket_id='uni-franchise-evidence' and o.name=d.object_path
 where d.tenant_id=p_tenant and d.plan_id=p_plan and d.id=p_doc
 and unipathway_franchise_private.document_uploadable(d.object_path)
 and o.version is not null and length(o.version::text) between 1 and 200
 and o.metadata->>'mimetype'='application/pdf'
 and case when o.metadata->>'size' ~ '^[0-9]{1,8}$' then (o.metadata->>'size')::integer=d.declared_bytes else false end)
$fn$;
create function unipathway_franchise_private.document_clean(p_tenant uuid,p_plan uuid,p_doc uuid)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select unipathway_franchise_private.document_scope(p_tenant,p_plan,p_doc)
 and exists(select 1 from public.uni_franchise_documents d
 join public.uni_franchise_document_submissions s on s.tenant_id=d.tenant_id and s.plan_id=d.plan_id and s.document_id=d.id
 join public.uni_franchise_document_scans c on c.tenant_id=d.tenant_id and c.plan_id=d.plan_id and c.document_id=d.id and c.submission_id=s.id
 join storage.objects o on o.bucket_id='uni-franchise-evidence' and o.name=d.object_path and o.version::text=c.object_version
 where d.tenant_id=p_tenant and d.plan_id=p_plan and d.id=p_doc and c.result='clean' and c.scanned_at>=s.created_at
 and o.metadata->>'mimetype'='application/pdf'
 and case when o.metadata->>'size' ~ '^[0-9]{1,8}$' then (o.metadata->>'size')::integer=d.declared_bytes else false end
 and not exists(select 1 from public.uni_franchise_document_withdrawals w where w.document_id=d.id))
$fn$;
create function unipathway_franchise_private.document_downloadable(p_path text)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select auth.uid() is not null and exists(select 1 from public.uni_franchise_documents d where d.object_path=p_path
 and unipathway_franchise_private.document_clean(d.tenant_id,d.plan_id,d.id))
$fn$;
revoke all on function unipathway_franchise_private.document_gate(uuid),
 unipathway_franchise_private.document_current_plan(uuid,uuid),
 unipathway_franchise_private.document_scope(uuid,uuid,uuid),
 unipathway_franchise_private.document_uploadable(text),
 unipathway_franchise_private.document_stored(uuid,uuid,uuid),
 unipathway_franchise_private.document_clean(uuid,uuid,uuid),
 unipathway_franchise_private.document_downloadable(text) from public,anon,authenticated;
grant execute on function unipathway_franchise_private.document_gate(uuid),
 unipathway_franchise_private.document_current_plan(uuid,uuid),
 unipathway_franchise_private.document_scope(uuid,uuid,uuid),
 unipathway_franchise_private.document_uploadable(text),
 unipathway_franchise_private.document_stored(uuid,uuid,uuid),
 unipathway_franchise_private.document_clean(uuid,uuid,uuid),
 unipathway_franchise_private.document_downloadable(text) to authenticated;

create function public.get_uni_franchise_document_gate(p_tenant uuid)
returns boolean language sql stable security invoker set search_path=''
as $fn$ select unipathway_franchise_private.document_gate(p_tenant) $fn$;
revoke all on function public.get_uni_franchise_document_gate(uuid) from public,anon,authenticated;
grant execute on function public.get_uni_franchise_document_gate(uuid) to authenticated;

-- Direct row predicate is required for INSERT ... RETURNING: do not
-- re-query the just-inserted row through a STABLE definer snapshot.
create policy franchise_document_scope_read on public.uni_franchise_documents for select to authenticated using(
 unipathway_franchise_private.document_gate(tenant_id)
 and (unipathway_franchise_private.is_hq() or (created_by=auth.uid() and unipathway_franchise_private.is_centre_director(tenant_id))));
create policy franchise_document_scope_read on public.uni_franchise_document_submissions for select to authenticated using(unipathway_franchise_private.document_scope(tenant_id,plan_id,document_id));
create policy franchise_document_scope_read on public.uni_franchise_document_scans for select to authenticated using(unipathway_franchise_private.document_scope(tenant_id,plan_id,document_id));
create policy franchise_document_scope_read on public.uni_franchise_document_reviews for select to authenticated using(unipathway_franchise_private.document_scope(tenant_id,plan_id,document_id));
create policy franchise_document_scope_read on public.uni_franchise_document_withdrawals for select to authenticated using(unipathway_franchise_private.document_scope(tenant_id,plan_id,document_id));
create policy franchise_document_reserve on public.uni_franchise_documents for insert to authenticated with check(
 created_by=(select auth.uid()) and unipathway_franchise_private.is_centre_director(tenant_id)
 and unipathway_franchise_private.document_gate(tenant_id)
 and unipathway_franchise_private.document_current_plan(tenant_id,plan_id));
-- Bound intake per actor and centre. The invoker trigger sees only the
-- caller's own reservations; the transaction lock serialises concurrent
-- reservations for that actor. No extra table or routine grants.
create function unipathway_franchise_private.document_reservation_limit()
returns trigger language plpgsql security invoker set search_path=''
as $fn$
begin
 if auth.uid() is null or new.created_by is distinct from auth.uid()
 or not unipathway_franchise_private.is_centre_director(new.tenant_id)
 or not unipathway_franchise_private.document_gate(new.tenant_id) then
  raise exception 'Verified evidence intake required' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('uni-franchise-evidence:'||new.tenant_id::text||':'||auth.uid()::text,0));
 if (select count(*) from public.uni_franchise_documents d where d.tenant_id=new.tenant_id and d.created_by=auth.uid() and d.created_at>now()-interval '24 hours')>=10 then
  raise exception 'Daily evidence reservation limit reached'; end if;
 return new;
end
$fn$;
revoke all on function unipathway_franchise_private.document_reservation_limit() from public,anon,authenticated;
create trigger franchise_document_reservation_limit before insert on public.uni_franchise_documents
 for each row execute function unipathway_franchise_private.document_reservation_limit();
create policy franchise_document_submit on public.uni_franchise_document_submissions for insert to authenticated with check(
 created_by=(select auth.uid()) and unipathway_franchise_private.document_stored(tenant_id,plan_id,document_id));
create policy franchise_document_review on public.uni_franchise_document_reviews for insert to authenticated with check(
 reviewed_by=(select auth.uid()) and unipathway_franchise_private.is_hq()
 and unipathway_franchise_private.document_clean(tenant_id,plan_id,document_id)
 and exists(select 1 from public.uni_franchise_documents d where d.tenant_id=uni_franchise_document_reviews.tenant_id and d.plan_id=uni_franchise_document_reviews.plan_id and d.id=uni_franchise_document_reviews.document_id and d.created_by<>(select auth.uid())));
create policy franchise_document_withdraw on public.uni_franchise_document_withdrawals for insert to authenticated with check(
 created_by=(select auth.uid()) and unipathway_franchise_private.document_scope(tenant_id,plan_id,document_id));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('uni-franchise-evidence','uni-franchise-evidence',false,10485760,array['application/pdf']);
-- A permissive policy on another bucket cannot override these restrictive
-- boundaries. No client overwrite/delete, public access or signed URL issue.
create policy franchise_vault_upload on storage.objects for insert to authenticated
 with check(bucket_id='uni-franchise-evidence' and unipathway_franchise_private.document_uploadable(name));
create policy franchise_vault_upload_boundary on storage.objects as restrictive for insert to authenticated
 with check(bucket_id<>'uni-franchise-evidence' or unipathway_franchise_private.document_uploadable(name));
create policy franchise_vault_download on storage.objects for select to authenticated
 using(bucket_id='uni-franchise-evidence' and storage.allow_any_operation(array['object.get_authenticated_info','object.get_authenticated']) and unipathway_franchise_private.document_downloadable(name));
create policy franchise_vault_download_boundary on storage.objects as restrictive for select to authenticated
 using(bucket_id<>'uni-franchise-evidence' or (storage.allow_any_operation(array['object.get_authenticated_info','object.get_authenticated']) and unipathway_franchise_private.document_downloadable(name)));
create policy franchise_vault_no_overwrite on storage.objects as restrictive for update to authenticated
 using(bucket_id<>'uni-franchise-evidence') with check(bucket_id<>'uni-franchise-evidence');
create policy franchise_vault_no_delete on storage.objects as restrictive for delete to authenticated using(bucket_id<>'uni-franchise-evidence');
create policy franchise_vault_no_anon on storage.objects as restrictive for all to anon
 using(bucket_id<>'uni-franchise-evidence') with check(bucket_id<>'uni-franchise-evidence');
-- Withdrawal stops new authorised reads; retention/deletion and already
-- downloaded copies need a separately approved operator procedure.
commit;
