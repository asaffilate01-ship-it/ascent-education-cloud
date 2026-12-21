-- Keep the existing signature, session, centre, subject and lesson checks.
-- A write that matched no participant must never look like success.
CREATE OR REPLACE FUNCTION public.touch_interactive_lab(p_session uuid, p_status text, p_hand boolean, p_activity text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF p_status NOT IN ('working','stuck','done') THEN RAISE EXCEPTION 'Invalid status'; END IF;
  UPDATE public.interactive_lab_participants p
     SET status = p_status, hand_raised = coalesce(p_hand, false),
         current_activity = left(p_activity, 80), last_seen = now()
   WHERE public.uni_lab_session_scope(p_session,p.tenant_id,false) AND p.session_id = p_session AND p.user_id = auth.uid() AND p.tenant_id=public.get_user_tenant_id(auth.uid()) AND unipathway_acl.linked_lab_joinable(p_session,p.tenant_id)
     AND EXISTS (SELECT 1 FROM public.interactive_lab_sessions s WHERE s.id = p.session_id AND s.status = 'live');
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Live participation could not be confirmed' USING ERRCODE='42501';
  END IF;
END $function$;
REVOKE ALL ON FUNCTION public.touch_interactive_lab(uuid,text,boolean,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.touch_interactive_lab(uuid,text,boolean,text) TO authenticated;
