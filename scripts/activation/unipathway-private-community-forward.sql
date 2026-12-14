-- REVIEW ONLY: managed forward candidate, after institutional identity/overlay.
-- Existing forum records are preserved, quarantined pending review. No gate seeded.
-- No member directory, private messages, attachments, external delivery or public posts.
BEGIN;
DO $require$ BEGIN
 IF to_regprocedure('unipathway_identity.session_approved()') IS NULL OR
    to_regclass('public.forum_threads') IS NULL OR to_regclass('public.forum_replies') IS NULL OR
    to_regclass('public.student_enrolments') IS NULL THEN
   RAISE EXCEPTION 'Institutional identity and existing forum foundation required';
 END IF;
END $require$;
CREATE SCHEMA unipathway_community;
REVOKE ALL ON SCHEMA unipathway_community FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA unipathway_community TO authenticated;
CREATE TABLE unipathway_community.gates(
 tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id), enabled boolean NOT NULL DEFAULT false,
 approval_reference text NOT NULL CHECK(length(btrim(approval_reference)) BETWEEN 20 AND 500)
);
CREATE TABLE unipathway_community.moderation(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL REFERENCES public.tenants(id),
 module_id uuid NOT NULL REFERENCES public.modules(id), target_id uuid NOT NULL,
 action text NOT NULL CHECK(action IN ('approve_thread','reject_thread','approve_reply','reject_reply','pin','unpin','lock','unlock','solution','unsolution')),
 actor_id uuid NOT NULL, recorded_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE unipathway_community.gates ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_community.moderation ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA unipathway_community FROM PUBLIC,anon,authenticated;
ALTER TABLE public.forum_threads ADD COLUMN moderation_status text NOT NULL DEFAULT 'pending' CHECK(moderation_status IN ('pending','approved','rejected'));
ALTER TABLE public.forum_replies ADD COLUMN moderation_status text NOT NULL DEFAULT 'pending' CHECK(moderation_status IN ('pending','approved','rejected'));
-- Old public API cannot bypass the mediated operations even if grants are restored.
ALTER TABLE public.forum_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_replies ENABLE ROW LEVEL SECURITY;
CREATE POLICY community_direct_access_closed ON public.forum_threads AS RESTRICTIVE FOR ALL TO anon,authenticated USING(false) WITH CHECK(false);
CREATE POLICY community_direct_access_closed ON public.forum_replies AS RESTRICTIVE FOR ALL TO anon,authenticated USING(false) WITH CHECK(false);
REVOKE ALL ON public.forum_threads,public.forum_replies FROM PUBLIC,anon,authenticated;
DO $columns$ DECLARE c record; BEGIN
 FOR c IN SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public' AND table_name IN ('forum_threads','forum_replies') LOOP
  EXECUTE format('REVOKE ALL (%I) ON public.%I FROM PUBLIC,anon,authenticated',c.column_name,c.table_name);
 END LOOP;
END $columns$;
-- Existing reply counter function uses a legacy unqualified table name.
-- Retain trigger semantics, but bind the table and restrict direct execution.
CREATE OR REPLACE FUNCTION public.update_thread_reply_count() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $counter$
BEGIN
 IF TG_OP='INSERT' THEN UPDATE public.forum_threads SET reply_count=coalesce(reply_count,0)+1,last_activity_at=now() WHERE id=NEW.thread_id;
 ELSIF TG_OP='DELETE' THEN UPDATE public.forum_threads SET reply_count=greatest(0,coalesce(reply_count,0)-1) WHERE id=OLD.thread_id; END IF;
 RETURN coalesce(NEW,OLD);
END $counter$;
REVOKE ALL ON FUNCTION public.update_thread_reply_count() FROM PUBLIC,anon,authenticated;
CREATE INDEX community_thread_scope ON public.forum_threads(tenant_id,module_id,moderation_status,created_at DESC,id);
CREATE INDEX community_reply_scope ON public.forum_replies(thread_id,moderation_status,created_at,id);
-- Role is an explicitly requested verified membership, never a user metadata claim.
CREATE FUNCTION unipathway_community.actor(t uuid,r text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(auth.uid() IS NOT NULL AND t=public.get_user_tenant_id(auth.uid())
 AND unipathway_identity.session_approved() IS TRUE AND r IN ('student','lecturer','centre_director','programme_leader')
 AND EXISTS(SELECT 1 FROM public.user_roles u WHERE u.user_id=auth.uid() AND u.tenant_id=t AND u.role::text=r),false)
$$;
CREATE FUNCTION unipathway_community.module_allowed(t uuid,r text,m uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT unipathway_community.actor(t,r) AND EXISTS(
 SELECT 1 FROM public.modules x JOIN public.programmes p ON p.id=x.programme_id AND p.tenant_id=x.tenant_id
 WHERE x.id=m AND x.tenant_id=t AND x.status::text='active' AND p.status::text='active'
 AND (r IN ('centre_director','programme_leader') OR (r='lecturer' AND x.lecturer_id=auth.uid())
 OR (r='student' AND EXISTS(SELECT 1 FROM public.student_enrolments e WHERE e.student_id=auth.uid() AND e.tenant_id=t AND e.programme_id=p.id AND e.status::text='active'))))
$$;
CREATE FUNCTION unipathway_community.read_space(t uuid,r text,m uuid DEFAULT NULL,thread uuid DEFAULT NULL) RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE enabled boolean; staff boolean; spaces jsonb; topics jsonb:='[]'::jsonb; selected jsonb:=NULL; comments jsonb:='[]'::jsonb;
BEGIN
 IF NOT unipathway_community.actor(t,r) THEN RAISE EXCEPTION 'Verified institutional role required' USING ERRCODE='42501'; END IF;
 staff:=r<>'student';
 enabled:=EXISTS(SELECT 1 FROM unipathway_community.gates g WHERE g.tenant_id=t AND g.enabled);
 IF m IS NOT NULL AND NOT unipathway_community.module_allowed(t,r,m) THEN RAISE EXCEPTION 'Module access required' USING ERRCODE='42501'; END IF;
 IF thread IS NOT NULL AND m IS NULL THEN RAISE EXCEPTION 'Select a module first'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.title,q.id),'[]'::jsonb) INTO spaces FROM
 (SELECT x.id,x.title,x.code FROM public.modules x WHERE x.tenant_id=t AND unipathway_community.module_allowed(t,r,x.id) ORDER BY x.title,x.id LIMIT 200) q;
 IF enabled AND m IS NOT NULL THEN
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.is_pinned DESC,q.created_at DESC,q.id),'[]'::jsonb) INTO topics FROM
  (SELECT f.id,f.title,f.content,f.created_at,coalesce(f.is_pinned,false) AS is_pinned,coalesce(f.is_locked,false) AS is_locked,f.moderation_status,(f.author_id=auth.uid()) AS mine,
   (SELECT count(*)::int FROM public.forum_replies c WHERE c.thread_id=f.id AND (c.moderation_status='approved' OR c.author_id=auth.uid() OR staff)) AS reply_count
   FROM public.forum_threads f WHERE f.tenant_id=t AND f.module_id=m AND (f.moderation_status='approved' OR f.author_id=auth.uid() OR staff)
   ORDER BY coalesce(f.is_pinned,false) DESC,f.created_at DESC,f.id LIMIT 50) q;
  IF thread IS NOT NULL THEN
   SELECT to_jsonb(q) INTO selected FROM (SELECT f.id,f.title,f.content,f.created_at,coalesce(f.is_pinned,false) AS is_pinned,coalesce(f.is_locked,false) AS is_locked,f.moderation_status,(f.author_id=auth.uid()) AS mine,
    (SELECT count(*)::int FROM public.forum_replies c WHERE c.thread_id=f.id AND (c.moderation_status='approved' OR c.author_id=auth.uid() OR staff)) AS reply_count
    FROM public.forum_threads f WHERE f.id=thread AND f.tenant_id=t AND f.module_id=m AND (f.moderation_status='approved' OR f.author_id=auth.uid() OR staff)) q;
   IF selected IS NULL THEN RAISE EXCEPTION 'Topic unavailable' USING ERRCODE='42501'; END IF;
   SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.created_at,q.id),'[]'::jsonb) INTO comments FROM
   (SELECT c.id,c.thread_id,c.content,c.created_at,c.moderation_status,(c.author_id=auth.uid()) AS mine,coalesce(c.is_solution,false) AS is_solution
    FROM public.forum_replies c WHERE c.thread_id=thread AND (c.moderation_status='approved' OR c.author_id=auth.uid() OR staff)
    ORDER BY c.created_at,c.id LIMIT 100) q;
  END IF;
 END IF;
 RETURN jsonb_build_object('contract','uni-community.v1','tenant_id',t,'actor_id',auth.uid(),'role',r,'module_id',m,'thread_id',thread,
 'enabled',enabled,'can_moderate',enabled AND staff,'spaces',spaces,'topics',topics,'selected',selected,'replies',comments);
END $$;
CREATE FUNCTION unipathway_community.act(t uuid,r text,m uuid,op text,target uuid,request_id uuid,title text,body text) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE topic public.forum_threads; comment public.forum_replies; changed boolean:=false; status text; result_id uuid; staff boolean; subject text:=btrim(coalesce(title,'')); message text:=btrim(coalesce(body,''));
BEGIN
 IF NOT unipathway_community.module_allowed(t,r,m) THEN RAISE EXCEPTION 'Module access required' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM unipathway_community.gates g WHERE g.tenant_id=t AND g.enabled FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Community release disabled' USING ERRCODE='42501'; END IF;
 staff:=r<>'student';
 IF op='post' THEN
  IF request_id IS NULL OR target IS NOT NULL OR length(subject) NOT BETWEEN 3 AND 160 OR length(message) NOT BETWEEN 3 AND 4000 THEN RAISE EXCEPTION 'Invalid topic draft'; END IF;
  INSERT INTO public.forum_threads(id,tenant_id,module_id,title,content,author_id,author_name,moderation_status,is_pinned,is_locked)
   VALUES(request_id,t,m,subject,message,auth.uid(),CASE WHEN staff THEN 'Teaching team' ELSE 'Learner' END,'pending',false,false) ON CONFLICT(id) DO NOTHING;
  SELECT * INTO topic FROM public.forum_threads f WHERE f.id=request_id AND f.tenant_id=t AND f.module_id=m AND f.author_id=auth.uid() AND f.title=subject AND f.content=message;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request reference conflict' USING ERRCODE='42501'; END IF;
  result_id:=topic.id;status:=topic.moderation_status;
 ELSIF op='reply' THEN
  IF request_id IS NULL OR target IS NULL OR length(message) NOT BETWEEN 3 AND 4000 OR subject<>'' THEN RAISE EXCEPTION 'Invalid reply draft'; END IF;
  SELECT * INTO topic FROM public.forum_threads f WHERE f.id=target AND f.tenant_id=t AND f.module_id=m FOR UPDATE;
  IF NOT FOUND OR topic.moderation_status<>'approved' OR coalesce(topic.is_locked,false) THEN RAISE EXCEPTION 'Topic is not accepting replies' USING ERRCODE='42501'; END IF;
  INSERT INTO public.forum_replies(id,thread_id,author_id,author_name,content,moderation_status,is_solution)
   VALUES(request_id,topic.id,auth.uid(),CASE WHEN staff THEN 'Teaching team' ELSE 'Learner' END,message,'pending',false) ON CONFLICT(id) DO NOTHING;
  SELECT * INTO comment FROM public.forum_replies c WHERE c.id=request_id AND c.thread_id=topic.id AND c.author_id=auth.uid() AND c.content=message;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request reference conflict' USING ERRCODE='42501'; END IF;
  result_id:=comment.id;status:=comment.moderation_status;
 ELSE
  IF NOT staff OR target IS NULL OR request_id IS NOT NULL OR subject<>'' OR message<>'' OR op NOT IN ('approve_thread','reject_thread','approve_reply','reject_reply','pin','unpin','lock','unlock','solution','unsolution') THEN RAISE EXCEPTION 'Assigned moderator required' USING ERRCODE='42501'; END IF;
  IF op IN ('approve_reply','reject_reply','solution','unsolution') THEN
   SELECT f.* INTO topic FROM public.forum_threads f JOIN public.forum_replies c ON c.thread_id=f.id WHERE c.id=target AND f.tenant_id=t AND f.module_id=m FOR UPDATE OF f;
   IF NOT FOUND OR topic.moderation_status<>'approved' THEN RAISE EXCEPTION 'Topic unavailable' USING ERRCODE='42501'; END IF;
   SELECT * INTO comment FROM public.forum_replies c WHERE c.id=target AND c.thread_id=topic.id FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'Reply unavailable' USING ERRCODE='42501'; END IF;
   IF op IN ('approve_reply','reject_reply') THEN
    status:=CASE WHEN op='approve_reply' THEN 'approved' ELSE 'rejected' END;
    IF status='approved' AND comment.author_id=auth.uid() THEN RAISE EXCEPTION 'Independent staff review required' USING ERRCODE='42501'; END IF;
    -- Approval is from pending only. Rejection may withdraw approved content.
    IF comment.moderation_status=status THEN changed:=false;
    ELSIF comment.moderation_status='pending' OR (status='rejected' AND comment.moderation_status='approved') THEN
     UPDATE public.forum_replies SET moderation_status=status,is_solution=CASE WHEN status='rejected' THEN false ELSE is_solution END WHERE id=target;changed:=true;
    ELSE RAISE EXCEPTION 'Moderation decision changed'; END IF;
   ELSE
    IF comment.moderation_status<>'approved' THEN RAISE EXCEPTION 'Approve reply before marking a solution'; END IF;
    UPDATE public.forum_replies SET is_solution=(op='solution') WHERE id=target AND is_solution IS DISTINCT FROM (op='solution');changed:=FOUND;status:='approved';
   END IF;
  ELSE
   SELECT * INTO topic FROM public.forum_threads f WHERE f.id=target AND f.tenant_id=t AND f.module_id=m FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'Topic unavailable' USING ERRCODE='42501'; END IF;
   IF op IN ('approve_thread','reject_thread') THEN
    status:=CASE WHEN op='approve_thread' THEN 'approved' ELSE 'rejected' END;
    IF status='approved' AND topic.author_id=auth.uid() THEN RAISE EXCEPTION 'Independent staff review required' USING ERRCODE='42501'; END IF;
    IF topic.moderation_status=status THEN changed:=false;
    ELSIF topic.moderation_status='pending' OR (status='rejected' AND topic.moderation_status='approved') THEN
     UPDATE public.forum_threads SET moderation_status=status WHERE id=target;changed:=true;
    ELSE RAISE EXCEPTION 'Moderation decision changed'; END IF;
   ELSE
    IF topic.moderation_status<>'approved' THEN RAISE EXCEPTION 'Approve topic first'; END IF;
    IF op IN ('pin','unpin') THEN UPDATE public.forum_threads SET is_pinned=(op='pin') WHERE id=target AND is_pinned IS DISTINCT FROM (op='pin');
    ELSE UPDATE public.forum_threads SET is_locked=(op='lock') WHERE id=target AND is_locked IS DISTINCT FROM (op='lock'); END IF;
    changed:=FOUND;status:='approved';
   END IF;
  END IF;
  IF changed THEN INSERT INTO unipathway_community.moderation(tenant_id,module_id,target_id,action,actor_id) VALUES(t,m,target,op,auth.uid()); END IF;
  result_id:=target;
 END IF;
 RETURN jsonb_build_object('contract','uni-community-action.v1','tenant_id',t,'actor_id',auth.uid(),'module_id',m,'action',op,'id',result_id,'moderation_status',status);
END $$;
CREATE FUNCTION public.get_uni_community_space(t uuid,r text,m uuid DEFAULT NULL,thread uuid DEFAULT NULL) RETURNS jsonb
 LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$ SELECT unipathway_community.read_space(t,r,m,thread) $$;
CREATE FUNCTION public.act_uni_community_space(t uuid,r text,m uuid,op text,target uuid,request_id uuid,title text,body text) RETURNS jsonb
 LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT unipathway_community.act(t,r,m,op,target,request_id,title,body) $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA unipathway_community FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION unipathway_community.read_space(uuid,text,uuid,uuid),unipathway_community.act(uuid,text,uuid,text,uuid,uuid,text,text) TO authenticated;
REVOKE ALL ON FUNCTION public.get_uni_community_space(uuid,text,uuid,uuid),public.act_uni_community_space(uuid,text,uuid,text,uuid,uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.get_uni_community_space(uuid,text,uuid,uuid),public.act_uni_community_space(uuid,text,uuid,text,uuid,uuid,text,text) TO authenticated;
COMMIT;
