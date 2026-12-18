-- Reviewed one-time forward candidate for public certificate status verification.
-- This lookup is intentionally public; return only a minimal status, not names or grades.
-- Never enable issuance or create certificate records here.
CREATE SCHEMA unipathway_certificate_status;
REVOKE ALL ON SCHEMA unipathway_certificate_status FROM PUBLIC;
GRANT USAGE ON SCHEMA unipathway_certificate_status TO anon,authenticated;

CREATE FUNCTION unipathway_certificate_status.lookup(p_number text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE c public.certificate_verifications%ROWTYPE; n text; today date; result text;
BEGIN
 n:=upper(btrim(p_number));today:=(now() AT TIME ZONE 'UTC')::date;
 IF n IS NULL OR n!~'^[A-Z0-9][A-Z0-9._/-]{2,79}$' THEN RAISE EXCEPTION 'Enter a valid certificate reference' USING ERRCODE='22023'; END IF;
 SELECT * INTO c FROM public.certificate_verifications WHERE certificate_number=n;
 IF NOT FOUND THEN
  RETURN jsonb_build_object('certificate_number',n,'status','not_found','checked_on',today);
 END IF;
 IF c.tenant_id IS NULL OR c.issue_date>today OR (c.expiry_date IS NOT NULL AND c.expiry_date<c.issue_date) THEN result:='review_required';
 ELSIF c.status='revoked' THEN result:='revoked';
 ELSIF c.status='expired' OR (c.expiry_date IS NOT NULL AND c.expiry_date<today) THEN result:='expired';
 ELSIF c.status='valid' THEN result:='valid';
 ELSE result:='review_required';
 END IF;
 RETURN jsonb_build_object('certificate_number',n,'status',result,'checked_on',today);
END $$;
REVOKE ALL ON FUNCTION unipathway_certificate_status.lookup(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION unipathway_certificate_status.lookup(text) TO anon,authenticated;
CREATE FUNCTION public.verify_unipathway_certificate_status(p_number text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$SELECT unipathway_certificate_status.lookup(p_number)$$;
REVOKE ALL ON FUNCTION public.verify_unipathway_certificate_status(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.verify_unipathway_certificate_status(text) TO anon,authenticated;

-- Remove the old unrestricted full-row public RPC; retain staff table permissions and existing RLS.
DO $$
BEGIN
 IF to_regprocedure('public.verify_certificate(text)') IS NOT NULL THEN
  EXECUTE 'REVOKE ALL ON FUNCTION public.verify_certificate(text) FROM PUBLIC,anon,authenticated';
 END IF;
END $$;
ALTER TABLE public.certificate_verifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.certificate_verifications FROM PUBLIC,anon;
NOTIFY pgrst,'reload schema';
-- REVIEW-ONLY forward candidate. Do not run on an unidentified/legacy host.
-- Requires the existing core learning ACL, structured lessons and tenant role schema.
-- Never enable a centre publication gate until independent academic and live access acceptance.
DO $$ BEGIN
 IF to_regclass('public.unipathway_lessons') IS NULL OR to_regclass('public.unipathway_lesson_revisions') IS NULL OR to_regclass('public.user_roles') IS NULL
 OR to_regprocedure('unipathway_acl.module_access(uuid,uuid,boolean)') IS NULL THEN RAISE EXCEPTION 'January pack prerequisites missing'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.unipathway_lessons'::regclass AND tgname='lesson_revision' AND tgenabled IN ('O','A'))
 OR NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.unipathway_lessons'::regclass AND tgname='lesson_snapshot' AND tgenabled IN ('O','A')) THEN
 RAISE EXCEPTION 'Existing revision/snapshot triggers required'; END IF;
END $$;
CREATE SCHEMA unipathway_january_pack;
REVOKE ALL ON SCHEMA unipathway_january_pack FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA unipathway_january_pack TO authenticated;
CREATE TABLE unipathway_january_pack.targets(id text PRIMARY KEY,codes text[] NOT NULL);
INSERT INTO unipathway_january_pack.targets VALUES
 ('school-linear',ARRAY[ ]::text[]),
 ('school-physics',ARRAY[ ]::text[]),
 ('school-chemistry',ARRAY[ ]::text[]),
 ('school-biology',ARRAY[ ]::text[]),
 ('school-english',ARRAY[ ]::text[]),
 ('school-commerce',ARRAY[ ]::text[]),
 ('school-computing',ARRAY[ ]::text[]),
 ('ielts-speaking',ARRAY['UP-IELTS-ACADEMIC-W06','UP-IELTS-GENERAL-W06' ]::text[]),
 ('ielts-writing',ARRAY['UP-IELTS-ACADEMIC-W05','UP-IELTS-GENERAL-W05' ]::text[]),
 ('ielts-reading',ARRAY['UP-IELTS-ACADEMIC-W03','UP-IELTS-GENERAL-W03' ]::text[]),
 ('ielts-listening',ARRAY['UP-IELTS-ACADEMIC-W02','UP-IELTS-GENERAL-W02' ]::text[]),
 ('acca-double-entry',ARRAY[ ]::text[]),
 ('acca-accruals',ARRAY[ ]::text[]),
 ('acca-cost-volume',ARRAY[ ]::text[]),
 ('acca-controls',ARRAY[ ]::text[]),
 ('tech-python',ARRAY[ ]::text[]),
 ('tech-web',ARRAY[ ]::text[]),
 ('tech-sql',ARRAY[ ]::text[]),
 ('tech-cloud',ARRAY[ ]::text[]),
 ('tech-network',ARRAY[ ]::text[]),
 ('tech-excel',ARRAY[ ]::text[]),
 ('tech-ml',ARRAY[ ]::text[]),
 ('tech-rag',ARRAY[ ]::text[]),
 ('tech-agent',ARRAY[ ]::text[]),
 ('jan-school-rate',ARRAY[ ]::text[]),
 ('jan-school-circuits',ARRAY[ ]::text[]),
 ('jan-school-dilution',ARRAY[ ]::text[]),
 ('jan-school-enzyme',ARRAY[ ]::text[]),
 ('jan-school-synthesis',ARRAY[ ]::text[]),
 ('jan-school-boolean',ARRAY[ ]::text[]),
 ('jan-ielts-diagnostic',ARRAY['UP-IELTS-ACADEMIC-W01','UP-IELTS-GENERAL-W01' ]::text[]),
 ('jan-ielts-task1-academic',ARRAY['UP-IELTS-ACADEMIC-W04' ]::text[]),
 ('jan-ielts-task1-general',ARRAY['UP-IELTS-GENERAL-W04' ]::text[]),
 ('jan-ielts-error-review',ARRAY['UP-IELTS-ACADEMIC-W07','UP-IELTS-GENERAL-W07' ]::text[]),
 ('jan-ielts-readiness',ARRAY['UP-IELTS-ACADEMIC-W08','UP-IELTS-GENERAL-W08' ]::text[]),
 ('jan-acca-nrv',ARRAY[ ]::text[]),
 ('jan-acca-receivables',ARRAY[ ]::text[]),
 ('jan-acca-makebuy',ARRAY[ ]::text[]),
 ('jan-acca-liquidity',ARRAY[ ]::text[]),
 ('jan-tech-phishing',ARRAY[ ]::text[]),
 ('jan-tech-git',ARRAY[ ]::text[]),
 ('jan-tech-api',ARRAY[ ]::text[]),
 ('jan-tech-transaction',ARRAY[ ]::text[]),
 ('jan-tech-ai-eval',ARRAY[ ]::text[]),
 ('jan-ielts-goals',ARRAY['UP-IELTS-ACADEMIC-W01','UP-IELTS-GENERAL-W01' ]::text[]),
 ('jan-ielts-vocabulary',ARRAY['UP-IELTS-ACADEMIC-W01','UP-IELTS-GENERAL-W01' ]::text[]),
 ('jan-ielts-listen-map',ARRAY['UP-IELTS-ACADEMIC-W02','UP-IELTS-GENERAL-W02' ]::text[]),
 ('jan-ielts-listen-forms',ARRAY['UP-IELTS-ACADEMIC-W02','UP-IELTS-GENERAL-W02' ]::text[]),
 ('jan-ielts-headings',ARRAY['UP-IELTS-ACADEMIC-W03','UP-IELTS-GENERAL-W03' ]::text[]),
 ('jan-ielts-reading-time',ARRAY['UP-IELTS-ACADEMIC-W03','UP-IELTS-GENERAL-W03' ]::text[]),
 ('jan-ielts-academic-process',ARRAY['UP-IELTS-ACADEMIC-W04' ]::text[]),
 ('jan-ielts-academic-compare',ARRAY['UP-IELTS-ACADEMIC-W04' ]::text[]),
 ('jan-ielts-general-complaint',ARRAY['UP-IELTS-GENERAL-W04' ]::text[]),
 ('jan-ielts-general-invite',ARRAY['UP-IELTS-GENERAL-W04' ]::text[]),
 ('jan-ielts-counterargument',ARRAY['UP-IELTS-ACADEMIC-W05','UP-IELTS-GENERAL-W05' ]::text[]),
 ('jan-ielts-edit',ARRAY['UP-IELTS-ACADEMIC-W05','UP-IELTS-GENERAL-W05' ]::text[]),
 ('jan-ielts-long-turn',ARRAY['UP-IELTS-ACADEMIC-W06','UP-IELTS-GENERAL-W06' ]::text[]),
 ('jan-ielts-discussion',ARRAY['UP-IELTS-ACADEMIC-W06','UP-IELTS-GENERAL-W06' ]::text[]),
 ('jan-ielts-timed-listening',ARRAY['UP-IELTS-ACADEMIC-W07','UP-IELTS-GENERAL-W07' ]::text[]),
 ('jan-ielts-revision-transfer',ARRAY['UP-IELTS-ACADEMIC-W07','UP-IELTS-GENERAL-W07' ]::text[]),
 ('jan-ielts-progress',ARRAY['UP-IELTS-ACADEMIC-W08','UP-IELTS-GENERAL-W08' ]::text[]),
 ('jan-ielts-next-plan',ARRAY['UP-IELTS-ACADEMIC-W08','UP-IELTS-GENERAL-W08' ]::text[]);
CREATE TABLE unipathway_january_pack.gates(
 tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id),
 enabled boolean NOT NULL DEFAULT false,
 release_note text NOT NULL CHECK(length(btrim(release_note)) BETWEEN 20 AND 500)
);
-- Non-IELTS module destinations have no verified template codes. A separate
-- managed academic acceptance record binds the exact current programme and module.
-- Never seed these from a title or from client-selected draft data.
CREATE TABLE unipathway_january_pack.module_approvals(
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 programme_id uuid NOT NULL REFERENCES public.programmes(id),
 module_id uuid NOT NULL REFERENCES public.modules(id),
 pack_id text NOT NULL REFERENCES unipathway_january_pack.targets(id),
 approval_reference text NOT NULL CHECK(length(btrim(approval_reference)) BETWEEN 20 AND 500),
 valid_until timestamptz NOT NULL,
 PRIMARY KEY(tenant_id,module_id,pack_id)
);
CREATE TABLE unipathway_january_pack.reviews(
 lesson_id uuid NOT NULL REFERENCES public.unipathway_lessons(id),
 revision integer NOT NULL,
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 module_id uuid NOT NULL REFERENCES public.modules(id),
 pack_id text NOT NULL REFERENCES unipathway_january_pack.targets(id),
 reviewer_id uuid NOT NULL,
 reviewed_at timestamptz NOT NULL DEFAULT now(),
 review_note text NOT NULL CHECK(length(btrim(review_note)) BETWEEN 20 AND 500),
 PRIMARY KEY(lesson_id,revision),
 FOREIGN KEY(lesson_id,revision) REFERENCES public.unipathway_lesson_revisions(lesson_id,revision)
);
ALTER TABLE unipathway_january_pack.targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_january_pack.gates ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_january_pack.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_january_pack.module_approvals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA unipathway_january_pack FROM PUBLIC,anon,authenticated;
CREATE FUNCTION unipathway_january_pack.refs(body text) RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT coalesce(array_agg(btrim(substr(ltrim(line,E' \t'),length('January teaching pack reference:')+1),E' \t\r') ORDER BY n),ARRAY[]::text[])
 FROM regexp_split_to_table(body,E'\n') WITH ORDINALITY AS x(line,n)
 WHERE ltrim(line,E' \t') LIKE 'January teaching pack reference:%'
$$;
-- Existing marked lessons must be reconciled, never silently adopted or republished.
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.unipathway_lessons l WHERE cardinality(unipathway_january_pack.refs(l.body))>0) THEN
  RAISE EXCEPTION 'Existing January pack references require a reviewed adoption plan';
 END IF;
END $$;
CREATE UNIQUE INDEX january_pack_active_reference ON public.unipathway_lessons
 (tenant_id,module_id,((unipathway_january_pack.refs(body))[1]))
 WHERE status<>'archived' AND cardinality(unipathway_january_pack.refs(body))>0;
CREATE FUNCTION unipathway_january_pack.destination(t uuid,m uuid,k text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.modules x JOIN public.programmes p ON p.id=x.programme_id AND p.tenant_id=x.tenant_id
 JOIN unipathway_january_pack.targets a ON a.id=k
 WHERE x.id=m AND x.tenant_id=t AND
 CASE WHEN cardinality(a.codes)>0 THEN
  x.code=ANY(a.codes) AND p.awarding_body::text='INDEPENDENT_PREPARATION' AND p.course_number=left(x.code,length(x.code)-4)
 ELSE coalesce(x.code,'') NOT LIKE 'UP-IELTS-%' AND coalesce(p.course_number,'') NOT LIKE 'UP-IELTS-%' END)
$$;
CREATE FUNCTION unipathway_january_pack.publication_destination(t uuid,m uuid,k text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(unipathway_january_pack.destination(t,m,k),false) AND EXISTS(
 SELECT 1 FROM unipathway_january_pack.targets a WHERE a.id=k AND
 (cardinality(a.codes)>0 OR EXISTS(
 SELECT 1 FROM unipathway_january_pack.module_approvals v
 JOIN public.modules x ON x.id=v.module_id AND x.tenant_id=v.tenant_id AND x.programme_id=v.programme_id
 JOIN public.programmes p ON p.id=x.programme_id AND p.tenant_id=x.tenant_id
 WHERE v.tenant_id=t AND v.module_id=m AND v.pack_id=k AND v.valid_until>now())))
$$;
CREATE FUNCTION unipathway_january_pack.assigned_tutor(t uuid,m uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND t=public.get_user_tenant_id(auth.uid())
 AND unipathway_acl.module_access(m,t,true)
 AND EXISTS(SELECT 1 FROM public.modules x WHERE x.id=m AND x.tenant_id=t AND x.lecturer_id=auth.uid())
 AND EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.tenant_id=t AND r.role::text='lecturer')
$$;
CREATE FUNCTION unipathway_january_pack.guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE old_refs text[]:=ARRAY[]::text[]; new_refs text[]; k text;
BEGIN
 new_refs:=unipathway_january_pack.refs(NEW.body);
 IF TG_OP='UPDATE' THEN old_refs:=unipathway_january_pack.refs(OLD.body); END IF;
 IF cardinality(old_refs)=0 AND cardinality(new_refs)=0 THEN RETURN NEW; END IF;
 IF auth.uid() IS NULL OR NOT coalesce(unipathway_acl.module_access(NEW.module_id,NEW.tenant_id,true),false) THEN RAISE EXCEPTION 'Module assignment required' USING ERRCODE='42501'; END IF;
 IF cardinality(new_refs)<>1 OR (cardinality(old_refs)>0 AND old_refs<>new_refs) THEN RAISE EXCEPTION 'January pack reference is immutable' USING ERRCODE='42501'; END IF;
 k:=new_refs[1];
 IF NOT EXISTS(SELECT 1 FROM unipathway_january_pack.targets a WHERE a.id=k) THEN RAISE EXCEPTION 'Unknown January pack reference'; END IF;
 IF NEW.status<>'archived' AND NOT unipathway_january_pack.destination(NEW.tenant_id,NEW.module_id,k) THEN RAISE EXCEPTION 'January pack destination mismatch' USING ERRCODE='42501'; END IF;
 IF NEW.status='published' THEN
  IF TG_OP<>'UPDATE' THEN RAISE EXCEPTION 'Save and review a January draft first' USING ERRCODE='42501'; END IF;
  IF OLD.status<>'draft' OR cardinality(old_refs)<>1 OR strpos(NEW.body,'[TUTOR PREPARATION REQUIRED]')>0
   OR ROW(NEW.title,NEW.body,NEW.position,NEW.video_url,NEW.transcript,NEW.resource_url) IS DISTINCT FROM ROW(OLD.title,OLD.body,OLD.position,OLD.video_url,OLD.transcript,OLD.resource_url)
   OR NOT coalesce(unipathway_january_pack.publication_destination(OLD.tenant_id,OLD.module_id,k),false)
   OR NOT coalesce(unipathway_january_pack.assigned_tutor(OLD.tenant_id,OLD.module_id),false)
   OR NOT EXISTS(SELECT 1 FROM unipathway_january_pack.gates g WHERE g.tenant_id=OLD.tenant_id AND g.enabled)
   OR NOT EXISTS(SELECT 1 FROM unipathway_january_pack.reviews r WHERE r.lesson_id=OLD.id AND r.revision=OLD.revision AND r.tenant_id=OLD.tenant_id AND r.module_id=OLD.module_id AND r.pack_id=k AND r.reviewer_id=auth.uid()) THEN
    RAISE EXCEPTION 'Exact saved revision and assigned tutor review required' USING ERRCODE='42501';
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER january_pack_guard BEFORE INSERT OR UPDATE ON public.unipathway_lessons
 FOR EACH ROW EXECUTE FUNCTION unipathway_january_pack.guard();
CREATE FUNCTION unipathway_january_pack.readiness(t uuid,m uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT coalesce(unipathway_acl.module_access(m,t,true),false) THEN RAISE EXCEPTION 'Module assignment required' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('contract','january-pack-review.v1','tenant_id',t,'module_id',m,
 'draft_ready',(EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.unipathway_lessons'::regclass AND tgname='january_pack_guard' AND tgfoid='unipathway_january_pack.guard()'::regprocedure AND tgenabled IN ('O','A'))
 AND EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.unipathway_lessons'::regclass AND tgname='lesson_revision' AND tgfoid='unipathway_acl.lesson_revision()'::regprocedure AND tgenabled IN ('O','A'))
 AND EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.unipathway_lessons'::regclass AND tgname='lesson_snapshot' AND tgfoid='unipathway_acl.lesson_snapshot()'::regprocedure AND tgenabled IN ('O','A'))),
 'publish_enabled',coalesce(unipathway_january_pack.assigned_tutor(t,m),false) AND EXISTS(SELECT 1 FROM unipathway_january_pack.gates g WHERE g.tenant_id=t AND g.enabled));
END $$;
CREATE FUNCTION unipathway_january_pack.publish(t uuid,m uuid,lid uuid,expected_revision integer,note text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE l public.unipathway_lessons; k text; rr text[];
BEGIN
 IF NOT coalesce(unipathway_january_pack.assigned_tutor(t,m),false) OR NOT EXISTS(SELECT 1 FROM unipathway_january_pack.gates g WHERE g.tenant_id=t AND g.enabled)
 OR note IS NULL OR length(btrim(note)) NOT BETWEEN 20 AND 500
 OR NOT (EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.unipathway_lessons'::regclass AND tgname='january_pack_guard' AND tgfoid='unipathway_january_pack.guard()'::regprocedure AND tgenabled IN ('O','A'))
 AND EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.unipathway_lessons'::regclass AND tgname='lesson_revision' AND tgfoid='unipathway_acl.lesson_revision()'::regprocedure AND tgenabled IN ('O','A'))
 AND EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.unipathway_lessons'::regclass AND tgname='lesson_snapshot' AND tgfoid='unipathway_acl.lesson_snapshot()'::regprocedure AND tgenabled IN ('O','A'))) THEN
 RAISE EXCEPTION 'Assigned tutor, enabled centre and review note required' USING ERRCODE='42501'; END IF;
 SELECT * INTO l FROM public.unipathway_lessons x WHERE x.id=lid AND x.tenant_id=t AND x.module_id=m FOR UPDATE;
 IF NOT FOUND OR l.status<>'draft' OR l.revision IS DISTINCT FROM expected_revision OR strpos(l.body,'[TUTOR PREPARATION REQUIRED]')>0 THEN RAISE EXCEPTION 'Review the current saved draft first' USING ERRCODE='42501'; END IF;
 rr:=unipathway_january_pack.refs(l.body);
 IF cardinality(rr)<>1 OR NOT unipathway_january_pack.destination(t,m,rr[1]) THEN RAISE EXCEPTION 'January pack destination mismatch' USING ERRCODE='42501'; END IF;
 k:=rr[1];
 IF NOT coalesce(unipathway_january_pack.publication_destination(t,m,k),false) THEN
  RAISE EXCEPTION 'Current academic module mapping required for this January pack lesson' USING ERRCODE='42501'; END IF;
 INSERT INTO unipathway_january_pack.reviews(lesson_id,revision,tenant_id,module_id,pack_id,reviewer_id,review_note)
 VALUES(l.id,l.revision,t,m,k,auth.uid(),btrim(note));
 UPDATE public.unipathway_lessons x SET status='published' WHERE x.id=l.id AND x.revision=expected_revision RETURNING * INTO l;
 IF NOT FOUND OR l.status<>'published' OR l.revision<>expected_revision+1 THEN RAISE EXCEPTION 'Publication receipt mismatch'; END IF;
 RETURN to_jsonb(l);
END $$;
CREATE FUNCTION public.get_unipathway_january_pack_review(t uuid,m uuid) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
 SELECT unipathway_january_pack.readiness(t,m)
$$;
CREATE FUNCTION public.publish_unipathway_january_pack(t uuid,m uuid,lid uuid,expected_revision integer,note text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
 SELECT unipathway_january_pack.publish(t,m,lid,expected_revision,note)
$$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA unipathway_january_pack FROM PUBLIC,anon,authenticated;
-- The immutable extractor is needed by the expression index for permitted writes.
GRANT EXECUTE ON FUNCTION unipathway_january_pack.refs(text),unipathway_january_pack.readiness(uuid,uuid),unipathway_january_pack.publish(uuid,uuid,uuid,integer,text) TO authenticated;
REVOKE ALL ON FUNCTION public.get_unipathway_january_pack_review(uuid,uuid),public.publish_unipathway_january_pack(uuid,uuid,uuid,integer,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.get_unipathway_january_pack_review(uuid,uuid),public.publish_unipathway_january_pack(uuid,uuid,uuid,integer,text) TO authenticated;
-- FIRST transaction only. Commit through the approved migration ledger before installing
-- the separate provision candidate. This sentinel means NO external awarding body.
-- Do not insert a programme, change an existing award or use this label as accreditation.
ALTER TYPE public.awarding_body ADD VALUE IF NOT EXISTS 'INDEPENDENT_PREPARATION';

-- Block use of the sentinel in the interval between the two committed migrations.
CREATE FUNCTION public.unipathway_preparation_type_pending_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $f$
BEGIN
 IF NEW.awarding_body::text='INDEPENDENT_PREPARATION' THEN RAISE EXCEPTION 'Independent preparation provisioning migration not installed';END IF;
 RETURN NEW;
END $f$;
REVOKE ALL ON FUNCTION public.unipathway_preparation_type_pending_guard() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER unipathway_preparation_type_pending BEFORE INSERT OR UPDATE OF awarding_body ON public.programmes FOR EACH ROW EXECUTE FUNCTION public.unipathway_preparation_type_pending_guard();
