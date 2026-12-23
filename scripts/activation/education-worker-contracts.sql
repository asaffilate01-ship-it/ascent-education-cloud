-- Candidate additive contracts for the reviewed document search and event dispatcher.
-- Independent centre approval required. No gate, export or provider activation is seeded.
DO $guard$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='omniqora_knowledge_documents'
  AND permissive='RESTRICTIVE' AND policyname='reviewed_knowledge_document_boundary')
 OR NOT EXISTS (SELECT 1 FROM pg_class WHERE oid='public.omniqora_knowledge_documents'::regclass AND relrowsecurity)
 THEN RAISE EXCEPTION 'Reviewed knowledge boundary required';END IF;
END $guard$;
CREATE FUNCTION public.search_education_knowledge(p_query text,p_course uuid DEFAULT NULL,p_module uuid DEFAULT NULL)
RETURNS TABLE(id uuid,title text,source_type text,course_id uuid,module_id uuid,visibility text,version text,content_reference text,rank real)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT d.id,d.title,d.source_type,d.course_id,d.module_id,d.visibility,d.version,d.content_reference,
 ts_rank(to_tsvector('english',coalesce(d.title,'')||' '||coalesce(d.qualification_route,'')),websearch_to_tsquery('english',left(p_query,1000)))
 FROM public.omniqora_knowledge_documents d
 WHERE public.unipathway_institutional_access() IS TRUE AND d.tenant_id=public.get_user_tenant_id(auth.uid()) AND d.approval_status='approved' AND (p_course IS NULL OR d.course_id=p_course) AND (p_module IS NULL OR d.module_id=p_module)
 AND to_tsvector('english',coalesce(d.title,'')||' '||coalesce(d.qualification_route,'')) @@ websearch_to_tsquery('english',left(p_query,1000))
 ORDER BY 9 DESC,d.id LIMIT 30
$$;
REVOKE ALL ON FUNCTION public.search_education_knowledge(text,uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.search_education_knowledge(text,uuid,uuid) TO authenticated;

CREATE TABLE public.uni_factory_delivery_gate (
 tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id), enabled boolean NOT NULL DEFAULT false,
 enabled_at timestamptz NOT NULL DEFAULT now(), approval_reference text NOT NULL CHECK(length(trim(approval_reference)) BETWEEN 8 AND 160)
);
ALTER TABLE public.uni_factory_delivery_gate ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.uni_factory_delivery_gate FROM PUBLIC,anon,authenticated,service_role;
ALTER TABLE public.omniqora_event_outbox ADD COLUMN lease_token uuid,ADD COLUMN lease_until timestamptz,
 ADD COLUMN next_attempt_at timestamptz, ADD COLUMN factory_run_id text;
CREATE FUNCTION public.claim_factory_events(p_tenant uuid,p_limit integer DEFAULT 5)
RETURNS SETOF public.omniqora_event_outbox LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 RETURN QUERY WITH candidates AS (
 SELECT o.id FROM public.omniqora_event_outbox o JOIN public.uni_factory_delivery_gate g ON g.tenant_id=o.tenant_id WHERE o.tenant_id=p_tenant AND processed_at IS NOT NULL AND created_at>=g.enabled_at AND g.enabled AND attempts<10
 AND ((status IN ('pending','failed') AND coalesce(next_attempt_at,created_at)<=now()) OR (status='processing' AND lease_until<now()))
 ORDER BY created_at LIMIT greatest(1,least(coalesce(p_limit,5),5)) FOR UPDATE OF o SKIP LOCKED
 ) UPDATE public.omniqora_event_outbox o SET status='processing',attempts=o.attempts+1,
 lease_token=gen_random_uuid(),lease_until=now()+interval '2 minutes'
 FROM candidates c WHERE o.id=c.id RETURNING o.*;
END $$;
CREATE FUNCTION public.finish_factory_event(p_id uuid,p_lease uuid,p_run_id text,p_error text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE affected integer;
BEGIN
 UPDATE public.omniqora_event_outbox SET status=CASE WHEN p_run_id IS NOT NULL THEN 'exported' ELSE 'failed' END,
 factory_run_id=p_run_id,exported_at=CASE WHEN p_run_id IS NOT NULL THEN now() ELSE NULL END,
 last_error=left(p_error,120),next_attempt_at=now()+least(3600,power(2,attempts)::integer*30)*interval '1 second',lease_token=NULL,lease_until=NULL
 WHERE id=p_id AND lease_token=p_lease AND status='processing' AND lease_until>now();
 GET DIAGNOSTICS affected=ROW_COUNT;RETURN affected=1;
END $$;
REVOKE ALL ON FUNCTION public.claim_factory_events(uuid,integer),public.finish_factory_event(uuid,uuid,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.claim_factory_events(uuid,integer),public.finish_factory_event(uuid,uuid,text,text) TO service_role;
