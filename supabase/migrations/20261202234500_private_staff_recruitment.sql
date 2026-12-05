-- Private, separately routed recruitment enquiries; no learner account or admissions write.
CREATE TABLE public.uni_staff_recruitment_enquiries(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 candidate_name text NOT NULL CHECK(length(btrim(candidate_name)) BETWEEN 2 AND 200),
 email text NOT NULL CHECK(length(email) BETWEEN 3 AND 254),
 phone text CHECK(length(phone)<=35),
 message text NOT NULL CHECK(length(btrim(message)) BETWEEN 10 AND 5000),
 status text NOT NULL DEFAULT 'new' CHECK(status IN ('new','contacted','closed')),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>=1),
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX uni_recruitment_queue_idx ON public.uni_staff_recruitment_enquiries(tenant_id,status,created_at DESC,id);
CREATE TABLE public.uni_staff_recruitment_audit(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),enquiry_id uuid NOT NULL REFERENCES public.uni_staff_recruitment_enquiries(id) ON DELETE CASCADE,
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),actor_id uuid NOT NULL,old_status text NOT NULL,new_status text NOT NULL,
 revision integer NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.uni_staff_recruitment_enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uni_staff_recruitment_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.uni_staff_recruitment_enquiries,public.uni_staff_recruitment_audit FROM PUBLIC,anon,authenticated,service_role;
GRANT INSERT,SELECT ON public.uni_staff_recruitment_enquiries TO service_role;
CREATE FUNCTION unipathway_acl.recruitment_manager(p_tenant uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $fn$
 SELECT auth.uid() IS NOT NULL AND p_tenant IS NOT NULL AND p_tenant=public.get_user_tenant_id(auth.uid()) AND EXISTS(
 SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.tenant_id=p_tenant AND r.role::text IN ('centre_director','hr_officer'))
$fn$;
REVOKE ALL ON FUNCTION unipathway_acl.recruitment_manager(uuid) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.list_uni_staff_recruitment(p_status text DEFAULT 'all',p_offset integer DEFAULT 0) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE t uuid:=public.get_user_tenant_id(auth.uid()); rows jsonb;
BEGIN
 IF NOT coalesce(unipathway_acl.recruitment_manager(t),false) THEN RAISE EXCEPTION 'Verified centre recruitment role required' USING ERRCODE='42501';END IF;
 IF p_status IS NULL OR p_status NOT IN ('all','new','contacted','closed') OR p_offset IS NULL OR p_offset<0 OR p_offset>10000 OR p_offset%50<>0 THEN RAISE EXCEPTION 'Invalid queue page';END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.created_at DESC,q.id),'[]'::jsonb) INTO rows FROM (
 SELECT id,tenant_id,candidate_name,email,phone,message,status,revision,created_at,updated_at
 FROM public.uni_staff_recruitment_enquiries WHERE tenant_id=t AND (p_status='all' OR status=p_status)
 ORDER BY created_at DESC,id OFFSET p_offset LIMIT 51
 ) q;
 RETURN jsonb_build_object('tenant_id',t,'status',p_status,'offset',p_offset,'rows',rows);
END $fn$;
CREATE FUNCTION public.review_uni_staff_recruitment(p_id uuid,p_revision integer,p_status text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE t uuid:=public.get_user_tenant_id(auth.uid());e public.uni_staff_recruitment_enquiries;
BEGIN
 IF NOT coalesce(unipathway_acl.recruitment_manager(t),false) THEN RAISE EXCEPTION 'Verified centre recruitment role required' USING ERRCODE='42501';END IF;
 SELECT * INTO e FROM public.uni_staff_recruitment_enquiries WHERE id=p_id AND tenant_id=t FOR UPDATE;
 IF e.id IS NULL OR p_revision IS NULL OR p_revision<>e.revision THEN RAISE EXCEPTION 'Recruitment record changed or unavailable' USING ERRCODE='40001';END IF;
 IF p_status IS NULL OR NOT (e.status='new' AND p_status IN ('contacted','closed') OR e.status='contacted' AND p_status='closed') THEN RAISE EXCEPTION 'Invalid recruitment transition';END IF;
 UPDATE public.uni_staff_recruitment_enquiries SET status=p_status,revision=e.revision+1,updated_at=now() WHERE id=e.id;
 INSERT INTO public.uni_staff_recruitment_audit(enquiry_id,tenant_id,actor_id,old_status,new_status,revision) VALUES(e.id,t,auth.uid(),e.status,p_status,e.revision+1);
 RETURN jsonb_build_object('id',e.id,'revision',e.revision+1,'status',p_status);
END $fn$;
REVOKE ALL ON FUNCTION public.list_uni_staff_recruitment(text,integer),public.review_uni_staff_recruitment(uuid,integer,text) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.list_uni_staff_recruitment(text,integer),public.review_uni_staff_recruitment(uuid,integer,text) TO authenticated;
