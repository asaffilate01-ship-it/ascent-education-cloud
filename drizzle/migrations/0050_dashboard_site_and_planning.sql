SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='90s';
DO $pre$ DECLARE n text; BEGIN
 FOREACH n IN ARRAY ARRAY['centre_access_credentials','centre_visitors','centre_access_events','centre_occupancy','centre_security_zones','cctv_cameras','cctv_view_sessions','emergency_muster_events','emergency_muster_status','centre_access_zone_permissions','security_devices','security_incidents'] LOOP
 IF to_regclass('public.'||n) IS NOT NULL THEN RAISE EXCEPTION 'Existing physical table %; reconcile instead of replay',n; END IF; END LOOP;
 IF to_regclass('public.unipathway_cctv_cameras') IS NULL OR to_regclass('public.cctv_access_events') IS NULL OR to_regclass('public.student_enrolments') IS NULL THEN RAISE EXCEPTION 'Missing verified CCTV or enrolment prerequisite'; END IF;
 IF to_regnamespace('unipathway_security') IS NOT NULL OR to_regclass('unipathway_site_ops.gate') IS NULL OR (SELECT count(*) FROM unipathway_site_ops.gate WHERE singleton AND NOT owner_reads_enabled AND NOT writes_enabled)<>1 THEN RAISE EXCEPTION 'Existing security schema; reconcile before applying'; END IF; END $pre$;
-- Centre physical access, occupancy and emergency muster.
create table if not exists public.centre_access_credentials (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, holder_user_id uuid, holder_type text not null check(holder_type in ('student','staff','contractor')),
 credential_type text not null check(credential_type in ('card','qr','nfc','mobile')), credential_reference_hash text not null,
 valid_from timestamptz not null default now(), valid_until timestamptz, status text not null default 'active' check(status in ('active','suspended','revoked','expired')),
 unique(tenant_id,credential_reference_hash)
);
create table if not exists public.centre_visitors (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, full_name text not null, id_type text, id_reference_masked text,
 host_user_id uuid, purpose text, pass_number text not null, checked_in_at timestamptz, checked_out_at timestamptz,
 status text not null default 'pre_registered' check(status in ('pre_registered','in_building','checked_out','denied')), created_at timestamptz not null default now()
);
create table if not exists public.centre_access_events (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, credential_id uuid references public.centre_access_credentials(id),
 visitor_id uuid references public.centre_visitors(id), gate_id text not null, direction text not null check(direction in ('in','out')),
 decision text not null check(decision in ('allowed','denied','manual_override')), reason text, occurred_at timestamptz not null default now(),
 security_user_id uuid, device_reference text, metadata jsonb not null default '{}'::jsonb
);
create table if not exists public.centre_occupancy (
 tenant_id uuid not null, person_key text not null, person_type text not null, user_id uuid, visitor_id uuid,
 in_building boolean not null default false, last_event_at timestamptz, last_gate_id text, primary key(tenant_id,person_key)
);

-- Centre security phase 2: zones, muster, CCTV registry and controlled viewing.
create table if not exists public.centre_security_zones (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, name text not null, risk_level text not null default 'standard',
 access_roles text[] not null default '{}', active boolean not null default true
);
create table if not exists public.cctv_cameras (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, zone_id uuid references public.centre_security_zones(id), camera_code text not null,
 display_name text not null, location_description text, nvr_channel text, stream_reference text, recording_enabled boolean not null default true,
 audio_enabled boolean not null default false, status text not null default 'offline', retention_days integer not null default 30,
 last_health_at timestamptz, unique(tenant_id,camera_code)
);
create table if not exists public.cctv_view_sessions (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, camera_id uuid not null references public.cctv_cameras(id),
 viewer_user_id uuid not null, purpose text not null, started_at timestamptz not null default now(), ended_at timestamptz,
 playback_from timestamptz, playback_to timestamptz, exported boolean not null default false, export_reason text
);
create table if not exists public.emergency_muster_events (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, event_type text not null, started_by uuid not null,
 started_at timestamptz not null default now(), ended_at timestamptz, status text not null default 'active'
);
create table if not exists public.emergency_muster_status (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, muster_event_id uuid not null references public.emergency_muster_events(id) on delete cascade,
 person_key text not null, person_type text not null, expected_inside boolean not null default true, status text not null default 'unaccounted',
 confirmed_by uuid, confirmed_at timestamptz, muster_point text, unique(muster_event_id,person_key)
);

-- Physical security phase 3: credential issuance, access zones, incidents and hardware abstraction.
create table if not exists public.centre_access_zone_permissions (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, credential_id uuid not null references public.centre_access_credentials(id) on delete cascade,
 zone_id uuid not null references public.centre_security_zones(id) on delete cascade, valid_from timestamptz not null default now(), valid_until timestamptz,
 granted_by uuid not null, status text not null default 'active', unique(credential_id,zone_id)
);
create table if not exists public.security_devices (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, device_type text not null check(device_type in ('door_controller','turnstile','card_reader','qr_reader','nfc_reader','panic_button','fire_panel','nvr','vms')),
 device_code text not null, zone_id uuid references public.centre_security_zones(id), endpoint_reference text, status text not null default 'offline',
 last_health_at timestamptz, metadata jsonb not null default '{}'::jsonb, unique(tenant_id,device_code)
);
create table if not exists public.security_incidents (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, incident_type text not null, severity text not null default 'medium',
 zone_id uuid references public.centre_security_zones(id), access_event_id uuid references public.centre_access_events(id), camera_ids uuid[] not null default '{}',
 occurred_at timestamptz not null default now(), reported_by uuid, status text not null default 'open', description text, resolution text, closed_at timestamptz, closed_by uuid
);

ALTER TABLE public.centre_access_credentials ENABLE ROW LEVEL SECURITY; REVOKE ALL ON public.centre_access_credentials FROM PUBLIC,anon,authenticated;
ALTER TABLE public.centre_visitors ENABLE ROW LEVEL SECURITY; REVOKE ALL ON public.centre_visitors FROM PUBLIC,anon,authenticated;
ALTER TABLE public.centre_access_events ENABLE ROW LEVEL SECURITY; REVOKE ALL ON public.centre_access_events FROM PUBLIC,anon,authenticated;
ALTER TABLE public.centre_occupancy ENABLE ROW LEVEL SECURITY; REVOKE ALL ON public.centre_occupancy FROM PUBLIC,anon,authenticated;
ALTER TABLE public.centre_security_zones ENABLE ROW LEVEL SECURITY; REVOKE ALL ON public.centre_security_zones FROM PUBLIC,anon,authenticated;
ALTER TABLE public.cctv_cameras ENABLE ROW LEVEL SECURITY; REVOKE ALL ON public.cctv_cameras FROM PUBLIC,anon,authenticated;
ALTER TABLE public.cctv_view_sessions ENABLE ROW LEVEL SECURITY; REVOKE ALL ON public.cctv_view_sessions FROM PUBLIC,anon,authenticated;
ALTER TABLE public.emergency_muster_events ENABLE ROW LEVEL SECURITY; REVOKE ALL ON public.emergency_muster_events FROM PUBLIC,anon,authenticated;
ALTER TABLE public.emergency_muster_status ENABLE ROW LEVEL SECURITY; REVOKE ALL ON public.emergency_muster_status FROM PUBLIC,anon,authenticated;
ALTER TABLE public.centre_access_zone_permissions ENABLE ROW LEVEL SECURITY; REVOKE ALL ON public.centre_access_zone_permissions FROM PUBLIC,anon,authenticated;
ALTER TABLE public.security_devices ENABLE ROW LEVEL SECURITY; REVOKE ALL ON public.security_devices FROM PUBLIC,anon,authenticated;
ALTER TABLE public.security_incidents ENABLE ROW LEVEL SECURITY; REVOKE ALL ON public.security_incidents FROM PUBLIC,anon,authenticated;
-- STAGING-ONLY forward patch. Verify UniPathway tenant/project, backups, migration ledger and two-centre JWT before applying.
-- Do NOT run against DISHBEE. Never bulk replay older Lovable migrations.

CREATE SCHEMA IF NOT EXISTS unipathway_security;
REVOKE ALL ON SCHEMA unipathway_security FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA unipathway_security TO authenticated;

-- Backend activation is independent of browser VITE_* flags. Both gates remain
-- OFF after the forward patch is applied. A reviewed privileged operator must
-- enable reads first and visitor commands only after real two-centre acceptance.
CREATE TABLE unipathway_security.activation_gate(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 physical_reads_enabled boolean NOT NULL DEFAULT false,
 visitor_writes_enabled boolean NOT NULL DEFAULT false,
 updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO unipathway_security.activation_gate(singleton) VALUES (true);
ALTER TABLE unipathway_security.activation_gate ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON unipathway_security.activation_gate FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION unipathway_security.verified_officer(p_tenant uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
 SELECT (SELECT auth.uid()) IS NOT NULL AND p_tenant IS NOT NULL
 AND EXISTS(SELECT 1 FROM unipathway_security.activation_gate a
  WHERE a.singleton AND a.physical_reads_enabled AND a.visitor_writes_enabled)
 AND EXISTS(SELECT 1 FROM public.tenants t WHERE t.id=p_tenant AND t.status='active')
 AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.user_id=(SELECT auth.uid()) AND p.tenant_id=p_tenant)
 AND EXISTS(SELECT 1 FROM public.user_roles r
    WHERE r.user_id=(SELECT auth.uid()) AND r.tenant_id=p_tenant AND r.role::text='security_officer')
$fn$;
REVOKE ALL ON FUNCTION unipathway_security.verified_officer(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION unipathway_security.verified_officer(uuid) TO authenticated;

-- No security-officer SELECT policy is added to the raw, Data API exposed
-- camera/device/visitor/gate tables. They contain confidential fields including
-- stream_reference, endpoint_reference and metadata. A scoped SECURITY DEFINER
-- projection returns ONLY the allowlisted columns used by the dashboards.
CREATE OR REPLACE FUNCTION unipathway_security.verified_reader(p_tenant uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
 SELECT (SELECT auth.uid()) IS NOT NULL AND p_tenant IS NOT NULL
 AND EXISTS(SELECT 1 FROM unipathway_security.activation_gate a
  WHERE a.singleton AND a.physical_reads_enabled)
 AND EXISTS(SELECT 1 FROM public.tenants t WHERE t.id=p_tenant AND t.status='active')
 AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.user_id=(SELECT auth.uid()) AND p.tenant_id=p_tenant)
 AND EXISTS(SELECT 1 FROM public.user_roles r
   WHERE r.user_id=(SELECT auth.uid()) AND r.tenant_id=p_tenant
   AND r.role::text IN ('security_officer','centre_director'))
$fn$;
REVOKE ALL ON FUNCTION unipathway_security.verified_reader(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION unipathway_security.verified_reader(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION unipathway_security.read_operations_impl(
 p_tenant uuid,p_kind text,p_offset integer,p_limit integer,p_event_id uuid
) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE v_rows jsonb:='[]'::jsonb;
BEGIN
 IF NOT unipathway_security.verified_reader(p_tenant) THEN
  RAISE EXCEPTION 'Verified centre security reader required';
 END IF;
 IF p_offset IS NULL OR p_offset<0 OR p_offset>5000 OR p_limit IS NULL OR p_limit<1 OR p_limit>200 THEN
  RAISE EXCEPTION 'Invalid secure page request';
 END IF;
 IF p_kind='centre_visitors' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) INTO v_rows FROM (
   SELECT id,tenant_id,full_name,pass_number,purpose,status,checked_in_at,checked_out_at,created_at
   FROM public.centre_visitors WHERE tenant_id=p_tenant ORDER BY id LIMIT p_limit OFFSET p_offset
  ) r;
 ELSIF p_kind='centre_occupancy' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) INTO v_rows FROM (
   SELECT tenant_id,person_type,in_building,last_event_at,last_gate_id
   FROM public.centre_occupancy WHERE tenant_id=p_tenant ORDER BY person_key LIMIT p_limit OFFSET p_offset
  ) r;
 ELSIF p_kind='centre_access_events' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) INTO v_rows FROM (
   SELECT id,tenant_id,gate_id,direction,decision,occurred_at
   FROM public.centre_access_events WHERE tenant_id=p_tenant ORDER BY id LIMIT p_limit OFFSET p_offset
  ) r;
 ELSIF p_kind='cctv_cameras' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) INTO v_rows FROM (
   SELECT id,tenant_id,camera_code,display_name,status,last_health_at
   FROM public.cctv_cameras WHERE tenant_id=p_tenant ORDER BY id LIMIT p_limit OFFSET p_offset
  ) r;
 ELSIF p_kind='security_devices' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) INTO v_rows FROM (
   SELECT id,tenant_id,device_code,device_type,status,last_health_at
   FROM public.security_devices WHERE tenant_id=p_tenant ORDER BY id LIMIT p_limit OFFSET p_offset
  ) r;
 ELSIF p_kind='emergency_muster_events' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) INTO v_rows FROM (
   SELECT id,tenant_id,status,started_at,ended_at
   FROM public.emergency_muster_events WHERE tenant_id=p_tenant ORDER BY id LIMIT p_limit OFFSET p_offset
  ) r;
 ELSIF p_kind='emergency_muster_status' THEN
  IF p_event_id IS NULL THEN RAISE EXCEPTION 'An approved muster event is required';END IF;
  SELECT coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) INTO v_rows FROM (
   SELECT id,tenant_id,muster_event_id,person_type,expected_inside,status,muster_point
   FROM public.emergency_muster_status WHERE tenant_id=p_tenant AND muster_event_id=p_event_id
   ORDER BY id LIMIT p_limit OFFSET p_offset
  ) r;
 ELSE
  RAISE EXCEPTION 'Unknown centre security dataset';
 END IF;
 RETURN v_rows;
END;$fn$;
REVOKE ALL ON FUNCTION unipathway_security.read_operations_impl(uuid,text,integer,integer,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION unipathway_security.read_operations_impl(uuid,text,integer,integer,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_unipathway_security_operations_rows(
 p_tenant uuid,p_kind text,p_offset integer DEFAULT 0,p_limit integer DEFAULT 200,p_event_id uuid DEFAULT NULL
) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=''
AS $fn$ SELECT unipathway_security.read_operations_impl(p_tenant,p_kind,p_offset,p_limit,p_event_id) $fn$;
REVOKE ALL ON FUNCTION public.get_unipathway_security_operations_rows(uuid,text,integer,integer,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_unipathway_security_operations_rows(uuid,text,integer,integer,uuid) TO authenticated;

-- Private, non-API idempotency ledger. Keeps visitor events atomic when the operator retries after a timeout.
CREATE TABLE unipathway_security.visitor_command_receipts (
 tenant_id uuid NOT NULL, request_id uuid NOT NULL, actor_id uuid NOT NULL,
 visitor_id uuid NOT NULL, action text NOT NULL CHECK(action IN ('checkin','checkout')),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,request_id)
);
ALTER TABLE unipathway_security.visitor_command_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON unipathway_security.visitor_command_receipts FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION unipathway_security.register_visitor_impl(
 p_tenant uuid,p_name text,p_purpose text,p_gate text,p_id_attested boolean,p_request_id uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE v_id uuid:=gen_random_uuid(); v_actor uuid:=(SELECT auth.uid()); v_pass text;
 v_record public.centre_visitors%ROWTYPE; v_old record; v_inserted integer;
BEGIN
 IF NOT unipathway_security.verified_officer(p_tenant) THEN RAISE EXCEPTION 'Security Officer centre permission required';END IF;
 IF p_request_id IS NULL OR p_id_attested IS DISTINCT FROM true
   OR length(btrim(coalesce(p_name,''))) NOT BETWEEN 2 AND 120
   OR length(btrim(coalesce(p_purpose,''))) NOT BETWEEN 2 AND 200
   OR length(btrim(coalesce(p_gate,''))) NOT BETWEEN 2 AND 80
 THEN RAISE EXCEPTION 'Visitor request invalid or physical ID check not attested';END IF;
 INSERT INTO unipathway_security.visitor_command_receipts
   (tenant_id,request_id,actor_id,visitor_id,action)
 VALUES(p_tenant,p_request_id,v_actor,v_id,'checkin')
 ON CONFLICT(tenant_id,request_id) DO NOTHING;
 GET DIAGNOSTICS v_inserted=ROW_COUNT;
 IF v_inserted=0 THEN
  SELECT actor_id,visitor_id,action INTO v_old
   FROM unipathway_security.visitor_command_receipts
   WHERE tenant_id=p_tenant AND request_id=p_request_id;
  IF v_old.actor_id IS DISTINCT FROM v_actor OR v_old.action<>'checkin'
   THEN RAISE EXCEPTION 'Request identifier used by another action';END IF;
  SELECT * INTO v_record FROM public.centre_visitors WHERE tenant_id=p_tenant AND id=v_old.visitor_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Visitor receipt incomplete';END IF;
 ELSE
  v_pass:='UP-'||upper(replace(v_id::text,'-',''));
  INSERT INTO public.centre_visitors(
    id,tenant_id,full_name,id_type,purpose,pass_number,checked_in_at,status
  ) VALUES(v_id,p_tenant,btrim(p_name),'in_person_attested',btrim(p_purpose),v_pass,now(),'in_building')
    RETURNING * INTO v_record;
  INSERT INTO public.centre_access_events(
    tenant_id,visitor_id,gate_id,direction,decision,security_user_id,occurred_at
  ) VALUES(p_tenant,v_id,btrim(p_gate),'in','allowed',v_actor,now());
  INSERT INTO public.centre_occupancy(
    tenant_id,person_key,person_type,visitor_id,in_building,last_event_at,last_gate_id
  ) VALUES(p_tenant,'visitor:'||v_id::text,'visitor',v_id,true,now(),btrim(p_gate))
  ON CONFLICT(tenant_id,person_key) DO UPDATE
   SET in_building=true,last_event_at=excluded.last_event_at,last_gate_id=excluded.last_gate_id;
 END IF;
 RETURN jsonb_build_object('id',v_record.id,'tenant_id',v_record.tenant_id,
   'status',v_record.status,'pass_number',v_record.pass_number);
END;$fn$;
REVOKE ALL ON FUNCTION unipathway_security.register_visitor_impl(uuid,text,text,text,boolean,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION unipathway_security.register_visitor_impl(uuid,text,text,text,boolean,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION unipathway_security.checkout_visitor_impl(
 p_tenant uuid,p_visitor uuid,p_gate text,p_request_id uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE v_actor uuid:=(SELECT auth.uid()); v_record public.centre_visitors%ROWTYPE;
 v_old record; v_inserted integer; v_updated integer;
BEGIN
 IF NOT unipathway_security.verified_officer(p_tenant) THEN RAISE EXCEPTION 'Security Officer centre permission required';END IF;
 IF p_visitor IS NULL OR p_request_id IS NULL OR length(btrim(coalesce(p_gate,''))) NOT BETWEEN 2 AND 80
 THEN RAISE EXCEPTION 'Visitor checkout request invalid';END IF;
 INSERT INTO unipathway_security.visitor_command_receipts
   (tenant_id,request_id,actor_id,visitor_id,action)
 VALUES(p_tenant,p_request_id,v_actor,p_visitor,'checkout')
 ON CONFLICT(tenant_id,request_id) DO NOTHING;
 GET DIAGNOSTICS v_inserted=ROW_COUNT;
 IF v_inserted=0 THEN
  SELECT actor_id,visitor_id,action INTO v_old
   FROM unipathway_security.visitor_command_receipts
   WHERE tenant_id=p_tenant AND request_id=p_request_id;
  IF v_old.actor_id IS DISTINCT FROM v_actor OR v_old.action<>'checkout' OR v_old.visitor_id<>p_visitor
  THEN RAISE EXCEPTION 'Request identifier used by another visitor/action';END IF;
  SELECT * INTO v_record FROM public.centre_visitors WHERE tenant_id=p_tenant AND id=p_visitor;
  IF NOT FOUND OR v_record.status<>'checked_out' THEN RAISE EXCEPTION 'Visitor checkout receipt incomplete';END IF;
 ELSE
  UPDATE public.centre_visitors
   SET checked_out_at=now(),status='checked_out'
   WHERE id=p_visitor AND tenant_id=p_tenant AND status='in_building'
   RETURNING * INTO v_record;
  IF NOT FOUND THEN RAISE EXCEPTION 'Visitor not checked in to this centre';END IF;
  UPDATE public.centre_occupancy
   SET in_building=false,last_event_at=now(),last_gate_id=btrim(p_gate)
   WHERE tenant_id=p_tenant AND person_key='visitor:'||p_visitor::text AND visitor_id=p_visitor;
  GET DIAGNOSTICS v_updated=ROW_COUNT;
  IF v_updated<>1 THEN RAISE EXCEPTION 'Missing visitor occupancy record';END IF;
  INSERT INTO public.centre_access_events(
    tenant_id,visitor_id,gate_id,direction,decision,security_user_id,occurred_at
  ) VALUES(p_tenant,p_visitor,btrim(p_gate),'out','allowed',v_actor,now());
 END IF;
 RETURN jsonb_build_object('id',v_record.id,'tenant_id',v_record.tenant_id,
   'status',v_record.status,'pass_number',v_record.pass_number);
END;$fn$;
REVOKE ALL ON FUNCTION unipathway_security.checkout_visitor_impl(uuid,uuid,text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION unipathway_security.checkout_visitor_impl(uuid,uuid,text,uuid) TO authenticated;

-- Exposed wrappers are security-invoker only. Private SECURITY DEFINER functions
-- re-check real, centre-scoped database membership and do not accept role claims from the browser.
CREATE OR REPLACE FUNCTION public.unipathway_register_centre_visitor(
 p_tenant uuid,p_name text,p_purpose text,p_gate text,p_id_attested boolean,p_request_id uuid
) RETURNS jsonb LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path=''
AS $fn$ SELECT unipathway_security.register_visitor_impl(p_tenant,p_name,p_purpose,p_gate,p_id_attested,p_request_id) $fn$;
REVOKE ALL ON FUNCTION public.unipathway_register_centre_visitor(uuid,text,text,text,boolean,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.unipathway_register_centre_visitor(uuid,text,text,text,boolean,uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.unipathway_checkout_centre_visitor(
 p_tenant uuid,p_visitor uuid,p_gate text,p_request_id uuid
) RETURNS jsonb LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path=''
AS $fn$ SELECT unipathway_security.checkout_visitor_impl(p_tenant,p_visitor,p_gate,p_request_id) $fn$;
REVOKE ALL ON FUNCTION public.unipathway_checkout_centre_visitor(uuid,uuid,text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.unipathway_checkout_centre_visitor(uuid,uuid,text,uuid) TO authenticated;

-- Forward candidate: install after the physical operations base, in a reviewed transaction.
-- Never control a lock, fire panel or emergency exit from this application.
CREATE TABLE unipathway_site_ops.receipts(tenant_id uuid NOT NULL,request_id uuid NOT NULL,actor_id uuid NOT NULL,action text NOT NULL,digest text NOT NULL,result jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),PRIMARY KEY(tenant_id,request_id));
CREATE TABLE unipathway_site_ops.visitor_signatures(tenant_id uuid NOT NULL,visitor_id uuid PRIMARY KEY REFERENCES public.centre_visitors(id),kind text NOT NULL CHECK(kind IN ('visitor','guest')),host_reference text NOT NULL,typed_name text NOT NULL,notice_version text NOT NULL,attested_by uuid NOT NULL,signed_at timestamptz NOT NULL DEFAULT clock_timestamp());
CREATE TABLE unipathway_site_ops.card_changes(id uuid PRIMARY KEY,tenant_id uuid NOT NULL,credential_id uuid NOT NULL REFERENCES public.centre_access_credentials(id),action text NOT NULL CHECK(action IN ('registered','revoked')),actor_id uuid NOT NULL,note text NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp());
CREATE TABLE unipathway_site_ops.facility_checks(
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL,asset_id uuid NOT NULL,previous_id uuid,
 asset_code text NOT NULL CHECK(length(btrim(asset_code)) BETWEEN 2 AND 80),
 asset_type text NOT NULL CHECK(asset_type IN ('entrance','fire_exit','fire_extinguisher','alarm_call_point','fire_panel','assembly_point','emergency_light','fire_door','first_aid')),
 floor_label text NOT NULL CHECK(length(btrim(floor_label)) BETWEEN 1 AND 100),
 location_label text NOT NULL CHECK(length(btrim(location_label)) BETWEEN 2 AND 200),
 plan_reference text NOT NULL CHECK(length(btrim(plan_reference)) BETWEEN 2 AND 200),
 x integer CHECK(x BETWEEN 0 AND 100),y integer CHECK(y BETWEEN 0 AND 100),
 condition text NOT NULL CHECK(condition IN ('not_checked','observed_ok','attention_required','out_of_service')),
 next_review date,note text NOT NULL CHECK(length(btrim(note)) BETWEEN 5 AND 500),
 recorded_by uuid NOT NULL,recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK((x IS NULL)=(y IS NULL))
);
CREATE INDEX facility_check_history ON unipathway_site_ops.facility_checks(tenant_id,asset_id,recorded_at DESC,id DESC);
ALTER TABLE unipathway_site_ops.gate ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_site_ops.receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_site_ops.visitor_signatures ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_site_ops.card_changes ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_site_ops.facility_checks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA unipathway_site_ops FROM PUBLIC,anon,authenticated;

-- Explicit active centre required; only exact global owner may select a centre beyond their profile.
CREATE OR REPLACE FUNCTION unipathway_security.verified_reader(p_tenant uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $fn$
 SELECT unipathway_identity.session_approved() AND auth.uid() IS NOT NULL AND EXISTS(SELECT 1 FROM unipathway_security.activation_gate a WHERE a.singleton AND a.physical_reads_enabled)
 AND EXISTS(SELECT 1 FROM public.tenants t WHERE t.id=p_tenant AND t.status::text='active')
 AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.user_id=auth.uid())
 AND EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND ((r.tenant_id=p_tenant AND r.role::text IN ('security_officer','centre_director') AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.user_id=auth.uid() AND p.tenant_id=p_tenant)) OR (r.tenant_id IS NULL AND r.role::text='superadmin' AND EXISTS(SELECT 1 FROM unipathway_site_ops.gate g WHERE g.singleton AND g.owner_reads_enabled))))
$fn$;
CREATE FUNCTION unipathway_site_ops.actor(t uuid,kind text,p_write boolean DEFAULT false) RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
BEGIN
 IF NOT unipathway_security.verified_reader(t) OR kind IS NULL OR kind NOT IN ('read','manager','officer') THEN RAISE EXCEPTION 'Verified selected-centre security membership required' USING ERRCODE='42501'; END IF;
 IF kind='manager' AND NOT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND ((r.role::text='centre_director' AND r.tenant_id=t) OR (r.role::text='superadmin' AND r.tenant_id IS NULL))) THEN RAISE EXCEPTION 'Centre director or selected-centre owner required' USING ERRCODE='42501'; END IF;
 IF kind='officer' AND NOT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.tenant_id=t AND r.role::text='security_officer') THEN RAISE EXCEPTION 'Assigned security officer required' USING ERRCODE='42501'; END IF;
 IF p_write AND NOT EXISTS(SELECT 1 FROM unipathway_site_ops.gate g WHERE g.singleton AND g.writes_enabled) THEN RAISE EXCEPTION 'Site operations writes not activated' USING ERRCODE='55000'; END IF;
 RETURN auth.uid();
END $fn$;
CREATE FUNCTION unipathway_site_ops.fingerprint(p jsonb) RETURNS text LANGUAGE sql IMMUTABLE SET search_path='' AS $fn$ SELECT encode(sha256(convert_to(p::text,'UTF8')),'hex') $fn$;
CREATE FUNCTION unipathway_site_ops.prior(t uuid,r uuid,a uuid,k text,h text) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $fn$
DECLARE p unipathway_site_ops.receipts%ROWTYPE;
BEGIN
 IF r IS NULL THEN RAISE EXCEPTION 'Request identity required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('site-request:'||t::text||':'||r::text,0));
 SELECT * INTO p FROM unipathway_site_ops.receipts WHERE tenant_id=t AND request_id=r;
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF ROW(p.actor_id,p.action,p.digest) IS DISTINCT FROM ROW(a,k,h) THEN RAISE EXCEPTION 'Request differs from recorded action'; END IF;
 RETURN p.result;
END $fn$;
CREATE FUNCTION unipathway_site_ops.person_kind(t uuid,u uuid) RETURNS text LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $fn$
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.user_id=u AND p.tenant_id=t) THEN NULL
 WHEN EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=u AND r.tenant_id=t AND r.role::text IN ('centre_director','security_officer','lecturer','office_admin','hr_officer','secretary','admissions_admin','finance_officer','exams_officer','programme_leader','assessor','iqa_officer','welfare_officer','marketing_officer')) THEN 'staff'
 WHEN EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=u AND r.tenant_id=t AND r.role::text='student') AND EXISTS(SELECT 1 FROM public.student_enrolments e WHERE e.tenant_id=t AND e.student_id=u AND e.status='active') THEN 'student' END
$fn$;
CREATE FUNCTION unipathway_site_ops.read_site(t uuid,k text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE actor_id uuid; data jsonb; roster jsonb:='[]'::jsonb; manager boolean; officer boolean;
BEGIN
 actor_id:=unipathway_site_ops.actor(t,'read');
 manager:=EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=actor_id AND ((r.role::text='centre_director' AND r.tenant_id=t) OR (r.role::text='superadmin' AND r.tenant_id IS NULL)));
 officer:=EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=actor_id AND r.tenant_id=t AND r.role::text='security_officer');
 IF k='facilities' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.floor_label,q.asset_code,q.id),'[]'::jsonb) INTO data FROM(
   SELECT DISTINCT ON(asset_id) id,tenant_id,asset_id,asset_code,asset_type,floor_label,location_label,plan_reference,x,y,condition,next_review,note,recorded_by,recorded_at FROM unipathway_site_ops.facility_checks WHERE tenant_id=t ORDER BY asset_id,recorded_at DESC,id DESC LIMIT 501
  ) q;
 ELSIF k='facility_history' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.recorded_at DESC,q.id),'[]'::jsonb) INTO data FROM(
   SELECT id,tenant_id,asset_id,asset_code,asset_type,floor_label,location_label,plan_reference,x,y,condition,next_review,note,recorded_by,recorded_at FROM unipathway_site_ops.facility_checks WHERE tenant_id=t ORDER BY recorded_at DESC,id LIMIT 100
  ) q;
 ELSIF k='card_audit' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.created_at DESC,q.id),'[]'::jsonb) INTO data FROM(
   SELECT h.id,h.tenant_id,h.credential_id,h.action,h.actor_id,h.note,h.created_at FROM unipathway_site_ops.card_changes h WHERE h.tenant_id=t ORDER BY h.created_at DESC,h.id LIMIT 100
  ) q;
 ELSIF k='cards' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.name,q.id),'[]'::jsonb) INTO data FROM(
   SELECT c.id,c.tenant_id,c.holder_user_id,coalesce(nullif(p.full_name,''),'Former holder') AS name,c.holder_type,c.valid_from,c.valid_until,
   CASE WHEN c.status='active' AND (c.valid_until<=now() OR c.valid_from>now()) THEN 'expired' WHEN c.status='active' AND unipathway_site_ops.person_kind(t,c.holder_user_id) IS DISTINCT FROM c.holder_type THEN 'eligibility_review' ELSE c.status END AS status
   FROM public.centre_access_credentials c LEFT JOIN public.profiles p ON p.user_id=c.holder_user_id AND p.tenant_id=c.tenant_id WHERE c.tenant_id=t AND c.credential_type='card' ORDER BY c.id LIMIT 501
  ) q;
  IF manager THEN SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.name,q.id),'[]'::jsonb) INTO roster FROM(
   SELECT p.user_id AS id,p.full_name AS name,unipathway_site_ops.person_kind(t,p.user_id) AS kind FROM public.profiles p WHERE p.tenant_id=t AND p.user_id<>actor_id AND unipathway_site_ops.person_kind(t,p.user_id) IS NOT NULL AND length(btrim(p.full_name)) BETWEEN 1 AND 300 ORDER BY p.user_id LIMIT 501
  ) q; END IF;
 ELSIF k='audit' THEN
  -- Deliberately limited recent audit, never a full export or credential hash.
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.event_at DESC,q.id),'[]'::jsonb) INTO data FROM(
   SELECT e.id,e.tenant_id,e.gate_id AS location,e.direction AS action,e.decision AS outcome,e.security_user_id AS actor_id,e.occurred_at AS event_at,
   coalesce(v.full_name,p.full_name) AS subject_name,CASE WHEN v.id IS NOT NULL THEN 'visitor' WHEN c.id IS NOT NULL THEN c.holder_type ELSE 'unmatched' END AS subject_kind
   FROM public.centre_access_events e LEFT JOIN public.centre_visitors v ON v.id=e.visitor_id AND v.tenant_id=e.tenant_id
   LEFT JOIN public.centre_access_credentials c ON c.id=e.credential_id AND c.tenant_id=e.tenant_id LEFT JOIN public.profiles p ON p.user_id=c.holder_user_id AND p.tenant_id=e.tenant_id
   WHERE e.tenant_id=t ORDER BY e.occurred_at DESC,e.id LIMIT 100
  ) q;
 ELSIF k='visitor_signatures' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.signed_at DESC,q.visitor_id),'[]'::jsonb) INTO data FROM(
   SELECT s.tenant_id,s.visitor_id,s.kind,s.host_reference,s.typed_name,s.notice_version,s.attested_by,s.signed_at,v.pass_number,v.status FROM unipathway_site_ops.visitor_signatures s JOIN public.centre_visitors v ON v.id=s.visitor_id AND v.tenant_id=s.tenant_id WHERE s.tenant_id=t ORDER BY s.signed_at DESC,s.visitor_id LIMIT 100
  ) q;
 ELSIF k='cctv_audit' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.created_at DESC,q.id),'[]'::jsonb) INTO data FROM(
   SELECT a.id,a.tenant_id,a.camera_id,c.name AS camera_name,a.user_id,a.mode,a.created_at FROM public.cctv_access_events a JOIN public.unipathway_cctv_cameras c ON c.id=a.camera_id AND c.tenant_id=a.tenant_id WHERE a.tenant_id=t AND (manager OR a.user_id=actor_id) ORDER BY a.created_at DESC,a.id LIMIT 100
  ) q;
 ELSE RAISE EXCEPTION 'Unknown site dataset'; END IF;
 IF jsonb_array_length(data)>500 OR jsonb_array_length(roster)>500 THEN RAISE EXCEPTION 'Site dataset exceeds bounded report limit'; END IF;
 RETURN jsonb_build_object('tenant_id',t,'kind',k,'rows',data,'roster',roster,'manager',manager,'officer',officer,'writes_enabled',(SELECT writes_enabled FROM unipathway_site_ops.gate WHERE singleton));
END $fn$;
CREATE FUNCTION unipathway_site_ops.signed_visit(t uuid,r uuid,p_name text,p_purpose text,p_gate text,p_kind text,p_host text,p_signature text,p_accept boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE a uuid; h text; old jsonb; result jsonb;
BEGIN
 a:=unipathway_site_ops.actor(t,'officer',true);
 IF NOT unipathway_security.verified_officer(t) OR p_accept IS DISTINCT FROM true OR p_kind IS NULL OR p_kind NOT IN ('visitor','guest') OR length(btrim(coalesce(p_host,''))) NOT BETWEEN 2 AND 120 OR length(btrim(coalesce(p_signature,''))) NOT BETWEEN 2 AND 120 OR lower(btrim(p_signature)) IS DISTINCT FROM lower(btrim(p_name)) THEN RAISE EXCEPTION 'Signed visitor acknowledgement and host required'; END IF;
 h:=unipathway_site_ops.fingerprint(jsonb_build_array(btrim(p_name),btrim(p_purpose),btrim(p_gate),p_kind,btrim(p_host),btrim(p_signature),p_accept));
 old:=unipathway_site_ops.prior(t,r,a,'signed_visit',h);IF old IS NOT NULL THEN RETURN old; END IF;
 IF EXISTS(SELECT 1 FROM unipathway_security.visitor_command_receipts WHERE tenant_id=t AND request_id=r) THEN RAISE EXCEPTION 'Existing legacy visitor request'; END IF;
 result:=unipathway_security.register_visitor_impl(t,p_name,p_purpose,p_gate,true,r);
 INSERT INTO unipathway_site_ops.visitor_signatures VALUES(t,(result->>'id')::uuid,p_kind,btrim(p_host),btrim(p_signature),'reception-acknowledgement-v1',a,clock_timestamp());
 INSERT INTO unipathway_site_ops.receipts(tenant_id,request_id,actor_id,action,digest,result) VALUES(t,r,a,'signed_visit',h,result);
 RETURN result;
END $fn$;
-- Reuse existing atomic visitor checkout. Enforce the new signature path on entry.
REVOKE ALL ON FUNCTION public.unipathway_register_centre_visitor(uuid,text,text,text,boolean,uuid),unipathway_security.register_visitor_impl(uuid,text,text,text,boolean,uuid) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION unipathway_site_ops.register_card(t uuid,r uuid,u uuid,p_ref text,p_until date,p_note text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE a uuid;k text;h text;old jsonb;result jsonb;c uuid;today date;token text;
BEGIN
 a:=unipathway_site_ops.actor(t,'manager',true);today:=(now() AT TIME ZONE 'Asia/Karachi')::date;
 IF u IS NULL OR u=a OR p_ref IS NULL OR p_ref!~'^[A-Za-z0-9_-]{8,100}$' OR p_until IS NULL OR p_until<today OR p_until>today+366 OR length(btrim(coalesce(p_note,''))) NOT BETWEEN 5 AND 500 THEN RAISE EXCEPTION 'Reviewed holder, reader reference, expiry and reason required'; END IF;
 token:=unipathway_site_ops.fingerprint(to_jsonb(p_ref));h:=unipathway_site_ops.fingerprint(jsonb_build_array(u,token,p_until,btrim(p_note)));
 old:=unipathway_site_ops.prior(t,r,a,'register_card',h);IF old IS NOT NULL THEN RETURN old; END IF;
 k:=unipathway_site_ops.person_kind(t,u);IF k IS NULL THEN RAISE EXCEPTION 'Eligible centre holder required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('holder-card:'||t::text||':'||u::text,0));
 IF EXISTS(SELECT 1 FROM public.centre_access_credentials WHERE tenant_id=t AND holder_user_id=u AND credential_type='card' AND status='active' AND (valid_until IS NULL OR valid_until>=now())) THEN RAISE EXCEPTION 'An active card exists; revoke it first'; END IF;
 INSERT INTO public.centre_access_credentials(tenant_id,holder_user_id,holder_type,credential_type,credential_reference_hash,valid_until,status)
 VALUES(t,u,k,'card',token,(p_until+1)::timestamp AT TIME ZONE 'Asia/Karachi','active') RETURNING id INTO c;
 INSERT INTO unipathway_site_ops.card_changes VALUES(r,t,c,'registered',a,btrim(p_note),clock_timestamp());
 result:=jsonb_build_object('tenant_id',t,'id',c,'status','active','holder_user_id',u);
 INSERT INTO unipathway_site_ops.receipts(tenant_id,request_id,actor_id,action,digest,result) VALUES(t,r,a,'register_card',h,result);RETURN result;
END $fn$;
CREATE FUNCTION unipathway_site_ops.revoke_card(t uuid,r uuid,c uuid,p_note text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE a uuid;h text;old jsonb;result jsonb;u uuid;
BEGIN
 a:=unipathway_site_ops.actor(t,'manager',true);IF c IS NULL OR length(btrim(coalesce(p_note,''))) NOT BETWEEN 5 AND 500 THEN RAISE EXCEPTION 'Revocation reason required'; END IF;
 h:=unipathway_site_ops.fingerprint(jsonb_build_array(c,btrim(p_note)));old:=unipathway_site_ops.prior(t,r,a,'revoke_card',h);IF old IS NOT NULL THEN RETURN old; END IF;
 UPDATE public.centre_access_credentials SET status='revoked' WHERE id=c AND tenant_id=t AND credential_type='card' AND holder_user_id<>a AND status<>'revoked' RETURNING holder_user_id INTO u;
 IF NOT FOUND THEN RAISE EXCEPTION 'Eligible card unavailable'; END IF;
 INSERT INTO unipathway_site_ops.card_changes VALUES(r,t,c,'revoked',a,btrim(p_note),clock_timestamp());
 result:=jsonb_build_object('tenant_id',t,'id',c,'status','revoked','holder_user_id',u);
 INSERT INTO unipathway_site_ops.receipts(tenant_id,request_id,actor_id,action,digest,result) VALUES(t,r,a,'revoke_card',h,result);RETURN result;
END $fn$;
CREATE FUNCTION unipathway_site_ops.observe_card(t uuid,r uuid,p_ref text,p_gate text,p_direction text,p_observed boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE a uuid;h text;old jsonb;result jsonb;c public.centre_access_credentials%ROWTYPE;eid uuid;decision text;stamp timestamptz:=clock_timestamp();
BEGIN
 a:=unipathway_site_ops.actor(t,'officer',true);
 IF p_ref IS NULL OR p_ref!~'^[A-Za-z0-9_-]{8,100}$' OR p_direction IS NULL OR p_direction NOT IN ('in','out') OR p_observed IS DISTINCT FROM true OR length(btrim(coalesce(p_gate,''))) NOT BETWEEN 2 AND 80 THEN RAISE EXCEPTION 'Observed crossing, reader reference and gate required'; END IF;
 h:=unipathway_site_ops.fingerprint(jsonb_build_array(unipathway_site_ops.fingerprint(to_jsonb(p_ref)),btrim(p_gate),p_direction,p_observed));old:=unipathway_site_ops.prior(t,r,a,'observe_card',h);IF old IS NOT NULL THEN RETURN old; END IF;
 SELECT * INTO c FROM public.centre_access_credentials WHERE tenant_id=t AND credential_type='card' AND credential_reference_hash=unipathway_site_ops.fingerprint(to_jsonb(p_ref)) FOR SHARE;
 decision:=CASE WHEN c.id IS NOT NULL AND c.status='active' AND c.valid_from<=stamp AND (c.valid_until IS NULL OR c.valid_until>stamp) AND unipathway_site_ops.person_kind(t,c.holder_user_id)=c.holder_type THEN 'allowed' ELSE 'denied' END;
 -- A denial means an unmatched/ineligible record, NEVER a command to block physical egress.
 INSERT INTO public.centre_access_events(tenant_id,credential_id,gate_id,direction,decision,reason,security_user_id,occurred_at,metadata)
 VALUES(t,c.id,btrim(p_gate),p_direction,decision,'Officer-observed card record; no door command',a,stamp,jsonb_build_object('source','manual_card_observation')) RETURNING id INTO eid;
 IF c.id IS NOT NULL AND c.holder_user_id IS NOT NULL AND (decision='allowed' OR p_direction='out') THEN
  INSERT INTO public.centre_occupancy(tenant_id,person_key,person_type,user_id,in_building,last_event_at,last_gate_id)
  VALUES(t,'user:'||c.holder_user_id::text,c.holder_type,c.holder_user_id,p_direction='in',stamp,btrim(p_gate))
  ON CONFLICT(tenant_id,person_key) DO UPDATE SET in_building=excluded.in_building,last_event_at=excluded.last_event_at,last_gate_id=excluded.last_gate_id WHERE centre_occupancy.last_event_at IS NULL OR centre_occupancy.last_event_at<=excluded.last_event_at;
 END IF;
 result:=jsonb_build_object('tenant_id',t,'id',eid,'direction',p_direction,'decision',decision);
 INSERT INTO unipathway_site_ops.receipts(tenant_id,request_id,actor_id,action,digest,result) VALUES(t,r,a,'observe_card',h,result);RETURN result;
END $fn$;
CREATE FUNCTION unipathway_site_ops.facility(t uuid,r uuid,p_asset uuid,p_previous uuid,p_code text,p_type text,p_floor text,p_location text,p_plan text,p_x integer,p_y integer,p_condition text,p_next date,p_note text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE a uuid;h text;old jsonb;result jsonb;last unipathway_site_ops.facility_checks%ROWTYPE;aid uuid;manager boolean;
BEGIN
 a:=unipathway_site_ops.actor(t,'read',true);manager:=EXISTS(SELECT 1 FROM public.user_roles v WHERE v.user_id=a AND ((v.role::text='centre_director' AND v.tenant_id=t) OR (v.role::text='superadmin' AND v.tenant_id IS NULL)));
 IF p_code IS NULL OR p_type IS NULL OR p_floor IS NULL OR p_location IS NULL OR p_plan IS NULL OR p_condition IS NULL OR p_note IS NULL THEN RAISE EXCEPTION 'Surveyed asset details and check note required'; END IF;
 h:=unipathway_site_ops.fingerprint(jsonb_build_array(p_asset,p_previous,btrim(p_code),p_type,btrim(p_floor),btrim(p_location),btrim(p_plan),p_x,p_y,p_condition,p_next,btrim(p_note)));
 old:=unipathway_site_ops.prior(t,r,a,'facility',h);IF old IS NOT NULL THEN RETURN old; END IF;
 aid:=coalesce(p_asset,r);
 PERFORM pg_advisory_xact_lock(hashtextextended('facility-code:'||t::text||':'||lower(btrim(p_code)),0));
 IF EXISTS(SELECT 1 FROM unipathway_site_ops.facility_checks z WHERE z.tenant_id=t AND lower(z.asset_code)=lower(btrim(p_code)) AND z.asset_id<>aid) THEN RAISE EXCEPTION 'Asset reference already registered'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('facility:'||t::text||':'||aid::text,0));
 SELECT * INTO last FROM unipathway_site_ops.facility_checks WHERE tenant_id=t AND asset_id=aid ORDER BY recorded_at DESC,id DESC LIMIT 1;
 IF p_asset IS NULL THEN
  IF NOT manager OR p_previous IS NOT NULL OR last.id IS NOT NULL THEN RAISE EXCEPTION 'Manager required to register surveyed asset'; END IF;
 ELSE
  IF last.id IS NULL OR last.id IS DISTINCT FROM p_previous THEN RAISE EXCEPTION 'Asset changed; reload before checking'; END IF;
  IF NOT manager AND ROW(last.asset_code,last.asset_type,last.floor_label,last.location_label,last.plan_reference,last.x,last.y) IS DISTINCT FROM ROW(btrim(p_code),p_type,btrim(p_floor),btrim(p_location),btrim(p_plan),p_x,p_y) THEN RAISE EXCEPTION 'Only a manager may change surveyed asset location'; END IF;
 END IF;
 INSERT INTO unipathway_site_ops.facility_checks VALUES(r,t,aid,p_previous,btrim(p_code),p_type,btrim(p_floor),btrim(p_location),btrim(p_plan),p_x,p_y,p_condition,p_next,btrim(p_note),a,clock_timestamp());
 result:=jsonb_build_object('tenant_id',t,'id',r,'asset_id',aid,'condition',p_condition);
 INSERT INTO unipathway_site_ops.receipts(tenant_id,request_id,actor_id,action,digest,result) VALUES(t,r,a,'facility',h,result);RETURN result;
END $fn$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA unipathway_site_ops FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION unipathway_site_ops.read_site(uuid,text),unipathway_site_ops.signed_visit(uuid,uuid,text,text,text,text,text,text,boolean),unipathway_site_ops.register_card(uuid,uuid,uuid,text,date,text),unipathway_site_ops.revoke_card(uuid,uuid,uuid,text),unipathway_site_ops.observe_card(uuid,uuid,text,text,text,boolean),unipathway_site_ops.facility(uuid,uuid,uuid,uuid,text,text,text,text,text,integer,integer,text,date,text) TO authenticated;
CREATE FUNCTION public.get_unipathway_site_operations(p_tenant uuid,p_kind text) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $fn$ SELECT unipathway_site_ops.read_site(p_tenant,p_kind) $fn$;
CREATE FUNCTION public.sign_unipathway_visitor(p_tenant uuid,p_request uuid,p_name text,p_purpose text,p_gate text,p_kind text,p_host text,p_signature text,p_accept boolean) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$ SELECT unipathway_site_ops.signed_visit(p_tenant,p_request,p_name,p_purpose,p_gate,p_kind,p_host,p_signature,p_accept) $fn$;
CREATE FUNCTION public.register_unipathway_access_card(p_tenant uuid,p_request uuid,p_holder uuid,p_reference text,p_until date,p_note text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$ SELECT unipathway_site_ops.register_card(p_tenant,p_request,p_holder,p_reference,p_until,p_note) $fn$;
CREATE FUNCTION public.revoke_unipathway_access_card(p_tenant uuid,p_request uuid,p_card uuid,p_note text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$ SELECT unipathway_site_ops.revoke_card(p_tenant,p_request,p_card,p_note) $fn$;
CREATE FUNCTION public.observe_unipathway_access_card(p_tenant uuid,p_request uuid,p_reference text,p_gate text,p_direction text,p_observed boolean) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$ SELECT unipathway_site_ops.observe_card(p_tenant,p_request,p_reference,p_gate,p_direction,p_observed) $fn$;
CREATE FUNCTION public.record_unipathway_facility_check(p_tenant uuid,p_request uuid,p_asset uuid,p_previous uuid,p_code text,p_type text,p_floor text,p_location text,p_plan text,p_x integer,p_y integer,p_condition text,p_next date,p_note text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$ SELECT unipathway_site_ops.facility(p_tenant,p_request,p_asset,p_previous,p_code,p_type,p_floor,p_location,p_plan,p_x,p_y,p_condition,p_next,p_note) $fn$;
REVOKE ALL ON FUNCTION public.get_unipathway_site_operations(uuid,text),public.sign_unipathway_visitor(uuid,uuid,text,text,text,text,text,text,boolean),public.register_unipathway_access_card(uuid,uuid,uuid,text,date,text),public.revoke_unipathway_access_card(uuid,uuid,uuid,text),public.observe_unipathway_access_card(uuid,uuid,text,text,text,boolean),public.record_unipathway_facility_check(uuid,uuid,uuid,uuid,text,text,text,text,text,integer,integer,text,date,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_unipathway_site_operations(uuid,text),public.sign_unipathway_visitor(uuid,uuid,text,text,text,text,text,text,boolean),public.register_unipathway_access_card(uuid,uuid,uuid,text,date,text),public.revoke_unipathway_access_card(uuid,uuid,uuid,text),public.observe_unipathway_access_card(uuid,uuid,text,text,text,boolean),public.record_unipathway_facility_check(uuid,uuid,uuid,uuid,text,text,text,text,text,integer,integer,text,date,text) TO authenticated;
CREATE FUNCTION unipathway_site_ops.owner_centres() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE rows jsonb;
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE OR auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.role::text='superadmin' AND r.tenant_id IS NULL) OR NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.user_id=auth.uid()) THEN RAISE EXCEPTION 'Verified global owner required' USING ERRCODE='42501'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.name,q.id),'[]'::jsonb) INTO rows FROM(SELECT id,name FROM public.tenants WHERE status::text='active' ORDER BY id LIMIT 501) q;
 IF jsonb_array_length(rows)>500 THEN RAISE EXCEPTION 'Centre list exceeds review limit'; END IF;
 RETURN rows;
END $fn$;
REVOKE ALL ON FUNCTION unipathway_site_ops.owner_centres() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION unipathway_site_ops.owner_centres() TO authenticated;
CREATE FUNCTION public.list_unipathway_security_centres() RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $fn$ SELECT unipathway_site_ops.owner_centres() $fn$;
CREATE FUNCTION public.get_unipathway_security_camera_inventory(p_tenant uuid,p_role text) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $fn$ SELECT CASE WHEN unipathway_identity.session_approved() AND EXISTS(SELECT 1 FROM unipathway_security.activation_gate WHERE singleton AND physical_reads_enabled) THEN unipathway_site_ops.camera_inventory(p_tenant,p_role) ELSE '[]'::jsonb END $fn$;
REVOKE ALL ON FUNCTION public.list_unipathway_security_centres(),public.get_unipathway_security_camera_inventory(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.list_unipathway_security_centres(),public.get_unipathway_security_camera_inventory(uuid,text) TO authenticated;
NOTIFY pgrst,'reload schema';

-- Install only after accepted site operations. Recorded roll-call, never a physical safety control.
CREATE SCHEMA unipathway_muster;
REVOKE ALL ON SCHEMA unipathway_muster FROM PUBLIC,anon;
GRANT USAGE ON SCHEMA unipathway_muster TO authenticated;
CREATE TABLE unipathway_muster.gate(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),writes_enabled boolean NOT NULL DEFAULT false);
INSERT INTO unipathway_muster.gate DEFAULT VALUES;
CREATE TABLE unipathway_muster.incidents(
 id uuid PRIMARY KEY REFERENCES public.emergency_muster_events(id),tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 event_type text NOT NULL CHECK(event_type IN ('drill','reported_emergency')),
 incident_reference text NOT NULL CHECK(length(btrim(incident_reference)) BETWEEN 5 AND 200),
 started_by uuid NOT NULL,started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 closed_by uuid,closed_at timestamptz,closure_note text,unresolved_at_close integer,
 CHECK((closed_at IS NULL AND closed_by IS NULL AND closure_note IS NULL AND unresolved_at_close IS NULL) OR
 (closed_at IS NOT NULL AND closed_by IS NOT NULL AND closed_by<>started_by AND length(btrim(closure_note)) BETWEEN 5 AND 500 AND unresolved_at_close>=0))
);
CREATE TABLE unipathway_muster.people(
 id uuid PRIMARY KEY REFERENCES public.emergency_muster_status(id),
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),incident_id uuid NOT NULL REFERENCES unipathway_muster.incidents(id),
 label text NOT NULL CHECK(length(btrim(label)) BETWEEN 1 AND 300),
 person_type text NOT NULL CHECK(person_type IN ('student','staff','contractor','visitor','other')),
 status text NOT NULL DEFAULT 'unaccounted' CHECK(status IN ('unaccounted','safe')),
 revision integer NOT NULL DEFAULT 0 CHECK(revision>=0),
 observed_at timestamptz,observed_by uuid,point text,
 CHECK((revision=0 AND observed_at IS NULL AND observed_by IS NULL AND point IS NULL) OR (revision>0 AND observed_at IS NOT NULL AND observed_by IS NOT NULL)),
 CHECK(status<>'safe' OR length(btrim(point)) BETWEEN 2 AND 160)
);
CREATE TABLE unipathway_muster.audit(
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL,incident_id uuid NOT NULL REFERENCES unipathway_muster.incidents(id),
 person_id uuid REFERENCES unipathway_muster.people(id),
 action text NOT NULL CHECK(action IN ('started','confirmed_safe','corrected_unaccounted','closed')),
 actor_id uuid NOT NULL,note text NOT NULL,recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX muster_people_by_event ON unipathway_muster.people(tenant_id,incident_id,id);
CREATE INDEX muster_audit_by_event ON unipathway_muster.audit(tenant_id,incident_id,recorded_at DESC,id);
ALTER TABLE unipathway_muster.gate ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_muster.incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_muster.people ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_muster.audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA unipathway_muster FROM PUBLIC,anon,authenticated;
CREATE FUNCTION unipathway_muster.actor(t uuid,kind text,writing boolean DEFAULT false) RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE a uuid;
BEGIN
 a:=unipathway_site_ops.actor(t,kind,writing);
 IF writing AND NOT EXISTS(SELECT 1 FROM unipathway_muster.gate WHERE singleton AND writes_enabled) THEN RAISE EXCEPTION 'Muster writes not activated' USING ERRCODE='55000'; END IF;
 RETURN a;
END $fn$;
CREATE FUNCTION unipathway_muster.read_event(t uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE a uuid;e unipathway_muster.incidents%ROWTYPE; n integer; people jsonb:='[]'::jsonb;history jsonb:='[]'::jsonb; audit_rows jsonb:='[]'::jsonb; manager boolean;officer boolean;writable boolean;
BEGIN
 a:=unipathway_muster.actor(t,'read');
 manager:=EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=a AND ((r.role::text='centre_director' AND r.tenant_id=t) OR (r.role::text='superadmin' AND r.tenant_id IS NULL)));
 officer:=EXISTS(SELECT 1 FROM public.profiles p JOIN public.user_roles r ON r.user_id=p.user_id AND r.tenant_id=p.tenant_id WHERE p.user_id=a AND p.tenant_id=t AND r.role::text='security_officer');
 writable:=EXISTS(SELECT 1 FROM unipathway_muster.gate WHERE singleton AND writes_enabled) AND EXISTS(SELECT 1 FROM unipathway_site_ops.gate WHERE singleton AND writes_enabled);
 SELECT count(*) INTO n FROM public.emergency_muster_events v WHERE v.tenant_id=t AND v.status='active';
 IF n>1 THEN RAISE EXCEPTION 'Multiple recorded incidents; reconcile with responsible official'; END IF;
 IF n=1 THEN
  SELECT i.* INTO e FROM unipathway_muster.incidents i JOIN public.emergency_muster_events v ON v.id=i.id AND v.tenant_id=i.tenant_id WHERE i.tenant_id=t AND v.status='active' AND i.closed_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Existing incident is outside witnessed workflow; reconcile'; END IF;
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.label,q.id),'[]'::jsonb) INTO people FROM(
   SELECT p.id,p.tenant_id,p.incident_id,p.label,p.person_type,p.status,p.revision,p.observed_at,p.point FROM unipathway_muster.people p WHERE p.tenant_id=t AND p.incident_id=e.id ORDER BY p.id LIMIT 501
  ) q;
  IF jsonb_array_length(people)>500 THEN RAISE EXCEPTION 'Recorded roll-call exceeds verified review limit'; END IF;
 END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.closed_at DESC,q.id),'[]'::jsonb) INTO history FROM(
  SELECT i.id,i.tenant_id,i.event_type,i.incident_reference,i.started_at,i.closed_at,i.unresolved_at_close,i.closure_note FROM unipathway_muster.incidents i WHERE i.tenant_id=t AND i.closed_at IS NOT NULL ORDER BY i.closed_at DESC,i.id LIMIT 10
 ) q;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.recorded_at DESC,q.id),'[]'::jsonb) INTO audit_rows FROM(
  SELECT h.id,h.tenant_id,h.incident_id,h.person_id,h.action,h.actor_id,h.note,h.recorded_at FROM unipathway_muster.audit h WHERE h.tenant_id=t ORDER BY h.recorded_at DESC,h.id LIMIT 100
 ) q;
 RETURN jsonb_build_object('tenant_id',t,'manager',manager,'officer',officer,'writes_enabled',writable,
 'incident',CASE WHEN e.id IS NULL THEN NULL ELSE jsonb_build_object('id',e.id,'tenant_id',t,'event_type',e.event_type,'incident_reference',e.incident_reference,'started_by',e.started_by,'started_at',e.started_at) END,'people',people,'history',history,'audit',audit_rows);
END $fn$;
CREATE FUNCTION unipathway_muster.start_event(t uuid,r uuid,k text,ref text,reported boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE a uuid;h text;prior jsonb;receipt jsonb;cnt integer;stamp timestamptz:=clock_timestamp();
BEGIN
 a:=unipathway_muster.actor(t,'officer',true);
 IF reported IS DISTINCT FROM true OR k IS NULL OR k NOT IN ('drill','reported_emergency') OR length(btrim(coalesce(ref,''))) NOT BETWEEN 5 AND 200 THEN RAISE EXCEPTION 'Incident type and reference required'; END IF;
 h:=unipathway_site_ops.fingerprint(jsonb_build_array(k,btrim(ref),reported));prior:=unipathway_site_ops.prior(t,r,a,'muster_start',h);IF prior IS NOT NULL THEN RETURN prior;END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('muster-centre:'||t::text,0));
 IF EXISTS(SELECT 1 FROM public.emergency_muster_events WHERE tenant_id=t AND status='active') THEN RAISE EXCEPTION 'An active recorded incident already exists';END IF;
 -- Freeze only the recorded occupancy snapshot. Never assert completeness or trigger an alarm.
 INSERT INTO public.emergency_muster_events(id,tenant_id,event_type,started_by,started_at,status) VALUES(r,t,k,a,stamp,'active');
 INSERT INTO unipathway_muster.incidents(id,tenant_id,event_type,incident_reference,started_by,started_at) VALUES(r,t,k,btrim(ref),a,stamp);
 WITH occupants AS MATERIALIZED(
  SELECT o.person_key,CASE WHEN o.person_type IN ('student','staff','contractor','visitor') THEN o.person_type ELSE 'other' END AS kind,
   left(coalesce(nullif(btrim(v.full_name),''),nullif(btrim(p.full_name),''),'Unmatched recorded occupant'),300) AS label
  FROM public.centre_occupancy o LEFT JOIN public.centre_visitors v ON v.id=o.visitor_id AND v.tenant_id=o.tenant_id
  LEFT JOIN public.profiles p ON p.user_id=o.user_id AND p.tenant_id=o.tenant_id
  WHERE o.tenant_id=t AND o.in_building=true ORDER BY o.person_key LIMIT 501
 ), inserted AS (
  INSERT INTO public.emergency_muster_status(tenant_id,muster_event_id,person_key,person_type,expected_inside,status)
  SELECT t,r,o.person_key,o.kind,true,'unaccounted' FROM occupants o RETURNING id,person_key
 )
 INSERT INTO unipathway_muster.people(id,tenant_id,incident_id,label,person_type) SELECT i.id,t,r,o.label,o.kind FROM inserted i JOIN occupants o ON o.person_key=i.person_key;
 GET DIAGNOSTICS cnt=ROW_COUNT;
 IF cnt>500 THEN RAISE EXCEPTION 'Recorded roll-call exceeds verified review limit; use physical procedure';END IF;
 INSERT INTO unipathway_muster.audit(id,tenant_id,incident_id,action,actor_id,note) VALUES(r,t,r,'started',a,btrim(ref));
 receipt:=jsonb_build_object('id',r,'tenant_id',t,'incident_id',r,'action','started','snapshot_count',cnt);
 INSERT INTO unipathway_site_ops.receipts(tenant_id,request_id,actor_id,action,digest,result) VALUES(t,r,a,'muster_start',h,receipt);
 RETURN receipt;
END $fn$;
CREATE FUNCTION unipathway_muster.observe(t uuid,r uuid,e uuid,p uuid,expected integer,decision text,p_point text,note text,witnessed boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE a uuid;h text;prior jsonb;receipt jsonb;rowdata unipathway_muster.people%ROWTYPE;
BEGIN
 a:=unipathway_muster.actor(t,'officer',true);
 IF e IS NULL OR p IS NULL OR expected IS NULL OR expected<0 OR decision IS NULL OR decision NOT IN ('safe','unaccounted') OR witnessed IS DISTINCT FROM true
 OR length(btrim(coalesce(note,''))) NOT BETWEEN 5 AND 500 OR (decision='safe' AND length(btrim(coalesce(p_point,''))) NOT BETWEEN 2 AND 160) OR (decision='unaccounted' AND p_point IS NOT NULL) THEN RAISE EXCEPTION 'Witnessed roll-call or correction evidence required';END IF;
 h:=unipathway_site_ops.fingerprint(jsonb_build_array(e,p,expected,decision,btrim(p_point),btrim(note),witnessed));prior:=unipathway_site_ops.prior(t,r,a,'muster_observe',h);IF prior IS NOT NULL THEN RETURN prior;END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('muster-centre:'||t::text,0));
 IF NOT EXISTS(SELECT 1 FROM unipathway_muster.incidents i JOIN public.emergency_muster_events v ON v.id=i.id AND v.tenant_id=i.tenant_id WHERE i.id=e AND i.tenant_id=t AND i.closed_at IS NULL AND v.status='active') THEN RAISE EXCEPTION 'Active witnessed incident required';END IF;
 UPDATE unipathway_muster.people SET status=decision,revision=revision+1,observed_at=clock_timestamp(),observed_by=a,point=btrim(p_point)
 WHERE id=p AND tenant_id=t AND incident_id=e AND revision=expected AND status<>decision AND label<>'Unmatched recorded occupant' RETURNING * INTO rowdata;
 IF NOT FOUND THEN RAISE EXCEPTION 'Roll-call record changed or already marked; refresh';END IF;
 UPDATE public.emergency_muster_status SET status=decision,confirmed_by=a,confirmed_at=rowdata.observed_at,muster_point=rowdata.point WHERE id=p AND tenant_id=t AND muster_event_id=e;
 IF NOT FOUND THEN RAISE EXCEPTION 'Underlying muster record missing';END IF;
 INSERT INTO unipathway_muster.audit(id,tenant_id,incident_id,person_id,action,actor_id,note) VALUES(r,t,e,p,CASE WHEN decision='safe' THEN 'confirmed_safe' ELSE 'corrected_unaccounted' END,a,btrim(note));
 receipt:=jsonb_build_object('id',r,'tenant_id',t,'incident_id',e,'person_id',p,'status',decision,'revision',rowdata.revision);
 INSERT INTO unipathway_site_ops.receipts(tenant_id,request_id,actor_id,action,digest,result) VALUES(t,r,a,'muster_observe',h,receipt);RETURN receipt;
END $fn$;
CREATE FUNCTION unipathway_muster.close_event(t uuid,r uuid,e uuid,expected_unresolved integer,note text,authorised boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE a uuid;h text;prior jsonb;receipt jsonb;cnt integer;stamp timestamptz:=clock_timestamp();
BEGIN
 a:=unipathway_muster.actor(t,'manager',true);
 IF e IS NULL OR expected_unresolved IS NULL OR expected_unresolved<0 OR authorised IS DISTINCT FROM true OR length(btrim(coalesce(note,''))) NOT BETWEEN 5 AND 500 THEN RAISE EXCEPTION 'Independent incident closure reference required';END IF;
 h:=unipathway_site_ops.fingerprint(jsonb_build_array(e,expected_unresolved,btrim(note),authorised));prior:=unipathway_site_ops.prior(t,r,a,'muster_close',h);IF prior IS NOT NULL THEN RETURN prior;END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('muster-centre:'||t::text,0));
 SELECT count(*) INTO cnt FROM unipathway_muster.people WHERE tenant_id=t AND incident_id=e AND status<>'safe';
 IF cnt<>expected_unresolved THEN RAISE EXCEPTION 'Recorded accountability changed; refresh';END IF;
 UPDATE unipathway_muster.incidents SET closed_by=a,closed_at=stamp,closure_note=btrim(note),unresolved_at_close=cnt WHERE id=e AND tenant_id=t AND closed_at IS NULL AND started_by<>a;
 IF NOT FOUND THEN RAISE EXCEPTION 'Independent centre leadership closure required';END IF;
 UPDATE public.emergency_muster_events SET status='closed',ended_at=stamp WHERE id=e AND tenant_id=t AND status='active';
 IF NOT FOUND THEN RAISE EXCEPTION 'Underlying active incident missing';END IF;
 INSERT INTO unipathway_muster.audit(id,tenant_id,incident_id,action,actor_id,note) VALUES(r,t,e,'closed',a,btrim(note));
 receipt:=jsonb_build_object('id',r,'tenant_id',t,'incident_id',e,'action','closed','unresolved_at_close',cnt);
 INSERT INTO unipathway_site_ops.receipts(tenant_id,request_id,actor_id,action,digest,result) VALUES(t,r,a,'muster_close',h,receipt);RETURN receipt;
END $fn$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA unipathway_muster FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION unipathway_muster.read_event(uuid),unipathway_muster.start_event(uuid,uuid,text,text,boolean),unipathway_muster.observe(uuid,uuid,uuid,uuid,integer,text,text,text,boolean),unipathway_muster.close_event(uuid,uuid,uuid,integer,text,boolean) TO authenticated;
CREATE FUNCTION public.get_unipathway_witnessed_muster(p_tenant uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $fn$ SELECT unipathway_muster.read_event(p_tenant) $fn$;
CREATE FUNCTION public.start_unipathway_witnessed_muster(p_tenant uuid,p_request uuid,p_kind text,p_reference text,p_reported boolean) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$ SELECT unipathway_muster.start_event(p_tenant,p_request,p_kind,p_reference,p_reported) $fn$;
CREATE FUNCTION public.observe_unipathway_witnessed_muster(p_tenant uuid,p_request uuid,p_event uuid,p_person uuid,p_revision integer,p_status text,p_point text,p_note text,p_witnessed boolean) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$ SELECT unipathway_muster.observe(p_tenant,p_request,p_event,p_person,p_revision,p_status,p_point,p_note,p_witnessed) $fn$;
CREATE FUNCTION public.close_unipathway_witnessed_muster(p_tenant uuid,p_request uuid,p_event uuid,p_unresolved integer,p_note text,p_authorised boolean) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$ SELECT unipathway_muster.close_event(p_tenant,p_request,p_event,p_unresolved,p_note,p_authorised) $fn$;
REVOKE ALL ON FUNCTION public.get_unipathway_witnessed_muster(uuid),public.start_unipathway_witnessed_muster(uuid,uuid,text,text,boolean),public.observe_unipathway_witnessed_muster(uuid,uuid,uuid,uuid,integer,text,text,text,boolean),public.close_unipathway_witnessed_muster(uuid,uuid,uuid,integer,text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_unipathway_witnessed_muster(uuid),public.start_unipathway_witnessed_muster(uuid,uuid,text,text,boolean),public.observe_unipathway_witnessed_muster(uuid,uuid,uuid,uuid,integer,text,text,text,boolean),public.close_unipathway_witnessed_muster(uuid,uuid,uuid,integer,text,boolean) TO authenticated;
NOTIFY pgrst,'reload schema';
-- Reviewed forward patch; do not auto-apply. Requires physical-security operations patch.
-- Verify target UniPathway project, backup, schema and two-centre acceptance before activation.
CREATE TABLE unipathway_security.facilities_activation(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 enabled boolean NOT NULL DEFAULT false
);
INSERT INTO unipathway_security.facilities_activation(singleton) VALUES(true);
ALTER TABLE unipathway_security.facilities_activation ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON unipathway_security.facilities_activation FROM PUBLIC,anon,authenticated;

CREATE FUNCTION unipathway_security.facilities_reader(p_tenant uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
 SELECT unipathway_security.verified_reader(p_tenant)
 AND EXISTS(SELECT 1 FROM unipathway_security.facilities_activation WHERE singleton AND enabled)
$fn$;
REVOKE ALL ON FUNCTION unipathway_security.facilities_reader(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION unipathway_security.facilities_reader(uuid) TO authenticated;

CREATE FUNCTION unipathway_security.facilities_writer(p_tenant uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
 SELECT unipathway_security.facilities_reader(p_tenant)
 AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=(SELECT auth.uid()) AND tenant_id=p_tenant AND role::text='centre_director')
$fn$;
REVOKE ALL ON FUNCTION unipathway_security.facilities_writer(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION unipathway_security.facilities_writer(uuid) TO authenticated;

CREATE TABLE public.unipathway_facilities_assets(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 category text NOT NULL CHECK(category IN ('fire_alarm','extinguisher','emergency_exit','emergency_lighting','signage','evacuation_plan','ups','solar','access_control','security_post')),
 asset_code text NOT NULL CHECK(asset_code=btrim(asset_code) AND length(asset_code) BETWEEN 1 AND 80),
 location text NOT NULL CHECK(length(btrim(location)) BETWEEN 1 AND 160),
 planned_inspection_date date NOT NULL,
 created_by uuid NOT NULL DEFAULT auth.uid() CHECK(created_by IS NOT NULL),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tenant_id,id)
);
CREATE UNIQUE INDEX facilities_asset_code_per_centre ON public.unipathway_facilities_assets(tenant_id,lower(asset_code));
ALTER TABLE public.unipathway_facilities_assets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.unipathway_facilities_assets FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.unipathway_facilities_assets TO authenticated;
GRANT INSERT(tenant_id,category,asset_code,location,planned_inspection_date) ON public.unipathway_facilities_assets TO authenticated;
CREATE POLICY facilities_assets_read ON public.unipathway_facilities_assets FOR SELECT TO authenticated
 USING(unipathway_security.facilities_reader(tenant_id));
CREATE POLICY facilities_assets_register ON public.unipathway_facilities_assets FOR INSERT TO authenticated
 WITH CHECK(unipathway_security.facilities_writer(tenant_id) AND created_by=(SELECT auth.uid()));

CREATE TABLE public.unipathway_facilities_inspections(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tenant_id uuid NOT NULL,
 asset_id uuid NOT NULL,
 inspected_on date NOT NULL,
 outcome text NOT NULL CHECK(outcome IN ('satisfactory','defect','not_verified')),
 notes text NOT NULL CHECK(length(btrim(notes)) BETWEEN 1 AND 2000),
 next_due_date date CHECK(next_due_date IS NULL OR next_due_date>=inspected_on),
 recorded_by uuid NOT NULL DEFAULT auth.uid(),
 recorded_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(tenant_id,asset_id) REFERENCES public.unipathway_facilities_assets(tenant_id,id)
);
CREATE INDEX facilities_inspections_asset_history ON public.unipathway_facilities_inspections(tenant_id,asset_id,recorded_at DESC);
ALTER TABLE public.unipathway_facilities_inspections ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.unipathway_facilities_inspections FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.unipathway_facilities_inspections TO authenticated;
GRANT INSERT(tenant_id,asset_id,inspected_on,outcome,notes,next_due_date) ON public.unipathway_facilities_inspections TO authenticated;
CREATE POLICY facilities_inspections_read ON public.unipathway_facilities_inspections FOR SELECT TO authenticated
 USING(unipathway_security.facilities_reader(tenant_id));
CREATE POLICY facilities_inspections_record ON public.unipathway_facilities_inspections FOR INSERT TO authenticated
 WITH CHECK(unipathway_security.facilities_writer(tenant_id) AND recorded_by=(SELECT auth.uid()) AND inspected_on<=(now() AT TIME ZONE 'Asia/Karachi')::date);
-- No client update or delete grants. Inspection history is append-only.
-- Apply only after the reviewed facilities register forward patch.
-- No activation, credentials or synthetic records.
CREATE FUNCTION public.get_unipathway_facilities_register(p_tenant uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=''
AS $fn$
DECLARE assets jsonb; inspections jsonb;
BEGIN
 IF NOT unipathway_security.facilities_reader(p_tenant) THEN
  RAISE EXCEPTION 'Verified active centre facilities reader required' USING ERRCODE='42501';
 END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.asset_code,r.id),'[]'::jsonb)
 INTO assets FROM (
  SELECT id,tenant_id,category,asset_code,location,planned_inspection_date
  FROM public.unipathway_facilities_assets WHERE tenant_id=p_tenant
  ORDER BY asset_code,id LIMIT 501
 ) r;
 SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.inspected_on DESC,r.recorded_at DESC,r.id),'[]'::jsonb)
 INTO inspections FROM (
  SELECT id,tenant_id,asset_id,inspected_on,outcome,notes,next_due_date,recorded_at
  FROM public.unipathway_facilities_inspections WHERE tenant_id=p_tenant
  ORDER BY inspected_on DESC,recorded_at DESC,id LIMIT 1001
 ) r;
 IF jsonb_array_length(assets)>500 OR jsonb_array_length(inspections)>1000 THEN
  RAISE EXCEPTION 'Facilities register exceeds snapshot limit; use a verified server report';
 END IF;
 RETURN jsonb_build_object('assets',assets,'inspections',inspections);
END;
$fn$;
REVOKE ALL ON FUNCTION public.get_unipathway_facilities_register(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_unipathway_facilities_register(uuid) TO authenticated;
-- Reviewed forward patch, not an automatic migration. Apply after both facilities patches.
-- No live activation, credentials or fixture rows.
CREATE TABLE unipathway_security.facilities_write_activation(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 enabled boolean NOT NULL DEFAULT false
);
INSERT INTO unipathway_security.facilities_write_activation(singleton) VALUES(true);
ALTER TABLE unipathway_security.facilities_write_activation ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON unipathway_security.facilities_write_activation FROM PUBLIC,anon,authenticated;

CREATE TABLE unipathway_security.facilities_command_receipts(
 tenant_id uuid NOT NULL,
 request_id uuid NOT NULL,
 actor_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('asset','inspection')),
 record_id uuid NOT NULL,
 payload jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,request_id)
);
ALTER TABLE unipathway_security.facilities_command_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON unipathway_security.facilities_command_receipts FROM PUBLIC,anon,authenticated;

-- Replace the predecessor's direct INSERT path; authenticated reads are unchanged.
REVOKE INSERT(tenant_id,category,asset_code,location,planned_inspection_date) ON public.unipathway_facilities_assets FROM authenticated;
REVOKE INSERT(tenant_id,asset_id,inspected_on,outcome,notes,next_due_date) ON public.unipathway_facilities_inspections FROM authenticated;
DROP POLICY facilities_assets_register ON public.unipathway_facilities_assets;
DROP POLICY facilities_inspections_record ON public.unipathway_facilities_inspections;

CREATE FUNCTION unipathway_security.facilities_record_impl(p_tenant uuid,p_request_id uuid,p_kind text,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE v_actor uuid:=(SELECT auth.uid()); v_id uuid; v_old record;
 v_code text; v_location text; v_category text; v_date date; v_next date;
 v_asset uuid; v_outcome text; v_notes text; v_normal jsonb;
BEGIN
 IF v_actor IS NULL OR NOT coalesce(unipathway_security.facilities_writer(p_tenant),false)
 OR NOT EXISTS(SELECT 1 FROM unipathway_security.facilities_write_activation WHERE singleton AND enabled)
 THEN RAISE EXCEPTION 'Verified facilities writer and write gate required' USING ERRCODE='42501';END IF;
 IF p_request_id IS NULL OR p_kind IS NULL OR p_kind NOT IN ('asset','inspection')
 OR p_payload IS NULL OR jsonb_typeof(p_payload)<>'object' OR length(p_payload::text)>12000
 THEN RAISE EXCEPTION 'Invalid facilities command' USING ERRCODE='22023';END IF;
 -- Serialize commands per centre, including capacity checks and same-request replay.
 PERFORM 1 FROM public.tenants WHERE id=p_tenant AND status::text='active' FOR UPDATE;
 IF NOT FOUND OR NOT coalesce(unipathway_security.facilities_writer(p_tenant),false)
 OR NOT EXISTS(SELECT 1 FROM unipathway_security.facilities_write_activation WHERE singleton AND enabled)
 THEN RAISE EXCEPTION 'Active facilities writer required' USING ERRCODE='42501';END IF;
 IF p_kind='asset' THEN
  IF NOT (p_payload ?& ARRAY['category','asset_code','location','planned_inspection_date'])
  OR (SELECT count(*) FROM jsonb_object_keys(p_payload))<>4
  OR EXISTS(SELECT 1 FROM jsonb_each(p_payload) AS entry WHERE jsonb_typeof(entry.value)<>'string')
  THEN RAISE EXCEPTION 'Invalid asset fields' USING ERRCODE='22023';END IF;
  v_category:=p_payload->>'category';v_code:=btrim(p_payload->>'asset_code');v_location:=btrim(p_payload->>'location');
  IF v_category NOT IN ('fire_alarm','extinguisher','emergency_exit','emergency_lighting','signage','evacuation_plan','ups','solar','access_control','security_post')
  OR length(v_code) NOT BETWEEN 1 AND 80 OR length(v_location) NOT BETWEEN 1 AND 160
  OR (p_payload->>'planned_inspection_date') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
  THEN RAISE EXCEPTION 'Invalid asset details' USING ERRCODE='22023';END IF;
  v_date:=(p_payload->>'planned_inspection_date')::date;
  IF to_char(v_date,'YYYY-MM-DD')<>p_payload->>'planned_inspection_date' THEN RAISE EXCEPTION 'Invalid planning date' USING ERRCODE='22023';END IF;
  v_normal:=jsonb_build_object('category',v_category,'asset_code',v_code,'location',v_location,'planned_inspection_date',v_date);
 ELSE
  IF NOT (p_payload ?& ARRAY['asset_id','inspected_on','outcome','notes','next_due_date'])
  OR (SELECT count(*) FROM jsonb_object_keys(p_payload))<>5
  OR EXISTS(SELECT 1 FROM jsonb_each(p_payload) AS entry WHERE
    (entry.key<>'next_due_date' AND jsonb_typeof(entry.value)<>'string')
    OR (entry.key='next_due_date' AND jsonb_typeof(entry.value) NOT IN ('string','null')))
  THEN RAISE EXCEPTION 'Invalid inspection fields' USING ERRCODE='22023';END IF;
  v_asset:=(p_payload->>'asset_id')::uuid;v_outcome:=p_payload->>'outcome';v_notes:=btrim(p_payload->>'notes');
  IF v_outcome NOT IN ('satisfactory','defect','not_verified') OR length(v_notes) NOT BETWEEN 1 AND 2000
  OR (p_payload->>'inspected_on') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
  OR ((p_payload->>'next_due_date') IS NOT NULL AND (p_payload->>'next_due_date') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
  THEN RAISE EXCEPTION 'Invalid inspection details' USING ERRCODE='22023';END IF;
  v_date:=(p_payload->>'inspected_on')::date;v_next:=(p_payload->>'next_due_date')::date;
  IF to_char(v_date,'YYYY-MM-DD')<>p_payload->>'inspected_on'
  OR (v_next IS NOT NULL AND to_char(v_next,'YYYY-MM-DD')<>p_payload->>'next_due_date')
  OR v_date>(now() AT TIME ZONE 'Asia/Karachi')::date OR (v_next IS NOT NULL AND v_next<v_date)
  THEN RAISE EXCEPTION 'Invalid inspection date' USING ERRCODE='22023';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.unipathway_facilities_assets WHERE tenant_id=p_tenant AND id=v_asset)
  THEN RAISE EXCEPTION 'Asset not available in this centre' USING ERRCODE='42501';END IF;
  v_normal:=jsonb_build_object('asset_id',v_asset,'inspected_on',v_date,'outcome',v_outcome,'notes',v_notes,'next_due_date',v_next);
 END IF;
 SELECT actor_id,kind,record_id,payload INTO v_old FROM unipathway_security.facilities_command_receipts WHERE tenant_id=p_tenant AND request_id=p_request_id;
 IF FOUND THEN
  IF v_old.actor_id IS DISTINCT FROM v_actor OR v_old.kind IS DISTINCT FROM p_kind OR v_old.payload IS DISTINCT FROM v_normal
  THEN RAISE EXCEPTION 'Request identifier already used for different details' USING ERRCODE='22023';END IF;
  v_id:=v_old.record_id;
 ELSE
  IF p_kind='asset' THEN
   IF (SELECT count(*) FROM public.unipathway_facilities_assets WHERE tenant_id=p_tenant)>=500
   THEN RAISE EXCEPTION 'Facilities asset snapshot capacity reached' USING ERRCODE='22023';END IF;
   INSERT INTO public.unipathway_facilities_assets(tenant_id,category,asset_code,location,planned_inspection_date,created_by)
   VALUES(p_tenant,v_category,v_code,v_location,v_date,v_actor) RETURNING id INTO v_id;
  ELSE
   IF (SELECT count(*) FROM public.unipathway_facilities_inspections WHERE tenant_id=p_tenant)>=1000
   THEN RAISE EXCEPTION 'Facilities inspection snapshot capacity reached' USING ERRCODE='22023';END IF;
   INSERT INTO public.unipathway_facilities_inspections(tenant_id,asset_id,inspected_on,outcome,notes,next_due_date,recorded_by)
   VALUES(p_tenant,v_asset,v_date,v_outcome,v_notes,v_next,v_actor) RETURNING id INTO v_id;
  END IF;
  INSERT INTO unipathway_security.facilities_command_receipts(tenant_id,request_id,actor_id,kind,record_id,payload)
  VALUES(p_tenant,p_request_id,v_actor,p_kind,v_id,v_normal);
 END IF;
 RETURN jsonb_build_object('id',v_id,'tenant_id',p_tenant,'kind',p_kind,'request_id',p_request_id);
END;
$fn$;
REVOKE ALL ON FUNCTION unipathway_security.facilities_record_impl(uuid,uuid,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION unipathway_security.facilities_record_impl(uuid,uuid,text,jsonb) TO authenticated;
CREATE FUNCTION public.unipathway_record_facilities_item(p_tenant uuid,p_request_id uuid,p_kind text,p_payload jsonb)
RETURNS jsonb LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path=''
AS $fn$ SELECT unipathway_security.facilities_record_impl(p_tenant,p_request_id,p_kind,p_payload) $fn$;
REVOKE ALL ON FUNCTION public.unipathway_record_facilities_item(uuid,uuid,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.unipathway_record_facilities_item(uuid,uuid,text,jsonb) TO authenticated;
-- Fourth facilities forward patch; requires the three reviewed register patches.
-- Default off. Never apply to unrelated projects. No live activation or seeded records.
CREATE TABLE unipathway_security.facilities_followup_activation(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 enabled boolean NOT NULL DEFAULT false
);
INSERT INTO unipathway_security.facilities_followup_activation(singleton) VALUES(true);
CREATE TABLE unipathway_security.facilities_followups(
 tenant_id uuid NOT NULL,
 id uuid NOT NULL,
 asset_id uuid NOT NULL,
 inspection_id uuid NOT NULL REFERENCES public.unipathway_facilities_inspections(id),
 task text NOT NULL CHECK(length(btrim(task)) BETWEEN 1 AND 1000),
 team text NOT NULL CHECK(team IN ('facilities','centre_management','security','maintenance_contractor')),
 target_date date NOT NULL,
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id),
 FOREIGN KEY(tenant_id,asset_id) REFERENCES public.unipathway_facilities_assets(tenant_id,id)
);
CREATE TABLE unipathway_security.facilities_followup_resolutions(
 tenant_id uuid NOT NULL,
 action_id uuid NOT NULL,
 request_id uuid NOT NULL,
 evidence text NOT NULL CHECK(length(btrim(evidence)) BETWEEN 1 AND 2000),
 recorded_by uuid NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,action_id),
 UNIQUE(tenant_id,request_id),
 FOREIGN KEY(tenant_id,action_id) REFERENCES unipathway_security.facilities_followups(tenant_id,id)
);
ALTER TABLE unipathway_security.facilities_followup_activation ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_security.facilities_followups ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_security.facilities_followup_resolutions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON unipathway_security.facilities_followup_activation,unipathway_security.facilities_followups,unipathway_security.facilities_followup_resolutions FROM PUBLIC,anon,authenticated;

CREATE FUNCTION unipathway_security.facilities_followup_reader(p_tenant uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $fn$ SELECT coalesce(unipathway_security.facilities_reader(p_tenant),false)
 AND EXISTS(SELECT 1 FROM unipathway_security.facilities_followup_activation WHERE singleton AND enabled) $fn$;
REVOKE ALL ON FUNCTION unipathway_security.facilities_followup_reader(uuid) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION unipathway_security.facilities_followups_read_impl(p_tenant uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE v_rows jsonb;
BEGIN
 IF (SELECT auth.uid()) IS NULL OR NOT unipathway_security.facilities_followup_reader(p_tenant)
 THEN RAISE EXCEPTION 'Verified centre follow-up access required' USING ERRCODE='42501'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.target_date,r.id),'[]'::jsonb) INTO v_rows FROM (
 SELECT f.id,f.tenant_id,f.asset_id,f.inspection_id,f.task,f.team,f.target_date,f.created_at,
 c.evidence AS resolution_evidence,c.recorded_at AS resolved_at
 FROM unipathway_security.facilities_followups f
 LEFT JOIN unipathway_security.facilities_followup_resolutions c ON c.tenant_id=f.tenant_id AND c.action_id=f.id
 WHERE f.tenant_id=p_tenant ORDER BY f.target_date,f.id LIMIT 501
 ) r;
 IF jsonb_array_length(v_rows)>500 THEN RAISE EXCEPTION 'Follow-up register exceeds verified snapshot capacity'; END IF;
 RETURN v_rows;
END;
$fn$;
REVOKE ALL ON FUNCTION unipathway_security.facilities_followups_read_impl(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION unipathway_security.facilities_followups_read_impl(uuid) TO authenticated;
CREATE FUNCTION public.get_unipathway_facilities_followups(p_tenant uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=''
AS $fn$ SELECT unipathway_security.facilities_followups_read_impl(p_tenant) $fn$;
REVOKE ALL ON FUNCTION public.get_unipathway_facilities_followups(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_unipathway_facilities_followups(uuid) TO authenticated;

CREATE FUNCTION unipathway_security.facilities_followup_write_impl(p_tenant uuid,p_request uuid,p_kind text,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE actor uuid:=(SELECT auth.uid()); v_asset uuid; v_inspection uuid; v_action uuid; v_team text; v_task text; v_due date; v_evidence text; prior record;
BEGIN
 IF actor IS NULL OR NOT unipathway_security.facilities_followup_reader(p_tenant)
 OR NOT coalesce(unipathway_security.facilities_writer(p_tenant),false)
 OR NOT EXISTS(SELECT 1 FROM unipathway_security.facilities_write_activation WHERE singleton AND enabled)
 THEN RAISE EXCEPTION 'Verified director and follow-up write gates required' USING ERRCODE='42501'; END IF;
 IF p_request IS NULL OR p_kind IS NULL OR p_kind NOT IN ('open','resolve') OR p_payload IS NULL
 OR jsonb_typeof(p_payload)<>'object' OR length(p_payload::text)>12000
 THEN RAISE EXCEPTION 'Invalid follow-up command' USING ERRCODE='22023'; END IF;
 PERFORM 1 FROM public.tenants WHERE id=p_tenant AND status::text='active' FOR UPDATE;
 IF NOT FOUND OR NOT unipathway_security.facilities_followup_reader(p_tenant)
 OR NOT coalesce(unipathway_security.facilities_writer(p_tenant),false)
 OR NOT EXISTS(SELECT 1 FROM unipathway_security.facilities_write_activation WHERE singleton AND enabled)
 THEN RAISE EXCEPTION 'Active director and gates required' USING ERRCODE='42501'; END IF;
 IF p_kind='open' THEN
  IF NOT (p_payload ?& ARRAY['asset_id','inspection_id','task','team','target_date'])
  OR (SELECT count(*) FROM jsonb_object_keys(p_payload))<>5
  OR EXISTS(SELECT 1 FROM jsonb_each(p_payload) AS e WHERE jsonb_typeof(e.value)<>'string')
  THEN RAISE EXCEPTION 'Invalid follow-up fields' USING ERRCODE='22023'; END IF;
  v_asset:=(p_payload->>'asset_id')::uuid;v_inspection:=(p_payload->>'inspection_id')::uuid;
  v_task:=btrim(p_payload->>'task');v_team:=p_payload->>'team';
  IF length(v_task) NOT BETWEEN 1 AND 1000 OR v_team NOT IN ('facilities','centre_management','security','maintenance_contractor')
  OR (p_payload->>'target_date') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
  THEN RAISE EXCEPTION 'Invalid follow-up details' USING ERRCODE='22023'; END IF;
  v_due:=(p_payload->>'target_date')::date;
  IF to_char(v_due,'YYYY-MM-DD')<>p_payload->>'target_date' THEN RAISE EXCEPTION 'Invalid target date' USING ERRCODE='22023'; END IF;
  SELECT * INTO prior FROM unipathway_security.facilities_followups WHERE tenant_id=p_tenant AND id=p_request;
  IF FOUND THEN
   IF prior.created_by IS DISTINCT FROM actor OR prior.asset_id IS DISTINCT FROM v_asset OR prior.inspection_id IS DISTINCT FROM v_inspection
   OR prior.task IS DISTINCT FROM v_task OR prior.team IS DISTINCT FROM v_team OR prior.target_date IS DISTINCT FROM v_due
   THEN RAISE EXCEPTION 'Request identifier already used' USING ERRCODE='22023'; END IF;
  ELSE
   IF NOT EXISTS(SELECT 1 FROM public.unipathway_facilities_inspections WHERE tenant_id=p_tenant AND asset_id=v_asset AND id=v_inspection AND outcome IN ('defect','not_verified'))
   THEN RAISE EXCEPTION 'Eligible centre inspection required' USING ERRCODE='42501'; END IF;
   IF v_due<(now() AT TIME ZONE 'Asia/Karachi')::date THEN RAISE EXCEPTION 'Target date must be today or later' USING ERRCODE='22023'; END IF;
   IF (SELECT count(*) FROM unipathway_security.facilities_followups WHERE tenant_id=p_tenant)>=500
   THEN RAISE EXCEPTION 'Follow-up capacity reached' USING ERRCODE='22023'; END IF;
   IF EXISTS(SELECT 1 FROM unipathway_security.facilities_followups f LEFT JOIN unipathway_security.facilities_followup_resolutions c ON c.tenant_id=f.tenant_id AND c.action_id=f.id WHERE f.tenant_id=p_tenant AND f.inspection_id=v_inspection AND c.action_id IS NULL)
   THEN RAISE EXCEPTION 'An open follow-up already exists for this inspection' USING ERRCODE='22023'; END IF;
   INSERT INTO unipathway_security.facilities_followups(tenant_id,id,asset_id,inspection_id,task,team,target_date,created_by)
   VALUES(p_tenant,p_request,v_asset,v_inspection,v_task,v_team,v_due,actor);
  END IF;
  v_action:=p_request;
 ELSE
  IF NOT (p_payload ?& ARRAY['action_id','evidence']) OR (SELECT count(*) FROM jsonb_object_keys(p_payload))<>2
  OR EXISTS(SELECT 1 FROM jsonb_each(p_payload) AS e WHERE jsonb_typeof(e.value)<>'string')
  THEN RAISE EXCEPTION 'Invalid resolution fields' USING ERRCODE='22023'; END IF;
  v_action:=(p_payload->>'action_id')::uuid;v_evidence:=btrim(p_payload->>'evidence');
  IF length(v_evidence) NOT BETWEEN 1 AND 2000 THEN RAISE EXCEPTION 'Resolution evidence required' USING ERRCODE='22023'; END IF;
  IF NOT EXISTS(SELECT 1 FROM unipathway_security.facilities_followups WHERE tenant_id=p_tenant AND id=v_action)
  THEN RAISE EXCEPTION 'Centre follow-up not available' USING ERRCODE='42501'; END IF;
  SELECT * INTO prior FROM unipathway_security.facilities_followup_resolutions WHERE tenant_id=p_tenant AND request_id=p_request;
  IF FOUND THEN
   IF prior.action_id IS DISTINCT FROM v_action OR prior.recorded_by IS DISTINCT FROM actor OR prior.evidence IS DISTINCT FROM v_evidence
   THEN RAISE EXCEPTION 'Request identifier already used' USING ERRCODE='22023'; END IF;
  ELSE
   IF EXISTS(SELECT 1 FROM unipathway_security.facilities_followup_resolutions WHERE tenant_id=p_tenant AND action_id=v_action)
   THEN RAISE EXCEPTION 'Follow-up already has recorded resolution' USING ERRCODE='22023'; END IF;
   INSERT INTO unipathway_security.facilities_followup_resolutions(tenant_id,action_id,request_id,evidence,recorded_by)
   VALUES(p_tenant,v_action,p_request,v_evidence,actor);
  END IF;
 END IF;
 RETURN jsonb_build_object('tenant_id',p_tenant,'request_id',p_request,'action_id',v_action,'kind',p_kind);
END;
$fn$;
REVOKE ALL ON FUNCTION unipathway_security.facilities_followup_write_impl(uuid,uuid,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION unipathway_security.facilities_followup_write_impl(uuid,uuid,text,jsonb) TO authenticated;
CREATE FUNCTION public.unipathway_record_facilities_followup(p_tenant uuid,p_request uuid,p_kind text,p_payload jsonb)
RETURNS jsonb LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path=''
AS $fn$ SELECT unipathway_security.facilities_followup_write_impl(p_tenant,p_request,p_kind,p_payload) $fn$;
REVOKE ALL ON FUNCTION public.unipathway_record_facilities_followup(uuid,uuid,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.unipathway_record_facilities_followup(uuid,uuid,text,jsonb) TO authenticated;
-- REVIEW CANDIDATE ONLY. Generate a timestamped migration using the project's
-- Supabase CLI after isolated replay/approval. Never run this against production as-is.
-- No activation, billing, lease execution, personal KYC documents or payment processing.
-- Non-exposed, narrowly scoped authorization predicates. The legacy role/profile
-- RLS policies invoke restricted membership helpers; evaluating those policies
-- recursively from franchise RLS caused 42501 on get_user_tenant_id.
-- Read only the current caller's canonical memberships; return booleans only.
-- SECURITY DEFINER is limited to these two predicates, not data access or writes.
create schema unipathway_franchise_private;
revoke all on schema unipathway_franchise_private from public,anon,authenticated;
grant usage on schema unipathway_franchise_private to authenticated;
create function unipathway_franchise_private.is_hq()
returns boolean language sql stable security definer set search_path=''
as $fn$
 select auth.uid() is not null
 and exists(select 1 from public.profiles p where p.user_id=auth.uid())
 and exists(select 1 from public.user_roles r where r.user_id=auth.uid() and r.role='superadmin' and r.tenant_id is null)
$fn$;
create function unipathway_franchise_private.is_centre_director(p_tenant uuid)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select auth.uid() is not null and p_tenant is not null
 and exists(select 1 from public.profiles p where p.user_id=auth.uid() and p.tenant_id=p_tenant)
 and exists(select 1 from public.user_roles r where r.user_id=auth.uid() and r.role='centre_director' and r.tenant_id=p_tenant)
$fn$;
revoke all on function unipathway_franchise_private.is_hq(),unipathway_franchise_private.is_centre_director(uuid) from public,anon,authenticated;
grant execute on function unipathway_franchise_private.is_hq(),unipathway_franchise_private.is_centre_director(uuid) to authenticated;

create table public.uni_franchise_plans (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  revision integer not null check (revision > 0),
  city text not null check (length(btrim(city)) between 1 and 120),
  jurisdiction text not null check (jurisdiction in ('Pakistan','AJK')),
  package text not null check (package in ('express','standard','regional_academy')),
  operator_name text not null check (length(btrim(operator_name)) between 1 and 160),
  property_model text not null check (property_model in ('hq_head_lease','authorised_local_entity','tripartite')),
  head_start date, head_end date, sub_start date, sub_end date,
  legal_ref text not null default '' check (length(legal_ref) <= 160),
  landlord_ref text not null default '' check (length(landlord_ref) <= 160),
  compliance_ref text not null default '' check (length(compliance_ref) <= 160),
  rent_minor bigint not null check (rent_minor between 0 and 10000000000),
  deposit_minor bigint not null check (deposit_minor between 0 and 10000000000),
  setup_minor bigint not null check (setup_minor between 0 and 10000000000),
  centre_gross_minor bigint not null check (centre_gross_minor between 0 and 10000000000),
  consultancy_minor bigint not null check (consultancy_minor between 0 and 10000000000),
  refunds_minor bigint not null check (refunds_minor between 0 and 10000000000),
  taxes_minor bigint not null check (taxes_minor between 0 and 10000000000),
  pass_through_minor bigint not null check (pass_through_minor between 0 and 10000000000),
  online_referrals_minor bigint not null check (online_referrals_minor between 0 and 10000000000),
  staff_minor bigint not null check (staff_minor between 0 and 10000000000),
  lecturer_minor bigint not null check (lecturer_minor between 0 and 10000000000),
  hr_minor bigint not null check (hr_minor between 0 and 10000000000),
  other_minor bigint not null check (other_minor between 0 and 10000000000),
  review_status text not null default 'draft' check (review_status in ('draft','needs_legal_review','ready_for_review')),
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (tenant_id, revision),
  check (refunds_minor + taxes_minor + pass_through_minor <= centre_gross_minor + consultancy_minor),
  check ((head_start is null and head_end is null) or (head_start is not null and head_end is not null and head_end > head_start)),
  check ((sub_start is null and sub_end is null) or (sub_start is not null and sub_end is not null and sub_end > sub_start)),
  check (sub_start is null or (head_start is not null and sub_start >= head_start and sub_end <= head_end)),
  check (review_status <> 'ready_for_review' or (length(btrim(legal_ref)) > 0 and length(btrim(landlord_ref)) > 0 and length(btrim(compliance_ref)) > 0 and head_start is not null and (property_model = 'tripartite' or sub_start is not null)))
);
alter table public.uni_franchise_plans enable row level security;
revoke all on public.uni_franchise_plans from public, anon, authenticated;
grant select on public.uni_franchise_plans to authenticated;
grant insert (tenant_id, revision, city, jurisdiction, package, operator_name, property_model, head_start, head_end, sub_start, sub_end, legal_ref, landlord_ref, compliance_ref, rent_minor, deposit_minor, setup_minor, centre_gross_minor, consultancy_minor, refunds_minor, taxes_minor, pass_through_minor, online_referrals_minor, staff_minor, lecturer_minor, hr_minor, other_minor, review_status) on public.uni_franchise_plans to authenticated;
-- Authoritative membership checks use only the current caller. Never broaden legacy membership RPC grants or use JWT user metadata.
create policy uni_franchise_plan_read on public.uni_franchise_plans for select to authenticated using (
  unipathway_franchise_private.is_hq()
  or unipathway_franchise_private.is_centre_director(uni_franchise_plans.tenant_id)
);
create policy uni_franchise_plan_append on public.uni_franchise_plans for insert to authenticated with check (
  created_by = (select auth.uid()) and unipathway_franchise_private.is_hq()
);
-- Append-only snapshots; no update/delete permissions or policies. Database
-- owner/service credentials must not be used for the browser.

-- P1–P8: immutable evidence submissions and independent HQ planning reviews.
-- References are opaque internal evidence IDs, never raw identity documents.
alter table public.uni_franchise_plans add constraint uni_franchise_plan_tenant_id_unique unique (tenant_id,id);
create table public.uni_franchise_evidence (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null,
 plan_id uuid not null,
 check_key text not null check(check_key in ('operator_kyc','funding','property_legal','landlord_consent','agreement','territory','payment_mapping','settlement','lecturer','hr','agent','consultancy','academic','fitout','staff','support','renewal','continuity','release')),
 evidence_ref text not null check(evidence_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 valid_until date not null,
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id) references public.uni_franchise_plans(tenant_id,id) on delete restrict,
 unique(tenant_id,plan_id,id),
 unique(tenant_id,plan_id,check_key,evidence_ref,valid_until)
);
create index uni_franchise_evidence_plan_idx on public.uni_franchise_evidence(tenant_id,plan_id,check_key,created_at);
create table public.uni_franchise_reviews (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null,
 plan_id uuid not null,
 submission_id uuid not null unique,
 decision text not null check(decision in ('accepted_for_planning','changes_requested')),
 review_ref text not null check(review_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 reviewed_by uuid not null default auth.uid(),
 reviewed_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id,submission_id) references public.uni_franchise_evidence(tenant_id,plan_id,id) on delete restrict
);
alter table public.uni_franchise_evidence enable row level security;
alter table public.uni_franchise_reviews enable row level security;
revoke all on public.uni_franchise_evidence, public.uni_franchise_reviews from public,anon,authenticated;
grant select on public.uni_franchise_evidence,public.uni_franchise_reviews to authenticated;
grant insert (tenant_id,plan_id,check_key,evidence_ref,valid_until) on public.uni_franchise_evidence to authenticated;
grant insert (tenant_id,plan_id,submission_id,decision,review_ref) on public.uni_franchise_reviews to authenticated;
create policy franchise_evidence_read on public.uni_franchise_evidence for select to authenticated using (
  unipathway_franchise_private.is_hq()
  or unipathway_franchise_private.is_centre_director(uni_franchise_evidence.tenant_id)
);
create policy franchise_evidence_submit on public.uni_franchise_evidence for insert to authenticated with check(
 created_by=(select auth.uid()) and valid_until>=current_date and (
  unipathway_franchise_private.is_hq()
  or unipathway_franchise_private.is_centre_director(uni_franchise_evidence.tenant_id)
)
 and exists(select 1 from public.uni_franchise_plans p where p.tenant_id=uni_franchise_evidence.tenant_id and p.id=uni_franchise_evidence.plan_id
 and not exists(select 1 from public.uni_franchise_plans n where n.tenant_id=p.tenant_id and n.revision>p.revision))
);
create policy franchise_review_read on public.uni_franchise_reviews for select to authenticated using (
  unipathway_franchise_private.is_hq()
  or unipathway_franchise_private.is_centre_director(uni_franchise_reviews.tenant_id)
);
create policy franchise_review_append on public.uni_franchise_reviews for insert to authenticated with check (
 reviewed_by=(select auth.uid())
 and unipathway_franchise_private.is_hq()
 and exists(select 1 from public.uni_franchise_evidence e join public.uni_franchise_plans p on p.tenant_id=e.tenant_id and p.id=e.plan_id
  where e.tenant_id=uni_franchise_reviews.tenant_id and e.plan_id=uni_franchise_reviews.plan_id and e.id=uni_franchise_reviews.submission_id
  and e.created_by<>(select auth.uid()) and e.valid_until>=current_date
  and not exists(select 1 from public.uni_franchise_evidence newer where newer.tenant_id=e.tenant_id and newer.plan_id=e.plan_id and newer.check_key=e.check_key and (newer.created_at,newer.id)>(e.created_at,e.id))
  and not exists(select 1 from public.uni_franchise_plans n where n.tenant_id=p.tenant_id and n.revision>p.revision))
);
-- No status mutation, e-signature, lease execution, activation, payment or
-- automatic approval is exposed. A new plan revision resets evidence readiness.

-- Commercial records: independently reviewed manual declarations, not a provider ledger.
create table public.uni_franchise_monthly_returns (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null, plan_id uuid not null,
 month_start date not null check(extract(day from month_start)=1),
 revision integer not null check(revision between 1 and 10000),
 evidence_ref text not null check(evidence_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 classroom_minor bigint not null check(classroom_minor between 0 and 10000000000),
 hybrid_minor bigint not null check(hybrid_minor between 0 and 10000000000),
 consultancy_minor bigint not null check(consultancy_minor between 0 and 10000000000),
 physical_refunds_minor bigint not null check(physical_refunds_minor between 0 and 10000000000),
 physical_excluded_minor bigint not null check(physical_excluded_minor between 0 and 10000000000),
 online_minor bigint not null check(online_minor between 0 and 10000000000),
 online_refunds_minor bigint not null check(online_refunds_minor between 0 and 10000000000),
 online_excluded_minor bigint not null check(online_excluded_minor between 0 and 10000000000),
 rent_minor bigint not null check(rent_minor between 0 and 10000000000),
 staff_minor bigint not null check(staff_minor between 0 and 10000000000),
 lecturer_minor bigint not null check(lecturer_minor between 0 and 10000000000),
 hr_minor bigint not null check(hr_minor between 0 and 10000000000),
 utilities_minor bigint not null check(utilities_minor between 0 and 10000000000),
 other_minor bigint not null check(other_minor between 0 and 10000000000),
 physical_eligible_minor bigint generated always as (classroom_minor+hybrid_minor+consultancy_minor-physical_refunds_minor-physical_excluded_minor) stored,
 online_eligible_minor bigint generated always as (online_minor-online_refunds_minor-online_excluded_minor) stored,
 royalty_minor bigint generated always as (((classroom_minor+hybrid_minor+consultancy_minor-physical_refunds_minor-physical_excluded_minor)*2000+5000)/10000) stored,
 agent_minor bigint generated always as (((online_minor-online_refunds_minor-online_excluded_minor)*500+5000)/10000) stored,
 created_by uuid not null default auth.uid(), created_at timestamptz not null default now(),
 check(physical_refunds_minor+physical_excluded_minor<=classroom_minor+hybrid_minor+consultancy_minor),
 check(online_refunds_minor+online_excluded_minor<=online_minor),
 foreign key(tenant_id,plan_id) references public.uni_franchise_plans(tenant_id,id) on delete restrict,
 unique(tenant_id,month_start,revision),unique(tenant_id,plan_id,id)
);
create table public.uni_franchise_return_reviews (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, plan_id uuid not null,
 return_id uuid not null unique,
 decision text not null check(decision in ('accepted_for_review','changes_requested')),
 review_ref text not null check(review_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 reviewed_by uuid not null default auth.uid(),reviewed_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id,return_id) references public.uni_franchise_monthly_returns(tenant_id,plan_id,id) on delete restrict
);
-- One commercial register for versioned agreement, intake and service evidence references.
-- No identity document content, e-signing, invoices, timesheet payments or live activation.
create table public.uni_franchise_commercial_records (
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,plan_id uuid not null,
 record_kind text not null check(record_kind in ('application','kyc','interview','head_lease','sublease','franchise_agreement','territory','lecturer_service','hr_service','agent_agreement','consultancy','inspection','continuity')),
 record_ref text not null check(record_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 version integer not null check(version between 1 and 10000),
 starts_on date,ends_on date,
 amount_minor bigint not null default 0 check(amount_minor between 0 and 10000000000),
 basis text not null check(basis in ('not_applicable','fixed','monthly','per_student','per_hour')),
 created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),
 check(ends_on is null or (starts_on is not null and ends_on>=starts_on)),
 check(basis<>'not_applicable' or amount_minor=0),
 foreign key(tenant_id,plan_id) references public.uni_franchise_plans(tenant_id,id) on delete restrict,
 unique(tenant_id,plan_id,record_kind,record_ref,version)
);
alter table public.uni_franchise_monthly_returns enable row level security;
alter table public.uni_franchise_return_reviews enable row level security;
alter table public.uni_franchise_commercial_records enable row level security;
revoke all on public.uni_franchise_monthly_returns,public.uni_franchise_return_reviews,public.uni_franchise_commercial_records from public,anon,authenticated;
grant select on public.uni_franchise_monthly_returns,public.uni_franchise_return_reviews,public.uni_franchise_commercial_records to authenticated;
grant insert(tenant_id,plan_id,month_start,revision,evidence_ref,classroom_minor,hybrid_minor,consultancy_minor,physical_refunds_minor,physical_excluded_minor,online_minor,online_refunds_minor,online_excluded_minor,rent_minor,staff_minor,lecturer_minor,hr_minor,utilities_minor,other_minor) on public.uni_franchise_monthly_returns to authenticated;
grant insert(tenant_id,plan_id,return_id,decision,review_ref) on public.uni_franchise_return_reviews to authenticated;
grant insert(tenant_id,plan_id,record_kind,record_ref,version,starts_on,ends_on,amount_minor,basis) on public.uni_franchise_commercial_records to authenticated;
create policy uni_franchise_monthly_returns_read on public.uni_franchise_monthly_returns for select to authenticated using (unipathway_franchise_private.is_hq()
 or unipathway_franchise_private.is_centre_director(uni_franchise_monthly_returns.tenant_id));
create policy uni_franchise_return_reviews_read on public.uni_franchise_return_reviews for select to authenticated using (unipathway_franchise_private.is_hq()
 or unipathway_franchise_private.is_centre_director(uni_franchise_return_reviews.tenant_id));
create policy uni_franchise_commercial_records_read on public.uni_franchise_commercial_records for select to authenticated using (unipathway_franchise_private.is_hq()
 or unipathway_franchise_private.is_centre_director(uni_franchise_commercial_records.tenant_id));
create policy franchise_return_submit on public.uni_franchise_monthly_returns for insert to authenticated with check(
 created_by=(select auth.uid()) and (unipathway_franchise_private.is_hq()
 or unipathway_franchise_private.is_centre_director(uni_franchise_monthly_returns.tenant_id)) and exists(select 1 from public.uni_franchise_plans p where p.tenant_id=uni_franchise_monthly_returns.tenant_id and p.id=uni_franchise_monthly_returns.plan_id and not exists(select 1 from public.uni_franchise_plans n where n.tenant_id=p.tenant_id and n.revision>p.revision))
 and month_start<date_trunc('month',current_date)::date
 and revision=1+coalesce((select max(r.revision) from public.uni_franchise_monthly_returns r where r.tenant_id=uni_franchise_monthly_returns.tenant_id and r.month_start=uni_franchise_monthly_returns.month_start),0)
);
create policy franchise_return_review on public.uni_franchise_return_reviews for insert to authenticated with check(
 reviewed_by=(select auth.uid()) and unipathway_franchise_private.is_hq()
 and exists(select 1 from public.uni_franchise_monthly_returns m where m.tenant_id=uni_franchise_return_reviews.tenant_id and m.plan_id=uni_franchise_return_reviews.plan_id and m.id=uni_franchise_return_reviews.return_id
 and m.created_by<>(select auth.uid()) and not exists(select 1 from public.uni_franchise_monthly_returns n where n.tenant_id=m.tenant_id and n.month_start=m.month_start and n.revision>m.revision))
);
create policy franchise_commercial_append on public.uni_franchise_commercial_records for insert to authenticated with check(
 created_by=(select auth.uid()) and (unipathway_franchise_private.is_hq()
 or unipathway_franchise_private.is_centre_director(uni_franchise_commercial_records.tenant_id)) and exists(select 1 from public.uni_franchise_plans p where p.tenant_id=uni_franchise_commercial_records.tenant_id and p.id=uni_franchise_commercial_records.plan_id and not exists(select 1 from public.uni_franchise_plans n where n.tenant_id=p.tenant_id and n.revision>p.revision))
);
-- All are append-only manual submissions; no grant to modify, delete, sign, settle, or release.
-- REVIEW CANDIDATE. Apply only through the approved managed migration mechanism
-- after the franchise foundation and institutional identity/overlay are reviewed.
-- This file does not enable a browser flag, create a lease, sign or post a payment.
-- In particular the existing blanket overlay does not automatically cover tables
-- created after it, so require the real institutional session on every new table.
do $block$
declare t text;
begin
 if to_regprocedure('unipathway_identity.session_approved()') is null then
  raise exception 'Institutional session gate required';
 end if;
 foreach t in array array['uni_franchise_plans','uni_franchise_evidence','uni_franchise_reviews','uni_franchise_monthly_returns','uni_franchise_return_reviews','uni_franchise_commercial_records'] loop
  if not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname=t and c.relrowsecurity) then
   raise exception 'Franchise RLS foundation required: %',t;
  end if;
  -- Existing overlay may already have installed this policy. Recreate it
  -- explicitly in this transaction to preserve the exact restrictive contract.
  execute format('drop policy if exists unipathway_approved_mfa_session on public.%I',t);
  execute format('create policy unipathway_approved_mfa_session on public.%I as restrictive for all to authenticated using ((select unipathway_identity.session_approved())) with check ((select unipathway_identity.session_approved()))',t);
 end loop;
end
$block$;
-- Tighten direct predicate invocation as well as table access. No caller-
-- supplied user id; approved current session and canonical role remain required.
create or replace function unipathway_franchise_private.is_hq()
returns boolean language sql stable security definer set search_path=''
as $fn$
 select auth.uid() is not null and unipathway_identity.session_approved()
 and exists(select 1 from public.profiles p where p.user_id=auth.uid())
 and exists(select 1 from public.user_roles r where r.user_id=auth.uid() and r.role='superadmin' and r.tenant_id is null)
$fn$;
create or replace function unipathway_franchise_private.is_centre_director(p_tenant uuid)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select auth.uid() is not null and p_tenant is not null and unipathway_identity.session_approved()
 and exists(select 1 from public.profiles p where p.user_id=auth.uid() and p.tenant_id=p_tenant)
 and exists(select 1 from public.user_roles r where r.user_id=auth.uid() and r.role='centre_director' and r.tenant_id=p_tenant)
$fn$;
revoke all on function unipathway_franchise_private.is_hq(),unipathway_franchise_private.is_centre_director(uuid) from public,anon,authenticated;
grant execute on function unipathway_franchise_private.is_hq(),unipathway_franchise_private.is_centre_director(uuid) to authenticated;
-- REVIEW CANDIDATE ONLY. Managed migration after franchise access and institutional
-- session acceptance. Shared-service requests and independent cost proposals,
-- not staff bookings, approved timesheets, invoices, payroll or settlement.
do $block$
begin
 if to_regprocedure('unipathway_identity.session_approved()') is null
 or to_regprocedure('unipathway_franchise_private.is_hq()') is null
 or to_regprocedure('unipathway_franchise_private.is_centre_director(uuid)') is null
 or to_regclass('public.student_enrolments') is null or to_regclass('public.programmes') is null
 or not exists(select 1 from pg_policies where schemaname='public' and tablename='uni_franchise_plans' and policyname='unipathway_approved_mfa_session' and permissive='RESTRICTIVE')
 then raise exception 'Reviewed franchise access and academic schema required'; end if;
end
$block$;
create table public.uni_franchise_service_requests(
 id uuid primary key, tenant_id uuid not null, plan_id uuid not null,
 service_kind text not null check(service_kind in ('lecturer','hr')),
 programme_id uuid references public.programmes(id) on delete restrict,
 programme_title text,
 period_start date not null, period_end date not null,
 request_ref text not null check(request_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 requested_students integer not null check(requested_students between 0 and 100000),
 active_students integer not null check(active_students between 0 and 100000),
 requested_minutes integer not null check(requested_minutes between 0 and 60000),
 created_by uuid not null, created_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id) references public.uni_franchise_plans(tenant_id,id) on delete restrict,
 unique(tenant_id,plan_id,id), unique(tenant_id,plan_id,request_ref),
 check(period_end>=period_start and period_end-period_start<=366),
 check((service_kind='lecturer' and programme_id is not null and programme_title is not null and requested_students>0 and requested_students<=active_students and requested_minutes=0)
 or (service_kind='hr' and programme_id is null and programme_title is null and requested_students=0 and active_students=0 and requested_minutes>0))
);
create table public.uni_franchise_service_reviews(
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, plan_id uuid not null, request_id uuid not null unique,
 decision text not null check(decision in ('quoted_for_planning','changes_requested')),
 rate_minor bigint not null check(rate_minor between 0 and 10000000000),
 quoted_minor bigint not null check(quoted_minor between 0 and 10000000000),
 review_ref text not null check(review_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 reviewed_by uuid not null, reviewed_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id,request_id) references public.uni_franchise_service_requests(tenant_id,plan_id,id) on delete restrict,
 check((decision='quoted_for_planning' and rate_minor>0 and quoted_minor>0) or (decision='changes_requested' and rate_minor=0 and quoted_minor=0))
);
alter table public.uni_franchise_service_requests enable row level security;
alter table public.uni_franchise_service_reviews enable row level security;
revoke all on public.uni_franchise_service_requests,public.uni_franchise_service_reviews from public,anon,authenticated;
grant select on public.uni_franchise_service_requests,public.uni_franchise_service_reviews to authenticated;
create policy franchise_service_request_read on public.uni_franchise_service_requests for select to authenticated using(unipathway_franchise_private.is_hq() or unipathway_franchise_private.is_centre_director(tenant_id));
create policy franchise_service_review_read on public.uni_franchise_service_reviews for select to authenticated using(unipathway_franchise_private.is_hq() or unipathway_franchise_private.is_centre_director(tenant_id));
create policy unipathway_approved_mfa_session on public.uni_franchise_service_requests as restrictive for all to authenticated using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
create policy unipathway_approved_mfa_session on public.uni_franchise_service_reviews as restrictive for all to authenticated using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
-- Internal helpers have no client grant. All commands check the real current
-- session and canonical roles before reading cross-RLS academic records.
create function unipathway_franchise_private.service_scope(p_tenant uuid,p_plan uuid)
returns boolean language sql stable security invoker set search_path=''
as $fn$
 select auth.uid() is not null and unipathway_identity.session_approved()
 and (unipathway_franchise_private.is_hq() or unipathway_franchise_private.is_centre_director(p_tenant))
 and exists(select 1 from public.uni_franchise_plans p where p.tenant_id=p_tenant and p.id=p_plan
 and not exists(select 1 from public.uni_franchise_plans n where n.tenant_id=p.tenant_id and n.revision>p.revision))
$fn$;
create function unipathway_franchise_private.active_students(p_tenant uuid,p_programme uuid)
returns integer language sql stable security invoker set search_path=''
as $fn$
 select count(distinct e.student_id)::integer from public.student_enrolments e
 where e.tenant_id=p_tenant and e.programme_id=p_programme and e.status='active'
 and e.enrolled_at<=now() and e.completed_at is null
 and exists(select 1 from public.profiles p where p.user_id=e.student_id and p.tenant_id=p_tenant)
$fn$;
revoke all on function unipathway_franchise_private.service_scope(uuid,uuid),unipathway_franchise_private.active_students(uuid,uuid) from public,anon,authenticated;
create function unipathway_franchise_private.service_programmes(p_tenant uuid,p_plan uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $fn$
declare rows jsonb;
begin
 if not unipathway_franchise_private.service_scope(p_tenant,p_plan) then raise exception 'Verified current franchise plan required' using errcode='42501'; end if;
 if (select count(*) from public.programmes p where p.tenant_id=p_tenant and p.status::text='active')>500 then raise exception 'Programme catalogue requires scoped review'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'title',p.title,'active_students',unipathway_franchise_private.active_students(p_tenant,p.id)) order by p.title,p.id),'[]'::jsonb) into rows
 from public.programmes p where p.tenant_id=p_tenant and p.status::text='active';
 return jsonb_build_object('version','uni-franchise-service-programmes-v1','tenant_id',p_tenant,'plan_id',p_plan,'programmes',rows);
end
$fn$;
create function unipathway_franchise_private.submit_service_request(p_tenant uuid,p_plan uuid,p_request uuid,p_kind text,p_programme uuid,p_start date,p_end date,p_students integer,p_minutes integer,p_ref text)
returns jsonb language plpgsql security definer set search_path=''
as $fn$
declare prior public.uni_franchise_service_requests%rowtype; enrolled integer:=0; programme_title text;
begin
 if not unipathway_franchise_private.service_scope(p_tenant,p_plan) then raise exception 'Verified current franchise plan required' using errcode='42501'; end if;
 if p_request is null or p_kind is null or p_kind not in ('lecturer','hr') or p_start is null or p_end is null or p_end<p_start or p_end-p_start>366
 or p_students is null or p_minutes is null or p_ref is null or p_ref !~ '^[A-Za-z0-9._:-]{1,100}$' then raise exception 'Invalid service request'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('uni-franchise-service:'||p_request::text,0));
 select * into prior from public.uni_franchise_service_requests where id=p_request;
 if found then
  if prior.tenant_id is distinct from p_tenant or prior.plan_id is distinct from p_plan or prior.created_by is distinct from auth.uid() or
  prior.service_kind is distinct from p_kind or prior.programme_id is distinct from p_programme or prior.period_start is distinct from p_start or prior.period_end is distinct from p_end
  or prior.requested_students is distinct from p_students or prior.requested_minutes is distinct from p_minutes or prior.request_ref is distinct from p_ref
  then raise exception 'Request identity mismatch'; end if;
  return jsonb_build_object('id',prior.id,'tenant_id',p_tenant,'plan_id',p_plan,'active_students',prior.active_students);
 end if;
 if p_start<(now() at time zone 'Asia/Karachi')::date or p_end>(now() at time zone 'Asia/Karachi')::date+366 then raise exception 'Future planning period required'; end if;
 if p_kind='lecturer' then
  select p.title into programme_title from public.programmes p where p.id=p_programme and p.tenant_id=p_tenant and p.status::text='active';
  if not found or p_students<1 or p_students>100000 or p_minutes<>0 then raise exception 'Valid centre programme and student count required'; end if;
  enrolled:=unipathway_franchise_private.active_students(p_tenant,p_programme);
  if p_students>enrolled or enrolled>100000 then raise exception 'Requested cohort exceeds current recorded enrolment'; end if;
 elsif p_programme is not null or p_students<>0 or p_minutes<1 or p_minutes>60000 then raise exception 'Valid HR minutes required'; end if;
 insert into public.uni_franchise_service_requests(id,tenant_id,plan_id,service_kind,programme_id,programme_title,period_start,period_end,request_ref,requested_students,active_students,requested_minutes,created_by)
 values(p_request,p_tenant,p_plan,p_kind,p_programme,programme_title,p_start,p_end,p_ref,p_students,enrolled,p_minutes,auth.uid());
 return jsonb_build_object('id',p_request,'tenant_id',p_tenant,'plan_id',p_plan,'active_students',enrolled);
end
$fn$;
create function unipathway_franchise_private.review_service_request(p_tenant uuid,p_plan uuid,p_request uuid,p_decision text,p_rate bigint,p_ref text)
returns jsonb language plpgsql security definer set search_path=''
as $fn$
declare req public.uni_franchise_service_requests%rowtype; old_review public.uni_franchise_service_reviews%rowtype; total bigint:=0; review_id uuid;
begin
 if not unipathway_franchise_private.is_hq() or not unipathway_franchise_private.service_scope(p_tenant,p_plan) then raise exception 'Independent HQ review required' using errcode='42501'; end if;
 if p_request is null or p_decision is null or p_decision not in ('quoted_for_planning','changes_requested') or p_rate is null or p_rate<0 or p_rate>10000000000
 or p_ref is null or p_ref !~ '^[A-Za-z0-9._:-]{1,100}$' then raise exception 'Invalid review'; end if;
 select * into req from public.uni_franchise_service_requests where id=p_request and tenant_id=p_tenant and plan_id=p_plan for update;
 if not found or req.created_by=auth.uid() then raise exception 'Independent HQ review required' using errcode='42501'; end if;
 select * into old_review from public.uni_franchise_service_reviews where request_id=p_request;
 if found then
  if old_review.reviewed_by is distinct from auth.uid() or old_review.decision is distinct from p_decision or old_review.rate_minor is distinct from p_rate or old_review.review_ref is distinct from p_ref then raise exception 'Review already recorded'; end if;
  return jsonb_build_object('id',old_review.id,'request_id',p_request,'decision',old_review.decision,'quoted_minor',old_review.quoted_minor);
 end if;
 if p_decision='quoted_for_planning' then
  if p_rate=0 or req.period_end<(now() at time zone 'Asia/Karachi')::date then raise exception 'Positive rate and current planning period required'; end if;
  if req.service_kind='lecturer' then
   if not exists(select 1 from public.programmes p where p.id=req.programme_id and p.tenant_id=p_tenant and p.status::text='active')
   or unipathway_franchise_private.active_students(p_tenant,req.programme_id)<>req.active_students then raise exception 'Recorded cohort changed; submit a fresh request'; end if;
   total:=p_rate*req.requested_students;
  else total:=(p_rate*req.requested_minutes+30)/60; end if;
  if total<=0 or total>10000000000 then raise exception 'Quote outside planning bounds'; end if;
 elsif p_rate<>0 then raise exception 'Changes requested must not carry a charge'; end if;
 insert into public.uni_franchise_service_reviews(tenant_id,plan_id,request_id,decision,rate_minor,quoted_minor,review_ref,reviewed_by)
 values(p_tenant,p_plan,p_request,p_decision,p_rate,total,p_ref,auth.uid()) returning id into review_id;
 return jsonb_build_object('id',review_id,'request_id',p_request,'decision',p_decision,'quoted_minor',total);
end
$fn$;
-- Public RPCs are invokers; only the narrowly scoped private routines may
-- perform the checked append and aggregate, with authenticated-only execute.
create function public.get_uni_franchise_service_programmes(p_tenant uuid,p_plan uuid)
returns jsonb language sql stable security invoker set search_path=''
as $fn$ select unipathway_franchise_private.service_programmes(p_tenant,p_plan) $fn$;
create function public.submit_uni_franchise_service_request(p_tenant uuid,p_plan uuid,p_request uuid,p_kind text,p_programme uuid,p_start date,p_end date,p_students integer,p_minutes integer,p_ref text)
returns jsonb language sql security invoker set search_path=''
as $fn$ select unipathway_franchise_private.submit_service_request(p_tenant,p_plan,p_request,p_kind,p_programme,p_start,p_end,p_students,p_minutes,p_ref) $fn$;
create function public.review_uni_franchise_service_request(p_tenant uuid,p_plan uuid,p_request uuid,p_decision text,p_rate bigint,p_ref text)
returns jsonb language sql security invoker set search_path=''
as $fn$ select unipathway_franchise_private.review_service_request(p_tenant,p_plan,p_request,p_decision,p_rate,p_ref) $fn$;
revoke all on function
 unipathway_franchise_private.service_programmes(uuid,uuid),
 unipathway_franchise_private.submit_service_request(uuid,uuid,uuid,text,uuid,date,date,integer,integer,text),
 unipathway_franchise_private.review_service_request(uuid,uuid,uuid,text,bigint,text),
 public.get_uni_franchise_service_programmes(uuid,uuid),
 public.submit_uni_franchise_service_request(uuid,uuid,uuid,text,uuid,date,date,integer,integer,text),
 public.review_uni_franchise_service_request(uuid,uuid,uuid,text,bigint,text)
 from public,anon,authenticated;
grant execute on function
 unipathway_franchise_private.service_programmes(uuid,uuid),
 unipathway_franchise_private.submit_service_request(uuid,uuid,uuid,text,uuid,date,date,integer,integer,text),
 unipathway_franchise_private.review_service_request(uuid,uuid,uuid,text,bigint,text),
 public.get_uni_franchise_service_programmes(uuid,uuid),
 public.submit_uni_franchise_service_request(uuid,uuid,uuid,text,uuid,date,date,integer,integer,text),
 public.review_uni_franchise_service_request(uuid,uuid,uuid,text,bigint,text)
 to authenticated;
-- REVIEW CANDIDATE ONLY. Install through approved managed migrations after
-- franchise-services, institutional MFA and actual tenant role acceptance.
-- A quote is not a booking. A reviewed delivery is not an issued invoice or payment.
do $guard$
begin
 if to_regclass('public.uni_franchise_service_requests') is null
 or to_regclass('public.uni_franchise_service_reviews') is null
 or to_regprocedure('unipathway_identity.session_approved()') is null
 or not exists(select 1 from pg_policies where schemaname='public' and tablename='uni_franchise_service_requests' and policyname='unipathway_approved_mfa_session' and permissive='RESTRICTIVE')
 then raise exception 'Reviewed franchise service and session schema required'; end if;
end
$guard$;
create table public.uni_franchise_service_acceptances(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,plan_id uuid not null,request_id uuid not null unique,
 quote_id uuid not null references public.uni_franchise_service_reviews(id) on delete restrict,
 decision text not null check(decision in ('accepted','declined')),
 evidence_ref text not null check(evidence_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id,request_id) references public.uni_franchise_service_requests(tenant_id,plan_id,id) on delete restrict,
 unique(tenant_id,plan_id,request_id,id)
);
create table public.uni_franchise_service_deliveries(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,plan_id uuid not null,request_id uuid not null unique,
 acceptance_id uuid not null,service_kind text not null check(service_kind in ('lecturer','hr')),
 actual_students integer not null check(actual_students between 0 and 100000),
 actual_minutes integer not null check(actual_minutes between 0 and 60000),
 rate_minor bigint not null check(rate_minor between 1 and 10000000000),
 charge_minor bigint generated always as (case when service_kind='lecturer' then rate_minor*actual_students else (rate_minor*actual_minutes+30)/60 end) stored,
 evidence_ref text not null check(evidence_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 created_by uuid not null default auth.uid(),created_at timestamptz not null default now(),
 check(charge_minor between 0 and 10000000000),
 check((service_kind='lecturer' and actual_minutes=0) or (service_kind='hr' and actual_students=0)),
 foreign key(tenant_id,plan_id,request_id,acceptance_id) references public.uni_franchise_service_acceptances(tenant_id,plan_id,request_id,id) on delete restrict,
 unique(tenant_id,plan_id,request_id,id)
);
create table public.uni_franchise_delivery_reviews(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null,plan_id uuid not null,request_id uuid not null unique,
 delivery_id uuid not null,
 decision text not null check(decision in ('ready_for_billing_review','changes_requested')),
 review_ref text not null check(review_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
 reviewed_by uuid not null default auth.uid(),reviewed_at timestamptz not null default now(),
 foreign key(tenant_id,plan_id,request_id,delivery_id) references public.uni_franchise_service_deliveries(tenant_id,plan_id,request_id,id) on delete restrict
);
alter table public.uni_franchise_service_acceptances enable row level security;
revoke all on public.uni_franchise_service_acceptances from public,anon,authenticated;
grant select on public.uni_franchise_service_acceptances to authenticated;
create policy franchise_delivery_scope on public.uni_franchise_service_acceptances for select to authenticated using(unipathway_franchise_private.is_hq() or unipathway_franchise_private.is_centre_director(tenant_id));
create policy unipathway_approved_mfa_session on public.uni_franchise_service_acceptances as restrictive for all to authenticated using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
alter table public.uni_franchise_service_deliveries enable row level security;
revoke all on public.uni_franchise_service_deliveries from public,anon,authenticated;
grant select on public.uni_franchise_service_deliveries to authenticated;
create policy franchise_delivery_scope on public.uni_franchise_service_deliveries for select to authenticated using(unipathway_franchise_private.is_hq() or unipathway_franchise_private.is_centre_director(tenant_id));
create policy unipathway_approved_mfa_session on public.uni_franchise_service_deliveries as restrictive for all to authenticated using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
alter table public.uni_franchise_delivery_reviews enable row level security;
revoke all on public.uni_franchise_delivery_reviews from public,anon,authenticated;
grant select on public.uni_franchise_delivery_reviews to authenticated;
create policy franchise_delivery_scope on public.uni_franchise_delivery_reviews for select to authenticated using(unipathway_franchise_private.is_hq() or unipathway_franchise_private.is_centre_director(tenant_id));
create policy unipathway_approved_mfa_session on public.uni_franchise_delivery_reviews as restrictive for all to authenticated using((select unipathway_identity.session_approved())) with check((select unipathway_identity.session_approved()));
grant insert(tenant_id,plan_id,request_id,quote_id,decision,evidence_ref) on public.uni_franchise_service_acceptances to authenticated;
grant insert(tenant_id,plan_id,request_id,acceptance_id,service_kind,actual_students,actual_minutes,rate_minor,evidence_ref) on public.uni_franchise_service_deliveries to authenticated;
grant insert(tenant_id,plan_id,request_id,delivery_id,decision,review_ref) on public.uni_franchise_delivery_reviews to authenticated;
-- Only the receiving centre can accept/decline the independently quoted terms.
-- Require the latest plan, a not-yet-started/starting period and immutable quote.
create policy franchise_accept_quote on public.uni_franchise_service_acceptances for insert to authenticated with check(
 created_by=(select auth.uid()) and unipathway_franchise_private.is_centre_director(tenant_id)
 and exists(select 1 from public.uni_franchise_service_requests s
 join public.uni_franchise_service_reviews q on q.tenant_id=s.tenant_id and q.plan_id=s.plan_id and q.request_id=s.id
 join public.uni_franchise_plans p on p.tenant_id=s.tenant_id and p.id=s.plan_id
 where s.tenant_id=uni_franchise_service_acceptances.tenant_id and s.plan_id=uni_franchise_service_acceptances.plan_id
 and s.id=uni_franchise_service_acceptances.request_id and q.id=uni_franchise_service_acceptances.quote_id
 and q.decision='quoted_for_planning' and q.reviewed_by<>(select auth.uid())
 and s.period_start>=(now() at time zone 'Asia/Karachi')::date
 and not exists(select 1 from public.uni_franchise_plans n where n.tenant_id=p.tenant_id and n.revision>p.revision))
);
-- A centre can declare completed quantities only against accepted terms;
-- historical accepted quotes remain reviewable after a new planning revision.
create policy franchise_record_delivery on public.uni_franchise_service_deliveries for insert to authenticated with check(
 created_by=(select auth.uid()) and unipathway_franchise_private.is_centre_director(tenant_id)
 and exists(select 1 from public.uni_franchise_service_requests s
 join public.uni_franchise_service_acceptances a on a.tenant_id=s.tenant_id and a.plan_id=s.plan_id and a.request_id=s.id
 join public.uni_franchise_service_reviews q on q.tenant_id=s.tenant_id and q.plan_id=s.plan_id and q.request_id=s.id and q.id=a.quote_id
 where s.tenant_id=uni_franchise_service_deliveries.tenant_id and s.plan_id=uni_franchise_service_deliveries.plan_id
 and s.id=uni_franchise_service_deliveries.request_id and a.id=uni_franchise_service_deliveries.acceptance_id
 and a.decision='accepted' and q.decision='quoted_for_planning'
 and s.period_end<(now() at time zone 'Asia/Karachi')::date
 and s.service_kind=uni_franchise_service_deliveries.service_kind
 and q.rate_minor=uni_franchise_service_deliveries.rate_minor
 and uni_franchise_service_deliveries.actual_students<=s.requested_students
 and uni_franchise_service_deliveries.actual_minutes<=s.requested_minutes
 and uni_franchise_service_deliveries.charge_minor<=q.quoted_minor)
);
-- No amount may be changed at review. Independent HQ reviews only evidence.
create policy franchise_review_delivery on public.uni_franchise_delivery_reviews for insert to authenticated with check(
 reviewed_by=(select auth.uid()) and unipathway_franchise_private.is_hq()
 and exists(select 1 from public.uni_franchise_service_deliveries d
 join public.uni_franchise_service_acceptances a on a.tenant_id=d.tenant_id and a.plan_id=d.plan_id and a.request_id=d.request_id and a.id=d.acceptance_id
 where d.tenant_id=uni_franchise_delivery_reviews.tenant_id and d.plan_id=uni_franchise_delivery_reviews.plan_id
 and d.request_id=uni_franchise_delivery_reviews.request_id and d.id=uni_franchise_delivery_reviews.delivery_id
 and d.created_by<>(select auth.uid()) and a.created_by<>(select auth.uid()) and a.decision='accepted')
);
-- Append only. No updates/deletes, booking, timesheet approval, invoice,
-- accounting posting or disbursement. Source evidence must be independently checked.
