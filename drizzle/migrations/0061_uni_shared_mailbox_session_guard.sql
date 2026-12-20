CREATE OR REPLACE FUNCTION public.configure_uni_mailbox(p_address text, p_graph uuid, p_member uuid, p_send boolean DEFAULT false, p_enabled boolean DEFAULT false)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE t uuid;b uuid;BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved MFA session required' USING ERRCODE='42501'; END IF;

 t:=public.get_user_tenant_id(auth.uid());IF NOT public.can_manage_unipathway_microsoft(t) THEN RAISE EXCEPTION 'Centre administrator required';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE user_id=p_member AND tenant_id=t) THEN RAISE EXCEPTION 'Member must belong to centre';END IF;
 INSERT INTO public.uni_mailboxes(tenant_id,address,graph_user_id,provider,enabled) VALUES(t,lower(trim(p_address)),p_graph,CASE WHEN p_graph IS NULL THEN 'imap' ELSE 'graph' END,p_enabled)
 ON CONFLICT(address) DO UPDATE SET enabled=EXCLUDED.enabled WHERE uni_mailboxes.tenant_id=t AND uni_mailboxes.graph_user_id IS NOT DISTINCT FROM EXCLUDED.graph_user_id RETURNING id INTO b;
 IF b IS NULL THEN RAISE EXCEPTION 'Mailbox mapping conflict';END IF;
 INSERT INTO public.uni_mail_members VALUES(b,p_member,p_send) ON CONFLICT(mailbox_id,user_id) DO UPDATE SET can_send=EXCLUDED.can_send;
 RETURN b;END $function$;
CREATE OR REPLACE FUNCTION public.remove_uni_mail_member(p_box uuid, p_member uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved MFA session required' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.uni_mailboxes WHERE id=p_box AND public.can_manage_unipathway_microsoft(tenant_id)) THEN RAISE EXCEPTION 'Centre administrator required';END IF;
 DELETE FROM public.uni_mail_members WHERE mailbox_id=p_box AND user_id=p_member;
 INSERT INTO public.uni_mail_events(thread_id,actor_id,event_type,details) SELECT id,auth.uid(),'mailbox_access_removed',jsonb_build_object('user_id',p_member) FROM public.uni_mail_threads WHERE mailbox_id=p_box;
END $function$;
CREATE OR REPLACE FUNCTION public.save_uni_mail_draft(p_box uuid, p_subject text, p_to text[], p_body text, p_thread uuid DEFAULT NULL::uuid, p_request uuid DEFAULT gen_random_uuid())
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE t uuid;b public.uni_mailboxes;a text;existing public.uni_mail_messages;BEGIN
 IF unipathway_identity.session_approved() IS NOT TRUE THEN RAISE EXCEPTION 'Approved MFA session required' USING ERRCODE='42501'; END IF;

 IF NOT public.uni_mail_access(p_box,true) THEN RAISE EXCEPTION 'Mailbox send permission required';END IF;
 IF p_request IS NULL OR p_body IS NULL OR p_subject IS NULL OR p_to IS NULL OR cardinality(p_to) NOT BETWEEN 1 AND 20 OR length(trim(p_body)) NOT BETWEEN 1 AND 100000 OR length(trim(p_subject)) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Subject, recipients and message required';END IF;
 FOREACH a IN ARRAY p_to LOOP IF a IS NULL OR length(a)>254 OR a !~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+[.][A-Za-z]{2,}$' THEN RAISE EXCEPTION 'Invalid recipient';END IF;END LOOP;
 SELECT * INTO existing FROM public.uni_mail_messages WHERE id=p_request;
 IF existing.id IS NOT NULL THEN
 IF existing.created_by=auth.uid() AND existing.state='draft' AND existing.direction='outbound' AND existing.to_addresses=p_to AND existing.body_text=p_body AND EXISTS(SELECT 1 FROM public.uni_mail_threads WHERE id=existing.thread_id AND mailbox_id=p_box AND ((p_thread IS NULL AND subject=trim(p_subject)) OR id=p_thread)) THEN RETURN existing.id;END IF;RAISE EXCEPTION 'Request ID conflict';END IF;
 SELECT * INTO b FROM public.uni_mailboxes WHERE id=p_box;
 IF p_thread IS NULL THEN INSERT INTO public.uni_mail_threads(mailbox_id,subject,assigned_to,provider_conversation) VALUES(p_box,trim(p_subject),auth.uid(),CASE WHEN b.provider='imap' THEN '<'||p_request::text||'@unipathway.pk>' ELSE NULL END) RETURNING id INTO t;
 ELSE SELECT id INTO t FROM public.uni_mail_threads WHERE id=p_thread AND mailbox_id=p_box;IF t IS NULL THEN RAISE EXCEPTION 'Thread unavailable';END IF;END IF;
 INSERT INTO public.uni_mail_messages(id,thread_id,from_address,to_addresses,body_text,direction,state,created_by) VALUES(p_request,t,b.address,p_to,p_body,'outbound','draft',auth.uid());
 INSERT INTO public.uni_mail_events(thread_id,actor_id,event_type,details) VALUES(t,auth.uid(),'draft_created',jsonb_build_object('message_id',p_request));RETURN p_request;END $function$;
CREATE OR REPLACE FUNCTION public.uni_mail_access(p_box uuid, p_send boolean DEFAULT false)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 SELECT unipathway_identity.session_approved() IS TRUE AND auth.uid() IS NOT NULL AND EXISTS(SELECT 1 FROM public.uni_mailboxes b JOIN public.profiles p ON p.tenant_id=b.tenant_id AND p.user_id=auth.uid() WHERE b.id=p_box AND
 ((NOT p_send AND public.can_manage_unipathway_microsoft(b.tenant_id)) OR EXISTS(SELECT 1 FROM public.uni_mail_members m WHERE m.mailbox_id=b.id AND m.user_id=auth.uid() AND (NOT p_send OR m.can_send))))
$function$;