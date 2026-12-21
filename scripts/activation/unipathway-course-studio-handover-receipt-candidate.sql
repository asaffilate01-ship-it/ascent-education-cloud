-- REVIEW CANDIDATE ONLY. No production deployment or tracked journal entry.
-- Install AFTER 0064, studio revision history and January v2 session boundary.
BEGIN;
DO $require$
BEGIN
 IF to_regclass('unipathway_course_studio.revisions') IS NULL OR
    to_regprocedure('unipathway_january_pack.overlay_ready()') IS NULL OR
    to_regprocedure('unipathway_january_pack.assigned_tutor(uuid,uuid)') IS NULL THEN
  RAISE EXCEPTION 'Course Studio revision history and January v2 boundary are required';
 END IF;
 IF NOT unipathway_january_pack.overlay_ready() OR
    EXISTS (SELECT 1 FROM unipathway_january_pack.gates WHERE enabled) THEN
  RAISE EXCEPTION 'Verify the January MFA overlay and leave publication disabled before installation';
 END IF;
END $require$;

-- An immutable private receipt links two real database revision snapshots.
-- No backfill or inference from editable lesson text.
CREATE TABLE unipathway_course_studio.handovers (
 lesson_id uuid PRIMARY KEY,
 lesson_revision integer NOT NULL CHECK(lesson_revision=1),
 tenant_id uuid NOT NULL,
 module_id uuid NOT NULL,
 source_id uuid NOT NULL,
 source_revision integer NOT NULL,
 pack_id text NOT NULL,
 imported_by uuid NOT NULL,
 imported_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(lesson_id,lesson_revision) REFERENCES public.unipathway_lesson_revisions(lesson_id,revision) ON DELETE RESTRICT,
 FOREIGN KEY(source_id,source_revision) REFERENCES unipathway_course_studio.revisions(draft_id,revision) ON DELETE RESTRICT
);
ALTER TABLE unipathway_course_studio.handovers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON unipathway_course_studio.handovers FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.uni_course_studio_save_handover(
 p_tenant uuid,p_module uuid,p_lesson uuid,p_source uuid,p_revision integer,p_pack text,p_position integer
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE src jsonb; boundary jsonb; saved public.unipathway_lessons; receipt unipathway_course_studio.handovers; content text;
BEGIN
 IF p_lesson IS NULL OR p_source IS NULL OR p_revision IS NULL OR p_pack IS NULL OR p_position IS NULL OR p_position<1
  OR NOT coalesce(unipathway_january_pack.assigned_tutor(p_tenant,p_module),false) THEN
  RAISE EXCEPTION 'Assigned tutor with approved session required' USING ERRCODE='42501';
 END IF;
 boundary:=unipathway_january_pack.readiness(p_tenant,p_module);
 IF boundary->>'contract' IS DISTINCT FROM 'january-pack-review.v2' OR (boundary->>'draft_ready') IS DISTINCT FROM 'true'
  OR NOT coalesce(unipathway_january_pack.destination(p_tenant,p_module,p_pack),false) THEN
  RAISE EXCEPTION 'Verified January draft destination required' USING ERRCODE='42501';
 END IF;
 -- The existing scoped read rechecks actor, module assignment and exact approved revision, and locks the module.
 src:=public.uni_course_studio('lecturer','handover_read',p_module,NULL,p_source,p_revision,NULL,NULL,NULL);
 IF src->>'stage' IS DISTINCT FROM 'Approved' OR NOT EXISTS (
  SELECT 1 FROM unipathway_course_studio.revisions v
  WHERE v.draft_id=p_source AND v.revision=p_revision
   AND v.snapshot->>'stage'='Approved' AND v.snapshot->>'reviewer' IS NOT NULL
   AND v.snapshot->>'author'<>v.snapshot->>'reviewer'
   AND v.snapshot->>'title'=src->>'title' AND v.snapshot->>'body'=src->>'body'
 ) OR strpos(src->>'body','[TUTOR PREPARATION REQUIRED]')>0
   OR cardinality(unipathway_january_pack.refs(src->>'body'))<>0 THEN
  RAISE EXCEPTION 'Approved source snapshot unavailable or contains reserved preparation references' USING ERRCODE='42501';
 END IF;
 content:='[TUTOR PREPARATION REQUIRED]'||chr(10)||'January teaching pack reference: '||p_pack||chr(10)||chr(10)||(src->>'body');
 -- An exact replay of a previously confirmed initial save is safe. A changed or
 -- occupied destination is never adopted, replaced, published or falsely confirmed.
 SELECT * INTO saved FROM public.unipathway_lessons WHERE id=p_lesson FOR UPDATE;
 IF FOUND THEN
  SELECT * INTO receipt FROM unipathway_course_studio.handovers WHERE lesson_id=p_lesson
   AND tenant_id=p_tenant AND module_id=p_module AND source_id=p_source AND source_revision=p_revision
   AND pack_id=p_pack AND imported_by=auth.uid();
  IF NOT FOUND OR saved.tenant_id<>p_tenant OR saved.module_id<>p_module OR saved.revision<>1 OR saved.status<>'draft'
   OR saved.position<>p_position OR saved.title IS DISTINCT FROM src->>'title' OR saved.body IS DISTINCT FROM content
   OR saved.video_url IS NOT NULL OR saved.resource_url IS NOT NULL OR saved.transcript<>'' THEN
   RAISE EXCEPTION 'Destination is already recorded; reconcile the saved lesson' USING ERRCODE='40001';
  END IF;
 ELSE
  INSERT INTO public.unipathway_lessons(id,tenant_id,module_id,title,body,position,status)
  VALUES(p_lesson,p_tenant,p_module,src->>'title',content,p_position,'draft') RETURNING * INTO saved;
  -- Existing January guard and lesson-revision trigger ran on the insert.
  INSERT INTO unipathway_course_studio.handovers(lesson_id,lesson_revision,tenant_id,module_id,source_id,source_revision,pack_id,imported_by)
  VALUES(saved.id,saved.revision,p_tenant,p_module,p_source,p_revision,p_pack,auth.uid()) RETURNING * INTO receipt;
 END IF;
 RETURN jsonb_build_object('lesson',to_jsonb(saved),'receipt',jsonb_build_object('lesson_id',receipt.lesson_id,'source_id',receipt.source_id,'source_revision',receipt.source_revision,'pack_id',receipt.pack_id,'initial_revision',receipt.lesson_revision,'imported_at',receipt.imported_at));
END $$;
REVOKE ALL ON FUNCTION public.uni_course_studio_save_handover(uuid,uuid,uuid,uuid,integer,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.uni_course_studio_save_handover(uuid,uuid,uuid,uuid,integer,text,integer) TO authenticated;

CREATE FUNCTION public.uni_course_studio_handover_receipt(p_tenant uuid,p_module uuid,p_lesson uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE h unipathway_course_studio.handovers;
BEGIN
 IF NOT coalesce(unipathway_identity.session_approved(),false)
  OR NOT coalesce(unipathway_acl.module_access(p_module,p_tenant,true),false) THEN
  RAISE EXCEPTION 'Academic management or assigned tutor access required' USING ERRCODE='42501';
 END IF;
 SELECT * INTO h FROM unipathway_course_studio.handovers WHERE lesson_id=p_lesson AND tenant_id=p_tenant AND module_id=p_module;
 IF NOT FOUND THEN RETURN NULL; END IF;
 RETURN jsonb_build_object('lesson_id',h.lesson_id,'source_id',h.source_id,'source_revision',h.source_revision,'pack_id',h.pack_id,'initial_revision',h.lesson_revision,'imported_at',h.imported_at);
END $$;
REVOKE ALL ON FUNCTION public.uni_course_studio_handover_receipt(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.uni_course_studio_handover_receipt(uuid,uuid,uuid) TO authenticated;
COMMIT;
