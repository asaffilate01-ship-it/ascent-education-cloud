-- Source-only managed forward specification. No live schema install or seed.
DO $preflight$
BEGIN
 IF to_regprocedure('public.unipathway_institutional_access()') IS NULL
 OR to_regclass('public.tenants') IS NULL OR to_regclass('public.profiles') IS NULL OR to_regclass('public.user_roles') IS NULL
 THEN RAISE EXCEPTION 'Verified institutional identity foundation required'; END IF;
 IF to_regnamespace('uni_workforce') IS NOT NULL THEN RAISE EXCEPTION 'Existing workforce register requires reconciliation'; END IF;
END $preflight$;
CREATE SCHEMA uni_workforce;
REVOKE ALL ON SCHEMA uni_workforce FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE uni_workforce.gates(
 tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id), enabled boolean NOT NULL DEFAULT false
);
CREATE TABLE uni_workforce.projects(
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL REFERENCES public.tenants(id),created_by uuid NOT NULL,
 title text NOT NULL CHECK(length(btrim(title)) BETWEEN 5 AND 160),
 organisation_label text NOT NULL CHECK(length(btrim(organisation_label)) BETWEEN 2 AND 160),
 sector text NOT NULL CHECK(sector IN ('technology','finance','manufacturing','education','hospitality','energy','community')),
 funding_route text NOT NULL CHECK(funding_route IN ('employer','csr','development','cofunded','unconfirmed')),
 learner_target integer NOT NULL CHECK(learner_target BETWEEN 1 AND 10000),
 teaching_weeks integer NOT NULL CHECK(teaching_weeks BETWEEN 1 AND 52),
 weekly_hours integer NOT NULL CHECK(weekly_hours BETWEEN 1 AND 40),
 completion_target integer NOT NULL CHECK(completion_target BETWEEN 0 AND 100),
 stage text NOT NULL DEFAULT 'prospect' CHECK(stage IN ('prospect','scoping','due_diligence','contract_review','delivery_planning','closed','withdrawn')),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX uni_workforce_projects_centre ON uni_workforce.projects(tenant_id,updated_at DESC,id);
CREATE TABLE uni_workforce.events(
 project_id uuid NOT NULL REFERENCES uni_workforce.projects(id),revision integer NOT NULL,
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),actor uuid NOT NULL,
 from_stage text,to_stage text NOT NULL,review_reference text,recorded_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(project_id,revision)
);
ALTER TABLE uni_workforce.gates ENABLE ROW LEVEL SECURITY;
ALTER TABLE uni_workforce.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE uni_workforce.events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA uni_workforce FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION uni_workforce.actor(p_tenant uuid,p_role text)
RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=auth.uid();
BEGIN
 IF u IS NULL OR p_tenant IS NULL OR p_role IS NULL OR p_role NOT IN ('centre_director','admissions_admin')
 OR public.unipathway_institutional_access() IS DISTINCT FROM TRUE
 OR NOT EXISTS(SELECT 1 FROM public.tenants t WHERE t.id=p_tenant AND t.slug='unipathway' AND t.status::text='active')
 OR (SELECT count(*) FROM public.profiles p WHERE p.user_id=u)<>1
 OR NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.user_id=u AND p.tenant_id=p_tenant)
 OR NOT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=u AND r.tenant_id=p_tenant AND r.role::text=p_role)
 THEN RAISE EXCEPTION 'Verified institutional centre role required' USING ERRCODE='42501'; END IF;
 RETURN u;
END $fn$;
REVOKE ALL ON FUNCTION uni_workforce.actor(uuid,text) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.get_uni_workforce_projects(p_tenant uuid,p_role text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=uni_workforce.actor(p_tenant,p_role);
DECLARE active boolean:=EXISTS(SELECT 1 FROM uni_workforce.gates g WHERE g.tenant_id=p_tenant AND g.enabled);
BEGIN
 RETURN jsonb_build_object('version','unipathway-workforce-v1','tenant',p_tenant,'actor',u,'role',p_role,'enabled',active,
 'items',CASE WHEN NOT active THEN '[]'::jsonb ELSE coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.updated_at DESC,r.id) FROM (
 SELECT id,title,organisation_label,sector,funding_route,learner_target,teaching_weeks,weekly_hours,completion_target,stage,revision,updated_at
 FROM uni_workforce.projects WHERE tenant_id=p_tenant ORDER BY updated_at DESC,id LIMIT 51
 )r),'[]'::jsonb) END);
END $fn$;
REVOKE ALL ON FUNCTION public.get_uni_workforce_projects(uuid,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_uni_workforce_projects(uuid,text) TO authenticated;

-- Fixed idempotency key and immutable planning fields. No client-supplied
-- stage, approval, user, timestamp, funds-received or outcome assertions.
CREATE FUNCTION public.create_uni_workforce_project(p_tenant uuid,p_request uuid,p_payload jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=uni_workforce.actor(p_tenant,'centre_director'); r uni_workforce.projects; inserted uuid;
DECLARE title_value text;organisation_value text; sector_value text;funding_value text;
DECLARE learners integer;weeks integer;hours integer;target integer;
BEGIN
 PERFORM 1 FROM uni_workforce.gates g WHERE g.tenant_id=p_tenant AND g.enabled FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Workforce project register is disabled'; END IF;
 IF p_request IS NULL OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object'
 OR NOT (p_payload ?& ARRAY['title','organisation_label','sector','funding_route','learner_target','teaching_weeks','weekly_hours','completion_target'])
 OR (SELECT count(*) FROM jsonb_object_keys(p_payload))<>8
 OR EXISTS(SELECT 1 FROM jsonb_each(p_payload) e WHERE e.key IN ('title','organisation_label','sector','funding_route') AND jsonb_typeof(e.value)<>'string')
 OR EXISTS(SELECT 1 FROM jsonb_each(p_payload) e WHERE e.key IN ('learner_target','teaching_weeks','weekly_hours','completion_target') AND (jsonb_typeof(e.value)<>'number' OR e.value::text !~ '^(0|[1-9][0-9]{0,4})$'))
 THEN RAISE EXCEPTION 'Invalid bounded planning brief'; END IF;
 title_value:=btrim(p_payload->>'title');organisation_value:=btrim(p_payload->>'organisation_label');sector_value:=p_payload->>'sector';funding_value:=p_payload->>'funding_route';
 learners:=(p_payload->>'learner_target')::integer;weeks:=(p_payload->>'teaching_weeks')::integer;hours:=(p_payload->>'weekly_hours')::integer;target:=(p_payload->>'completion_target')::integer;
 IF title_value ~ '[[:cntrl:]]' OR organisation_value ~ '[[:cntrl:]]' THEN RAISE EXCEPTION 'Invalid planning labels'; END IF;
 INSERT INTO uni_workforce.projects(id,tenant_id,created_by,title,organisation_label,sector,funding_route,learner_target,teaching_weeks,weekly_hours,completion_target)
 VALUES(p_request,p_tenant,u,title_value,organisation_value,sector_value,funding_value,learners,weeks,hours,target)
 ON CONFLICT(id) DO NOTHING RETURNING id INTO inserted;
 IF inserted IS NOT NULL THEN
  INSERT INTO uni_workforce.events(project_id,revision,tenant_id,actor,from_stage,to_stage) VALUES(inserted,1,p_tenant,u,NULL,'prospect');
  RETURN inserted;
 END IF;
 SELECT * INTO r FROM uni_workforce.projects WHERE id=p_request AND tenant_id=p_tenant AND created_by=u;
 IF NOT FOUND OR (r.title,r.organisation_label,r.sector,r.funding_route,r.learner_target,r.teaching_weeks,r.weekly_hours,r.completion_target)
 IS DISTINCT FROM (title_value,organisation_value,sector_value,funding_value,learners,weeks,hours,target)
 THEN RAISE EXCEPTION 'Planning request conflict; refresh register'; END IF;
 RETURN r.id;
END $fn$;
REVOKE ALL ON FUNCTION public.create_uni_workforce_project(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.create_uni_workforce_project(uuid,uuid,jsonb) TO authenticated;

-- Project workflow only, not a funding award, executed contract or outcome.
CREATE FUNCTION public.advance_uni_workforce_project(p_tenant uuid,p_project uuid,p_revision integer,p_stage text,p_reference text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=uni_workforce.actor(p_tenant,'centre_director'); r uni_workforce.projects;
BEGIN
 PERFORM 1 FROM uni_workforce.gates g WHERE g.tenant_id=p_tenant AND g.enabled FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Workforce project register is disabled'; END IF;
 IF p_revision IS NULL OR p_revision<1 OR p_stage IS NULL OR p_reference IS NULL OR length(btrim(p_reference)) NOT BETWEEN 8 AND 240
 OR p_reference ~ '[[:cntrl:]]' THEN RAISE EXCEPTION 'Reviewed stage reference required'; END IF;
 SELECT * INTO r FROM uni_workforce.projects WHERE id=p_project AND tenant_id=p_tenant FOR UPDATE;
 IF NOT FOUND OR r.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Refresh project revision'; END IF;
 IF NOT ((r.stage='prospect' AND p_stage='scoping') OR (r.stage='scoping' AND p_stage='due_diligence')
 OR (r.stage='due_diligence' AND p_stage='contract_review') OR (r.stage='contract_review' AND p_stage='delivery_planning')
 OR (r.stage='delivery_planning' AND p_stage='closed') OR (r.stage NOT IN ('closed','withdrawn') AND p_stage='withdrawn'))
 THEN RAISE EXCEPTION 'Invalid workforce stage transition'; END IF;
 INSERT INTO uni_workforce.events(project_id,revision,tenant_id,actor,from_stage,to_stage,review_reference)
 VALUES(r.id,r.revision+1,p_tenant,u,r.stage,p_stage,btrim(p_reference));
 UPDATE uni_workforce.projects SET revision=r.revision+1,stage=p_stage,updated_at=now() WHERE id=r.id AND tenant_id=p_tenant;
 RETURN jsonb_build_object('id',r.id,'revision',r.revision+1,'stage',p_stage);
END $fn$;
REVOKE ALL ON FUNCTION public.advance_uni_workforce_project(uuid,uuid,integer,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.advance_uni_workforce_project(uuid,uuid,integer,text,text) TO authenticated;
