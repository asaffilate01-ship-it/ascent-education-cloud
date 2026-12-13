-- Read-only metadata and scoped academic inventory. Run only on independently verified UniPathway.
-- No data modification. Do not run against a different connected project.
SELECT to_regclass('public.unipathway_lessons') AS lessons,
 to_regclass('public.unipathway_lesson_revisions') AS revisions,
 to_regclass('public.user_roles') AS roles,
 to_regprocedure('unipathway_acl.module_access(uuid,uuid,boolean)') AS acl,
 to_regprocedure('public.get_unipathway_january_pack_review(uuid,uuid)') AS readiness,
 to_regprocedure('public.publish_unipathway_january_pack(uuid,uuid,uuid,integer,text)') AS publish;
SELECT tgname,tgenabled,tgfoid::regprocedure AS function FROM pg_trigger
 WHERE tgrelid=to_regclass('public.unipathway_lessons') AND NOT tgisinternal;
-- After table/column verification, substitute the independently confirmed Jhelum tenant UUID
-- in the authorized academic workspace. No learner or staff identity is required.
-- SELECT p.id AS programme_id,p.title,p.course_number,p.awarding_body,p.status,
-- m.id AS module_id,m.code,m.title AS module_title,m.status AS module_status,
-- (m.lecturer_id IS NOT NULL) AS lecturer_assigned
-- FROM public.programmes p LEFT JOIN public.modules m
-- ON m.programme_id=p.id AND m.tenant_id=p.tenant_id
-- WHERE p.tenant_id='<confirmed Jhelum tenant UUID>'::uuid ORDER BY p.title,m.code;
-- Before forward installation count existing pack references and reconcile if nonzero:
-- SELECT count(*) FROM public.unipathway_lessons WHERE body LIKE '%January teaching pack reference:%';
