-- Existing free-text enquiries remain valid with a NULL profile; no inferred data.
ALTER TABLE public.uni_staff_recruitment_enquiries ADD COLUMN candidate_profile jsonb;
ALTER TABLE public.uni_staff_recruitment_enquiries ADD CONSTRAINT recruitment_profile_shape CHECK(candidate_profile IS NULL OR coalesce(
 jsonb_typeof(candidate_profile)='object'
 AND candidate_profile ?& ARRAY['role','subject','location','mode','qualifications','experience_years','availability','maximum_level']
 AND candidate_profile - ARRAY['role','subject','location','mode','qualifications','experience_years','availability','maximum_level']='{}'::jsonb
 AND candidate_profile->>'role' IN ('tutor','coordinator','iqa')
 AND candidate_profile->>'subject' IN ('stem','ielts','accounting','business','technology')
 AND candidate_profile->>'mode' IN ('online','centre','both')
 AND (candidate_profile->>'role'='tutor' OR candidate_profile->>'mode'='centre')
 AND candidate_profile->>'maximum_level' IN ('school','language','certification','level3','level4','level5','level6','professional','unsure')
 AND jsonb_typeof(candidate_profile->'location')='string' AND length(btrim(candidate_profile->>'location')) BETWEEN 2 AND 100
 AND jsonb_typeof(candidate_profile->'qualifications')='string' AND length(btrim(candidate_profile->>'qualifications')) BETWEEN 3 AND 500
 AND jsonb_typeof(candidate_profile->'availability')='string' AND length(btrim(candidate_profile->>'availability')) BETWEEN 3 AND 400
 AND jsonb_typeof(candidate_profile->'experience_years')='number' AND candidate_profile->>'experience_years' ~ '^([0-9]|[1-5][0-9]|60)$',
 false));
CREATE OR REPLACE FUNCTION public.list_uni_staff_recruitment(p_status text DEFAULT 'all',p_offset integer DEFAULT 0) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE t uuid:=public.get_user_tenant_id(auth.uid()); rows jsonb;
BEGIN
 IF NOT coalesce(unipathway_acl.recruitment_manager(t),false) THEN RAISE EXCEPTION 'Verified centre recruitment role required' USING ERRCODE='42501';END IF;
 IF p_status IS NULL OR p_status NOT IN ('all','new','contacted','closed') OR p_offset IS NULL OR p_offset<0 OR p_offset>10000 OR p_offset%50<>0 THEN RAISE EXCEPTION 'Invalid queue page';END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.created_at DESC,q.id),'[]'::jsonb) INTO rows FROM (
 SELECT id,tenant_id,candidate_name,email,phone,message,candidate_profile,status,revision,created_at,updated_at
 FROM public.uni_staff_recruitment_enquiries WHERE tenant_id=t AND (p_status='all' OR status=p_status)
 ORDER BY created_at DESC,id OFFSET p_offset LIMIT 51
 ) q;
 RETURN jsonb_build_object('tenant_id',t,'status',p_status,'offset',p_offset,'rows',rows);
END $fn$;

REVOKE ALL ON FUNCTION public.list_uni_staff_recruitment(text,integer) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.list_uni_staff_recruitment(text,integer) TO authenticated;
