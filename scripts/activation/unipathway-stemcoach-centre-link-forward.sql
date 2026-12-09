-- Reviewed forward candidate, not a managed migration.
-- The hosted predecessor currently lacks both centre-link objects.
-- Do not run on a different or partially installed database; do not replay history.
DO $preflight$
BEGIN
 IF to_regprocedure('public.unipathway_institutional_access()') IS NULL
 OR to_regclass('public.tenants') IS NULL OR to_regclass('public.profiles') IS NULL
 OR to_regclass('public.user_roles') IS NULL OR to_regclass('public.student_enrolments') IS NULL
 THEN RAISE EXCEPTION 'Institutional access and enrolment foundation required'; END IF;
 IF to_regclass('public.stemcoach_centre_links') IS NOT NULL OR to_regprocedure('public.get_my_stemcoach_centre_link()') IS NOT NULL
 THEN RAISE EXCEPTION 'Existing STEMCoach link requires manual reconciliation'; END IF;
END $preflight$;
CREATE TABLE public.stemcoach_centre_links(
 tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id),
 stemcoach_slug text NOT NULL CHECK(stemcoach_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(stemcoach_slug) BETWEEN 3 AND 40),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','verified','disabled')),
 verified_at timestamptz, verification_ref text, valid_until timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(status<>'verified' OR (verified_at IS NOT NULL AND valid_until IS NOT NULL AND valid_until>verified_at AND length(btrim(coalesce(verification_ref,''))) BETWEEN 8 AND 200))
);
ALTER TABLE public.stemcoach_centre_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.stemcoach_centre_links FROM PUBLIC,anon,authenticated,service_role;
-- Only a separately authorised operator may record the source/destination proof.
GRANT SELECT,INSERT,UPDATE,DELETE ON TABLE public.stemcoach_centre_links TO service_role;
CREATE FUNCTION public.get_my_stemcoach_centre_link()
RETURNS TABLE(stemcoach_slug text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $fn$
 SELECT link.stemcoach_slug
 FROM public.stemcoach_centre_links link
 JOIN public.tenants t ON t.id=link.tenant_id
 JOIN public.profiles p ON p.tenant_id=link.tenant_id AND p.user_id=auth.uid()
 WHERE auth.uid() IS NOT NULL AND public.unipathway_institutional_access() IS TRUE
 AND t.slug='unipathway' AND t.status::text='active'
 AND link.status='verified' AND link.verified_at<=now() AND link.valid_until>now()
 AND EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.tenant_id=link.tenant_id AND r.role::text='student')
 AND EXISTS(SELECT 1 FROM public.student_enrolments enrolled WHERE enrolled.student_id=auth.uid() AND enrolled.tenant_id=link.tenant_id AND enrolled.status::text='active')
 AND (SELECT count(*) FROM public.profiles own WHERE own.user_id=auth.uid())=1
 LIMIT 1
$fn$;
REVOKE ALL ON FUNCTION public.get_my_stemcoach_centre_link() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_my_stemcoach_centre_link() TO authenticated;
