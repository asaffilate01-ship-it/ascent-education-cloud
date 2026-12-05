-- Independent human review of candidate evidence; no role assignment or employment decision.
CREATE TABLE public.uni_recruitment_evidence (
 enquiry_id uuid NOT NULL REFERENCES public.uni_staff_recruitment_enquiries(id) ON DELETE CASCADE,
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 kind text NOT NULL CHECK(kind IN ('qualification','reference','experience')),
 state text NOT NULL CHECK(state IN ('recorded','confirmed','follow_up')),
 evidence_ref text NOT NULL CHECK(evidence_ref ~ '^[A-Za-z0-9][A-Za-z0-9._/-]{5,99}$'),
 recorded_by uuid NOT NULL, reviewed_by uuid, revision integer NOT NULL CHECK(revision>=1),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(enquiry_id,kind),
 CHECK((state='recorded' AND reviewed_by IS NULL) OR (state IN ('confirmed','follow_up') AND reviewed_by IS NOT NULL AND reviewed_by<>recorded_by))
);
CREATE TABLE public.uni_recruitment_evidence_history (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 enquiry_id uuid NOT NULL REFERENCES public.uni_staff_recruitment_enquiries(id) ON DELETE CASCADE,
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),kind text NOT NULL,revision integer NOT NULL,
 state text NOT NULL,evidence_ref text NOT NULL,actor_id uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(enquiry_id,kind,revision)
);
ALTER TABLE public.uni_recruitment_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uni_recruitment_evidence_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.uni_recruitment_evidence,public.uni_recruitment_evidence_history FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.list_uni_recruitment_evidence(p_offset integer DEFAULT 0) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE t uuid:=public.get_user_tenant_id(auth.uid()); rows jsonb;
BEGIN
 IF NOT coalesce(unipathway_acl.recruitment_manager(t),false) THEN RAISE EXCEPTION 'Verified centre recruitment role required' USING ERRCODE='42501';END IF;
 IF p_offset IS NULL OR p_offset<0 OR p_offset>10000 OR p_offset%25<>0 THEN RAISE EXCEPTION 'Invalid page';END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.created_at DESC,q.id),'[]'::jsonb) INTO rows FROM (
 SELECT e.id,e.tenant_id,e.candidate_name,e.created_at,e.revision AS enquiry_revision,
 coalesce((SELECT jsonb_agg(jsonb_build_object('kind',v.kind,'state',v.state,'evidence_ref',v.evidence_ref,'revision',v.revision,'recorded_by_me',v.recorded_by=auth.uid(),'updated_at',v.updated_at) ORDER BY v.kind)
 FROM public.uni_recruitment_evidence v WHERE v.enquiry_id=e.id AND v.tenant_id=t),'[]'::jsonb) checks
 FROM public.uni_staff_recruitment_enquiries e WHERE e.tenant_id=t AND e.status='contacted'
 ORDER BY e.created_at DESC,e.id OFFSET p_offset LIMIT 26
 ) q;
 RETURN jsonb_build_object('tenant_id',t,'offset',p_offset,'rows',rows);
END $fn$;
CREATE FUNCTION public.save_uni_recruitment_evidence(p_id uuid,p_enquiry_revision integer,p_kind text,p_revision integer,p_action text,p_reference text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE t uuid:=public.get_user_tenant_id(auth.uid());e public.uni_staff_recruitment_enquiries;v public.uni_recruitment_evidence;next_revision integer;next_state text;ref text;
BEGIN
 IF NOT coalesce(unipathway_acl.recruitment_manager(t),false) THEN RAISE EXCEPTION 'Verified centre recruitment role required' USING ERRCODE='42501';END IF;
 IF p_kind IS NULL OR p_kind NOT IN ('qualification','reference','experience') OR p_action IS NULL OR p_action NOT IN ('record','confirm','follow_up') OR p_revision IS NULL OR p_revision<0 THEN RAISE EXCEPTION 'Invalid evidence request';END IF;
 SELECT * INTO e FROM public.uni_staff_recruitment_enquiries WHERE id=p_id AND tenant_id=t FOR UPDATE;
 IF e.id IS NULL OR e.status<>'contacted' OR e.revision IS DISTINCT FROM p_enquiry_revision THEN RAISE EXCEPTION 'Contacted enquiry changed or unavailable' USING ERRCODE='40001';END IF;
 SELECT * INTO v FROM public.uni_recruitment_evidence WHERE enquiry_id=e.id AND tenant_id=t AND kind=p_kind FOR UPDATE;
 IF coalesce(v.revision,0)<>p_revision THEN RAISE EXCEPTION 'Evidence changed; refresh' USING ERRCODE='40001';END IF;
 next_revision:=p_revision+1;
 IF p_action='record' THEN
  IF p_reference IS NULL OR p_reference !~ '^[A-Za-z0-9][A-Za-z0-9._/-]{5,99}$' OR v.state='recorded' THEN RAISE EXCEPTION 'New evidence reference required; pending evidence must be reviewed first';END IF;
  ref:=p_reference;next_state:='recorded';
  INSERT INTO public.uni_recruitment_evidence(enquiry_id,tenant_id,kind,state,evidence_ref,recorded_by,revision)
   VALUES(e.id,t,p_kind,next_state,ref,auth.uid(),next_revision)
  ON CONFLICT(enquiry_id,kind) DO UPDATE SET state=EXCLUDED.state,evidence_ref=EXCLUDED.evidence_ref,recorded_by=EXCLUDED.recorded_by,reviewed_by=NULL,revision=EXCLUDED.revision,updated_at=now()
  WHERE public.uni_recruitment_evidence.tenant_id=t;
 ELSE
  IF v.enquiry_id IS NULL OR v.state<>'recorded' OR v.recorded_by=auth.uid() OR p_reference IS NOT NULL THEN RAISE EXCEPTION 'A separate reviewer must review the recorded evidence' USING ERRCODE='42501';END IF;
  ref:=v.evidence_ref;next_state:=CASE WHEN p_action='confirm' THEN 'confirmed' ELSE 'follow_up' END;
  UPDATE public.uni_recruitment_evidence SET state=next_state,reviewed_by=auth.uid(),revision=next_revision,updated_at=now() WHERE enquiry_id=e.id AND tenant_id=t AND kind=p_kind;
 END IF;
 INSERT INTO public.uni_recruitment_evidence_history(enquiry_id,tenant_id,kind,revision,state,evidence_ref,actor_id)
 VALUES(e.id,t,p_kind,next_revision,next_state,ref,auth.uid());
 RETURN jsonb_build_object('enquiry_id',e.id,'kind',p_kind,'revision',next_revision,'state',next_state);
END $fn$;
REVOKE ALL ON FUNCTION public.list_uni_recruitment_evidence(integer),public.save_uni_recruitment_evidence(uuid,integer,text,integer,text,text) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.list_uni_recruitment_evidence(integer),public.save_uni_recruitment_evidence(uuid,integer,text,integer,text,text) TO authenticated;
