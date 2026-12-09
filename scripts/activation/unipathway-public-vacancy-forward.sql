-- Reviewed, default-off specification. Install only via managed migration after institutional
-- identity and employer withdrawal protections have been independently verified.
DO $preflight$
BEGIN
 IF to_regprocedure('public.unipathway_institutional_access()') IS NULL
 OR to_regclass('public.unipathway_employer_organisations') IS NULL
 OR to_regclass('public.unipathway_employer_opportunities') IS NULL
 OR NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='unipathway_employer_applications'
   AND policyname LIKE 'Verified employers read%' AND position('withdrawn' IN qual)>0)
 THEN RAISE EXCEPTION 'Verified identity and employer privacy foundations required'; END IF;
 IF to_regnamespace('uni_public_jobs') IS NOT NULL THEN RAISE EXCEPTION 'Existing public jobs schema requires reconciliation'; END IF;
END $preflight$;
CREATE SCHEMA uni_public_jobs;
REVOKE ALL ON SCHEMA uni_public_jobs FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE uni_public_jobs.gates(
 tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id),enabled boolean NOT NULL DEFAULT false
);
CREATE TABLE uni_public_jobs.posts(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 opportunity_id uuid NOT NULL REFERENCES public.unipathway_employer_opportunities(id) ON DELETE RESTRICT,
 title text NOT NULL CHECK(char_length(btrim(title)) BETWEEN 5 AND 160),
 employer_label text NOT NULL CHECK(char_length(btrim(employer_label)) BETWEEN 2 AND 160),
 city text NOT NULL CHECK(char_length(btrim(city)) BETWEEN 2 AND 100),
 summary text NOT NULL CHECK(char_length(btrim(summary)) BETWEEN 25 AND 1500),
 kind text NOT NULL CHECK(kind IN ('job','internship')),
 expires_on date NOT NULL,approval_reference text NOT NULL CHECK(char_length(btrim(approval_reference)) BETWEEN 8 AND 200),
 published_at timestamptz NOT NULL DEFAULT now(),approved_by uuid NOT NULL,
 withdrawn_at timestamptz,withdrawn_by uuid,
 CHECK((withdrawn_at IS NULL)=(withdrawn_by IS NULL))
);
CREATE UNIQUE INDEX uni_public_jobs_one_active ON uni_public_jobs.posts(opportunity_id) WHERE withdrawn_at IS NULL;
ALTER TABLE uni_public_jobs.gates ENABLE ROW LEVEL SECURITY;
ALTER TABLE uni_public_jobs.posts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA uni_public_jobs FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION uni_public_jobs.director(p_tenant uuid)
RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE actor uuid:=auth.uid();
BEGIN
 IF actor IS NULL OR public.unipathway_institutional_access() IS DISTINCT FROM TRUE
 OR NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.user_id=actor AND p.tenant_id=p_tenant)
 OR NOT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=actor AND r.tenant_id=p_tenant AND r.role::text='centre_director')
 OR NOT EXISTS(SELECT 1 FROM public.tenants t WHERE t.id=p_tenant AND t.slug='unipathway' AND t.status::text='active')
 THEN RAISE EXCEPTION 'Verified centre director required' USING ERRCODE='42501'; END IF;
 RETURN actor;
END $fn$;
REVOKE ALL ON FUNCTION uni_public_jobs.director(uuid) FROM PUBLIC,anon,authenticated,service_role;

-- Explicit projection only. Public readers cannot access the underlying
-- education opportunity, employer organisation, approval proof or any applicant.
CREATE FUNCTION public.get_uni_public_vacancies()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $fn$
 SELECT jsonb_build_object('version','unipathway-public-vacancies-v1','items',coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.published_at DESC,r.id),'[]'::jsonb))
 FROM (
  SELECT p.id,p.title,p.employer_label,p.city,p.summary,p.kind,p.expires_on,p.published_at
  FROM uni_public_jobs.posts p
  JOIN uni_public_jobs.gates g ON g.tenant_id=p.tenant_id AND g.enabled
  JOIN public.tenants t ON t.id=p.tenant_id AND t.slug='unipathway' AND t.status::text='active'
  JOIN public.unipathway_employer_opportunities o ON o.id=p.opportunity_id AND o.tenant_id=p.tenant_id AND o.status='published' AND o.opportunity_type=p.kind
  JOIN public.unipathway_employer_organisations org ON org.id=o.organisation_id AND org.tenant_id=p.tenant_id AND org.status='verified'
  WHERE p.withdrawn_at IS NULL AND p.expires_on >= (now() AT TIME ZONE 'Asia/Karachi')::date
    AND (o.application_deadline IS NULL OR o.application_deadline >= (now() AT TIME ZONE 'Asia/Karachi')::date)
  ORDER BY p.published_at DESC,p.id LIMIT 51
 ) r
$fn$;
REVOKE ALL ON FUNCTION public.get_uni_public_vacancies() FROM PUBLIC,anon,authenticated,service_role;
-- Deliberately public: only explicitly approved, still-current projection.
GRANT EXECUTE ON FUNCTION public.get_uni_public_vacancies() TO anon,authenticated;

CREATE FUNCTION public.get_uni_public_vacancy_review(p_tenant uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE actor uuid:=uni_public_jobs.director(p_tenant); enabled boolean:=exists(SELECT 1 FROM uni_public_jobs.gates WHERE tenant_id=p_tenant AND gates.enabled);
BEGIN
 RETURN jsonb_build_object('tenant',p_tenant,'actor',actor,'enabled',enabled,
 'eligible',CASE WHEN enabled THEN coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.title,r.id) FROM (
 SELECT o.id,o.title,o.opportunity_type AS kind,o.application_deadline
 FROM public.unipathway_employer_opportunities o
 JOIN public.unipathway_employer_organisations org ON org.id=o.organisation_id AND org.tenant_id=p_tenant AND org.status='verified'
 WHERE o.tenant_id=p_tenant AND o.status='published' AND o.opportunity_type IN ('job','internship')
 AND (o.application_deadline IS NULL OR o.application_deadline >= (now() AT TIME ZONE 'Asia/Karachi')::date)
 AND NOT EXISTS(SELECT 1 FROM uni_public_jobs.posts p WHERE p.opportunity_id=o.id AND p.withdrawn_at IS NULL)
 ORDER BY o.title,o.id LIMIT 51) r),'[]'::jsonb) ELSE '[]'::jsonb END,
 'posts',coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.published_at DESC,r.id) FROM (
 SELECT p.id,p.title,p.kind,p.expires_on,p.published_at,p.withdrawn_at
 FROM uni_public_jobs.posts p WHERE p.tenant_id=p_tenant ORDER BY p.published_at DESC,p.id LIMIT 51)r),'[]'::jsonb));
END $fn$;
REVOKE ALL ON FUNCTION public.get_uni_public_vacancy_review(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_uni_public_vacancy_review(uuid) TO authenticated;
CREATE FUNCTION public.publish_uni_public_vacancy(p_tenant uuid,p_opportunity uuid,p_title text,p_employer text,p_city text,p_summary text,p_expires date,p_reference text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE actor uuid:=uni_public_jobs.director(p_tenant); result uuid; category text; today date:=(now() AT TIME ZONE 'Asia/Karachi')::date;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM uni_public_jobs.gates g WHERE g.tenant_id=p_tenant AND g.enabled) THEN RAISE EXCEPTION 'Public publication is disabled'; END IF;
 IF p_expires IS NULL OR p_expires<today OR p_expires>today+90 THEN RAISE EXCEPTION 'Review publication expiry'; END IF;
 SELECT o.opportunity_type INTO category FROM public.unipathway_employer_opportunities o
 JOIN public.unipathway_employer_organisations org ON org.id=o.organisation_id AND org.tenant_id=p_tenant AND org.status='verified'
 WHERE o.id=p_opportunity AND o.tenant_id=p_tenant AND o.status='published' AND o.opportunity_type IN ('job','internship')
 AND (o.application_deadline IS NULL OR o.application_deadline>=p_expires);
 IF category IS NULL THEN RAISE EXCEPTION 'Eligible verified vacancy required'; END IF;
 INSERT INTO uni_public_jobs.posts(tenant_id,opportunity_id,title,employer_label,city,summary,kind,expires_on,approval_reference,approved_by)
 VALUES(p_tenant,p_opportunity,btrim(p_title),btrim(p_employer),btrim(p_city),btrim(p_summary),category,p_expires,btrim(p_reference),actor) RETURNING id INTO result;
 RETURN result;
END $fn$;
REVOKE ALL ON FUNCTION public.publish_uni_public_vacancy(uuid,uuid,text,text,text,text,date,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.publish_uni_public_vacancy(uuid,uuid,text,text,text,text,date,text) TO authenticated;
CREATE FUNCTION public.withdraw_uni_public_vacancy(p_tenant uuid,p_post uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE actor uuid:=uni_public_jobs.director(p_tenant); result uuid;
BEGIN
 UPDATE uni_public_jobs.posts SET withdrawn_at=now(),withdrawn_by=actor WHERE id=p_post AND tenant_id=p_tenant AND withdrawn_at IS NULL RETURNING id INTO result;
 IF result IS NULL THEN RAISE EXCEPTION 'Refresh publication review'; END IF;
 RETURN result;
END $fn$;
REVOKE ALL ON FUNCTION public.withdraw_uni_public_vacancy(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.withdraw_uni_public_vacancy(uuid,uuid) TO authenticated;
