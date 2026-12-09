-- Source-only managed extension. No project, funding or outcome approval.
DO $preflight$
BEGIN
 IF to_regprocedure('uni_workforce.actor(uuid,text)') IS NULL
 OR to_regclass('uni_workforce.projects') IS NULL OR to_regclass('uni_workforce.gates') IS NULL
 THEN RAISE EXCEPTION 'Verified workforce project foundation required'; END IF;
 IF to_regclass('uni_workforce.evidence_reviews') IS NOT NULL OR to_regclass('uni_workforce.evidence_gates') IS NOT NULL
 OR to_regprocedure('public.get_uni_workforce_evidence(uuid,text,uuid)') IS NOT NULL
 THEN RAISE EXCEPTION 'Existing evidence extension requires reconciliation'; END IF;
END $preflight$;
CREATE TABLE uni_workforce.evidence_gates(
 tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id),enabled boolean NOT NULL DEFAULT false
);
CREATE TABLE uni_workforce.evidence_reviews(
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 project_id uuid NOT NULL REFERENCES uni_workforce.projects(id),
 evidence_kind text NOT NULL CHECK(evidence_kind IN ('demand','curriculum','partner','funding','safeguarding','delivery','outcomes')),
 revision integer NOT NULL CHECK(revision>0),
 project_revision integer NOT NULL CHECK(project_revision>0),
 state text NOT NULL CHECK(state IN ('reviewed','needs_action','withdrawn')),
 review_reference text NOT NULL CHECK(length(btrim(review_reference)) BETWEEN 8 AND 240),
 reviewed_by uuid NOT NULL,reviewed_at timestamptz NOT NULL DEFAULT now(),
 valid_until date,
 PRIMARY KEY(project_id,evidence_kind,revision),
 CHECK((state='reviewed')=(valid_until IS NOT NULL))
);
ALTER TABLE uni_workforce.evidence_gates ENABLE ROW LEVEL SECURITY;
ALTER TABLE uni_workforce.evidence_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON uni_workforce.evidence_gates,uni_workforce.evidence_reviews FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.get_uni_workforce_evidence(p_tenant uuid,p_role text,p_project uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=uni_workforce.actor(p_tenant,p_role);p uni_workforce.projects;
DECLARE enabled boolean:=EXISTS(SELECT 1 FROM uni_workforce.gates g WHERE g.tenant_id=p_tenant AND g.enabled)
 AND EXISTS(SELECT 1 FROM uni_workforce.evidence_gates g WHERE g.tenant_id=p_tenant AND g.enabled);
DECLARE today date:=(now() AT TIME ZONE 'Asia/Karachi')::date;
BEGIN
 IF p_project IS NULL THEN RAISE EXCEPTION 'Select a project'; END IF;
 IF NOT enabled THEN
  RETURN jsonb_build_object('version','unipathway-workforce-evidence-v1','tenant',p_tenant,'actor',u,'role',p_role,'project',p_project,'project_revision',NULL,'evaluated_on',today,'enabled',false,'items','[]'::jsonb);
 END IF;
 SELECT * INTO p FROM uni_workforce.projects WHERE id=p_project AND tenant_id=p_tenant;
 IF NOT FOUND THEN RAISE EXCEPTION 'Project unavailable' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('version','unipathway-workforce-evidence-v1','tenant',p_tenant,'actor',u,'role',p_role,'project',p.id,'project_revision',p.revision,'evaluated_on',today,'enabled',true,
 'items',coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.evidence_kind) FROM (
 SELECT DISTINCT ON (e.evidence_kind) e.evidence_kind,e.revision,e.project_revision,e.state,e.reviewed_at,e.valid_until
 FROM uni_workforce.evidence_reviews e WHERE e.project_id=p.id AND e.tenant_id=p_tenant
 ORDER BY e.evidence_kind,e.revision DESC
 ) r),'[]'::jsonb));
END $fn$;
REVOKE ALL ON FUNCTION public.get_uni_workforce_evidence(uuid,text,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_uni_workforce_evidence(uuid,text,uuid) TO authenticated;

CREATE FUNCTION public.review_uni_workforce_evidence(p_tenant uuid,p_project uuid,p_project_revision integer,p_kind text,p_revision integer,p_state text,p_reference text,p_valid_until date)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=uni_workforce.actor(p_tenant,'centre_director');p uni_workforce.projects;r uni_workforce.evidence_reviews;
DECLARE next_revision integer;today date:=(now() AT TIME ZONE 'Asia/Karachi')::date;
BEGIN
 PERFORM 1 FROM uni_workforce.gates g WHERE g.tenant_id=p_tenant AND g.enabled FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Workforce project register disabled'; END IF;
 PERFORM 1 FROM uni_workforce.evidence_gates g WHERE g.tenant_id=p_tenant AND g.enabled FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Evidence reviews disabled'; END IF;
 IF p_kind IS NULL OR p_kind NOT IN ('demand','curriculum','partner','funding','safeguarding','delivery','outcomes')
 OR p_state IS NULL OR p_state NOT IN ('reviewed','needs_action','withdrawn')
 OR p_revision IS NULL OR p_revision<0 OR p_revision>=2147483647
 OR p_project_revision IS NULL OR p_project_revision<1
 OR p_reference IS NULL OR length(btrim(p_reference)) NOT BETWEEN 8 AND 240 OR p_reference ~ '[[:cntrl:]]'
 OR (p_state='reviewed' AND (p_valid_until IS NULL OR p_valid_until<today OR p_valid_until>today+365))
 OR (p_state<>'reviewed' AND p_valid_until IS NOT NULL)
 THEN RAISE EXCEPTION 'Review reference, state and valid date required'; END IF;
 SELECT * INTO p FROM uni_workforce.projects WHERE id=p_project AND tenant_id=p_tenant FOR UPDATE;
 IF NOT FOUND OR p.revision<>p_project_revision OR p.stage IN ('closed','withdrawn')
 THEN RAISE EXCEPTION 'Refresh current open project'; END IF;
 SELECT * INTO r FROM uni_workforce.evidence_reviews WHERE project_id=p.id AND tenant_id=p_tenant AND evidence_kind=p_kind ORDER BY revision DESC LIMIT 1;
 IF coalesce(r.revision,0)<>p_revision THEN RAISE EXCEPTION 'Refresh evidence revision'; END IF;
 next_revision:=p_revision+1;
 INSERT INTO uni_workforce.evidence_reviews(tenant_id,project_id,evidence_kind,revision,project_revision,state,review_reference,reviewed_by,valid_until)
 VALUES(p_tenant,p.id,p_kind,next_revision,p.revision,p_state,btrim(p_reference),u,p_valid_until);
 RETURN jsonb_build_object('project',p.id,'project_revision',p.revision,'evidence_kind',p_kind,'revision',next_revision,'state',p_state,'valid_until',p_valid_until);
END $fn$;
REVOKE ALL ON FUNCTION public.review_uni_workforce_evidence(uuid,uuid,integer,text,integer,text,text,date) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.review_uni_workforce_evidence(uuid,uuid,integer,text,integer,text,text,date) TO authenticated;
