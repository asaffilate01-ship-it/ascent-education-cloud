-- REVIEW-ONLY forward correction: enforce approved institutional session on
-- existing January pack private definer paths. Run after identity, overlay and
-- January pack foundation through the authorised managed migration process.
-- Do not enable any centre gate. No lesson, approval or learner records changed.
BEGIN;
DO $require$
BEGIN
 IF to_regprocedure('unipathway_identity.session_approved()') IS NULL
 OR to_regprocedure('unipathway_january_pack.assigned_tutor(uuid,uuid)') IS NULL
 OR to_regprocedure('unipathway_january_pack.guard()') IS NULL
 OR to_regprocedure('unipathway_january_pack.readiness(uuid,uuid)') IS NULL THEN
  RAISE EXCEPTION 'Institutional identity and January review foundation required';
 END IF;
END $require$;
-- The overlay is installed before the January pack. Verify the actual learning
-- surfaces, not just a policy marker on an unrelated table.
CREATE FUNCTION unipathway_january_pack.overlay_ready() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT count(*)=3 FROM pg_catalog.pg_policies p
 JOIN pg_catalog.pg_namespace n ON n.nspname=p.schemaname
 JOIN pg_catalog.pg_class c ON c.relnamespace=n.oid AND c.relname=p.tablename
 WHERE p.schemaname='public' AND p.tablename IN ('unipathway_lessons','unipathway_lesson_revisions','unipathway_lesson_progress')
 AND c.relrowsecurity AND p.policyname='unipathway_approved_mfa_session'
 AND p.permissive='RESTRICTIVE' AND p.cmd='ALL' AND 'authenticated'=ANY(p.roles)
 AND position('unipathway_identity.session_approved' IN p.qual)>0
 AND position('unipathway_identity.session_approved' IN p.with_check)>0
$$;
REVOKE ALL ON FUNCTION unipathway_january_pack.overlay_ready() FROM PUBLIC,anon,authenticated;
DO $overlay$
BEGIN
 IF NOT unipathway_january_pack.overlay_ready() THEN
  RAISE EXCEPTION 'Learning lesson, revision and progress institutional overlay required';
 END IF;
 IF EXISTS(SELECT 1 FROM unipathway_january_pack.gates WHERE enabled) THEN
  RAISE EXCEPTION 'All January centre publication gates must be disabled before correction';
 END IF;
END $overlay$;
CREATE OR REPLACE FUNCTION unipathway_january_pack.assigned_tutor(t uuid,m uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND unipathway_identity.session_approved() IS TRUE AND unipathway_january_pack.overlay_ready() AND t=public.get_user_tenant_id(auth.uid())
 AND unipathway_acl.module_access(m,t,true)
 AND EXISTS(SELECT 1 FROM public.modules x WHERE x.id=m AND x.tenant_id=t AND x.lecturer_id=auth.uid())
 AND EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.tenant_id=t AND r.role::text='lecturer')
$$;
CREATE OR REPLACE FUNCTION unipathway_january_pack.guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE old_refs text[]:=ARRAY[]::text[]; new_refs text[]; k text;
BEGIN
 new_refs:=unipathway_january_pack.refs(NEW.body);
 IF TG_OP='UPDATE' THEN old_refs:=unipathway_january_pack.refs(OLD.body); END IF;
 IF cardinality(old_refs)=0 AND cardinality(new_refs)=0 THEN RETURN NEW; END IF;
 IF auth.uid() IS NULL OR unipathway_identity.session_approved() IS NOT TRUE OR NOT unipathway_january_pack.overlay_ready() OR NOT coalesce(unipathway_acl.module_access(NEW.module_id,NEW.tenant_id,true),false) THEN RAISE EXCEPTION 'Module assignment required' USING ERRCODE='42501'; END IF;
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
CREATE OR REPLACE FUNCTION unipathway_january_pack.readiness(t uuid,m uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE boundary_ready boolean;
BEGIN
 IF auth.uid() IS NULL OR unipathway_identity.session_approved() IS NOT TRUE OR NOT coalesce(unipathway_acl.module_access(m,t,true),false) THEN RAISE EXCEPTION 'Module assignment required' USING ERRCODE='42501'; END IF;
 boundary_ready:=unipathway_january_pack.overlay_ready() AND (EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.unipathway_lessons'::regclass AND tgname='january_pack_guard' AND tgfoid='unipathway_january_pack.guard()'::regprocedure AND tgenabled IN ('O','A'))
 AND EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.unipathway_lessons'::regclass AND tgname='lesson_revision' AND tgfoid='unipathway_acl.lesson_revision()'::regprocedure AND tgenabled IN ('O','A'))
 AND EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.unipathway_lessons'::regclass AND tgname='lesson_snapshot' AND tgfoid='unipathway_acl.lesson_snapshot()'::regprocedure AND tgenabled IN ('O','A')));
 RETURN jsonb_build_object('contract','january-pack-review.v2','tenant_id',t,'module_id',m,
 'draft_ready',boundary_ready,
 'publish_enabled',boundary_ready AND coalesce(unipathway_january_pack.assigned_tutor(t,m),false) AND EXISTS(SELECT 1 FROM unipathway_january_pack.gates g WHERE g.tenant_id=t AND g.enabled));
END $$;
REVOKE ALL ON FUNCTION unipathway_january_pack.assigned_tutor(uuid,uuid),unipathway_january_pack.guard(),unipathway_january_pack.readiness(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION unipathway_january_pack.readiness(uuid,uuid) TO authenticated;
COMMIT;
