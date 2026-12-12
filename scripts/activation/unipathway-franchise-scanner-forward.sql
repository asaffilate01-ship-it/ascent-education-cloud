-- REVIEW CANDIDATE: service-only scan queue and exact-version attestation.
-- No live data, worker schedule, secret, scan or gate is created by this file.
begin;
do $guard$
begin
 if to_regclass('public.uni_franchise_documents') is null
 or to_regclass('public.uni_franchise_document_scans') is null
 or to_regclass('unipathway_franchise_private.document_gates') is null
 or not exists(select 1 from information_schema.columns where table_schema='public' and table_name='uni_franchise_documents' and column_name='declared_sha256')
 or not exists(select 1 from information_schema.columns where table_schema='public' and table_name='uni_franchise_document_scans' and column_name='content_sha256')
 then raise exception 'Reviewed fingerprint-bound evidence vault required'; end if;
end $guard$;
grant usage on schema unipathway_franchise_private to service_role;
-- Remove the old direct scanner insert grant. An attestation must pass
-- the current gate, submitted object, version and digest checks below.
revoke insert(tenant_id,plan_id,document_id,submission_id,object_version,content_sha256,result,scan_ref)
 on public.uni_franchise_document_scans from service_role;
revoke insert on public.uni_franchise_document_scans from service_role;

create function unipathway_franchise_private.scan_queue(p_tenant uuid,p_limit integer)
returns jsonb language plpgsql stable security definer set search_path=''
as $fn$
declare items jsonb;
begin
 if p_tenant is null or p_limit is null or p_limit not between 1 and 10 then raise exception 'Bounded tenant scan request required'; end if;
 if not exists(select 1 from unipathway_franchise_private.document_gates g where g.tenant_id=p_tenant and g.enabled and g.valid_until>now()) then
  raise exception 'Evidence scanner gate closed' using errcode='42501'; end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.submission_id),'[]'::jsonb) into items
 from (
  select d.tenant_id,d.plan_id,d.id document_id,s.id submission_id,d.object_path,d.declared_bytes,d.declared_sha256,o.version::text object_version
  from public.uni_franchise_documents d
  join public.uni_franchise_document_submissions s on s.tenant_id=d.tenant_id and s.plan_id=d.plan_id and s.document_id=d.id
  join storage.objects o on o.bucket_id='uni-franchise-evidence' and o.name=d.object_path
  where d.tenant_id=p_tenant and o.version is not null and length(o.version::text) between 1 and 200
   and o.metadata->>'mimetype'='application/pdf'
   and case when o.metadata->>'size' ~ '^[0-9]{1,8}$' then (o.metadata->>'size')::integer=d.declared_bytes else false end
   and not exists(select 1 from public.uni_franchise_document_scans c where c.document_id=d.id)
   and not exists(select 1 from public.uni_franchise_document_withdrawals w where w.document_id=d.id)
  order by s.created_at,s.id limit p_limit
 ) q;
 return jsonb_build_object('version','uni-franchise-scan-queue-v1','tenant_id',p_tenant,'items',items);
end $fn$;

create function unipathway_franchise_private.record_scan(p_tenant uuid,p_plan uuid,p_document uuid,p_submission uuid,p_version text,p_digest text,p_result text,p_ref text)
returns jsonb language plpgsql security definer set search_path=''
as $fn$
declare d public.uni_franchise_documents%rowtype; prior public.uni_franchise_document_scans%rowtype; scan_id uuid;
begin
 if p_tenant is null or p_plan is null or p_document is null or p_submission is null
 or p_version is null or length(p_version) not between 1 and 200 or p_digest is null or p_digest !~ '^[0-9a-f]{64}$'
 or p_result is null or p_result not in ('clean','quarantined') or p_ref is null or p_ref !~ '^[A-Za-z0-9._:-]{1,100}$'
 then raise exception 'Invalid scanner attestation'; end if;
 if not exists(select 1 from unipathway_franchise_private.document_gates g where g.tenant_id=p_tenant and g.enabled and g.valid_until>now()) then
  raise exception 'Evidence scanner gate closed' using errcode='42501'; end if;
 select * into d from public.uni_franchise_documents where id=p_document and tenant_id=p_tenant and plan_id=p_plan for update;
 if not found or not exists(select 1 from public.uni_franchise_document_submissions s where s.id=p_submission and s.tenant_id=p_tenant and s.plan_id=p_plan and s.document_id=p_document)
 or exists(select 1 from public.uni_franchise_document_withdrawals w where w.document_id=p_document)
 or not exists(select 1 from storage.objects o where o.bucket_id='uni-franchise-evidence' and o.name=d.object_path and o.version::text=p_version
  and o.metadata->>'mimetype'='application/pdf' and case when o.metadata->>'size' ~ '^[0-9]{1,8}$' then (o.metadata->>'size')::integer=d.declared_bytes else false end)
 then raise exception 'Stored submission changed or withdrawn' using errcode='42501'; end if;
 if p_result='clean' and p_digest<>d.declared_sha256 then raise exception 'Clean attestation must match reserved bytes'; end if;
 select * into prior from public.uni_franchise_document_scans where document_id=p_document;
 if found then
  if prior.submission_id<>p_submission or prior.object_version<>p_version or prior.content_sha256<>p_digest or prior.result<>p_result then raise exception 'Scan already recorded; replacement requires authorised review'; end if;
  return jsonb_build_object('id',prior.id,'document_id',p_document,'result',prior.result,'recorded',false);
 end if;
 insert into public.uni_franchise_document_scans(tenant_id,plan_id,document_id,submission_id,object_version,content_sha256,result,scan_ref)
 values(p_tenant,p_plan,p_document,p_submission,p_version,p_digest,p_result,p_ref) returning id into scan_id;
 return jsonb_build_object('id',scan_id,'document_id',p_document,'result',p_result,'recorded',true);
end $fn$;

create function public.get_uni_franchise_scan_queue(p_tenant uuid,p_limit integer)
returns jsonb language sql stable security invoker set search_path=''
as $fn$ select unipathway_franchise_private.scan_queue(p_tenant,p_limit) $fn$;
create function public.record_uni_franchise_scan(p_tenant uuid,p_plan uuid,p_document uuid,p_submission uuid,p_version text,p_digest text,p_result text,p_ref text)
returns jsonb language sql security invoker set search_path=''
as $fn$ select unipathway_franchise_private.record_scan(p_tenant,p_plan,p_document,p_submission,p_version,p_digest,p_result,p_ref) $fn$;
revoke all on function unipathway_franchise_private.scan_queue(uuid,integer),
 unipathway_franchise_private.record_scan(uuid,uuid,uuid,uuid,text,text,text,text),
 public.get_uni_franchise_scan_queue(uuid,integer),public.record_uni_franchise_scan(uuid,uuid,uuid,uuid,text,text,text,text)
 from public,anon,authenticated,service_role;
grant execute on function unipathway_franchise_private.scan_queue(uuid,integer),
 unipathway_franchise_private.record_scan(uuid,uuid,uuid,uuid,text,text,text,text),
 public.get_uni_franchise_scan_queue(uuid,integer),public.record_uni_franchise_scan(uuid,uuid,uuid,uuid,text,text,text,text)
 to service_role;
commit;
