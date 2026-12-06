-- Forward-only waiting-list requests and read-time availability notices.
-- Requires installed tutorial booking candidate. No external messages, automatic bookings,
-- payments or reserved queue priority. Per-centre existing tutorial gate is authoritative.
DO $preflight$
BEGIN
 IF to_regclass('unipathway_ielts_tutorial.slots') IS NULL OR to_regprocedure('unipathway_ielts_tutorial.clash(uuid,uuid,uuid,uuid,timestamptz,timestamptz,text)') IS NULL THEN RAISE EXCEPTION 'Install reviewed tutorial predecessor first'; END IF;
END $preflight$;
CREATE TABLE unipathway_ielts_tutorial.waitlist (
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL REFERENCES public.tenants(id),student_id uuid NOT NULL,
 topic text NOT NULL CHECK(topic IN ('diagnostic','listening','reading','writing','speaking','grammar','pronunciation')),
 mode text NOT NULL CHECK(mode IN ('online','in_class')),
 status text NOT NULL DEFAULT 'waiting' CHECK(status IN ('waiting','withdrawn','fulfilled')),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 requested_at timestamptz NOT NULL DEFAULT now(),expires_at timestamptz NOT NULL DEFAULT now()+interval '30 days',
 fulfilled_slot uuid REFERENCES unipathway_ielts_tutorial.slots(id),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tenant_id,student_id,topic,mode),
 CHECK(expires_at>requested_at),
 CHECK((status='fulfilled')=(fulfilled_slot IS NOT NULL))
);
CREATE INDEX ielts_waitlist_centre_queue ON unipathway_ielts_tutorial.waitlist(tenant_id,status,requested_at,id);
ALTER TABLE unipathway_ielts_tutorial.waitlist ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON unipathway_ielts_tutorial.waitlist FROM PUBLIC,anon,authenticated,service_role;

-- Count only open, approved, non-conflicting actual slots. No private details leak to peers.
CREATE FUNCTION unipathway_ielts_tutorial.wait_matches(t uuid,u uuid,k text,md text) RETURNS integer
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $f$
 SELECT count(*)::integer FROM unipathway_ielts_tutorial.slots s
 WHERE s.tenant_id=t AND s.topic=k AND s.mode=md AND s.status='open'
 AND s.starts_at>now() AND s.starts_at<=now()+interval '30 days'
 AND unipathway_ielts_tutorial.approved(t,u,'student') AND unipathway_ielts_tutorial.approved(t,s.tutor_id,'lecturer')
 AND NOT unipathway_ielts_tutorial.clash(t,s.id,s.tutor_id,u,s.starts_at,s.ends_at,s.room)
$f$;
CREATE FUNCTION unipathway_ielts_tutorial.wait_workspace(t uuid,r text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid:=auth.uid(); manager boolean:=r IN ('centre_director','programme_leader'); rows jsonb:='[]'; ok boolean;
BEGIN
 IF r NOT IN ('student','centre_director','programme_leader') OR NOT unipathway_ielts_tutorial.member(t,a,r) THEN RAISE EXCEPTION 'Verified centre membership required' USING ERRCODE='42501'; END IF;
 IF NOT unipathway_ielts_tutorial.enabled(t) THEN RETURN jsonb_build_object('tenant_id',t,'actor_id',a,'role',r,'enabled',false,'eligible',false,'requests',rows); END IF;
 ok:=manager OR unipathway_ielts_tutorial.approved(t,a,'student');
 IF ok THEN
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.requested_at,q.id),'[]') INTO rows FROM(
   SELECT w.id,w.tenant_id,w.student_id,CASE WHEN manager THEN coalesce(p.full_name,'Learner') ELSE NULL END student_name,w.topic,w.mode,w.status,w.revision,w.requested_at,w.expires_at,w.fulfilled_slot,
    CASE WHEN w.status='waiting' AND w.expires_at>now() THEN unipathway_ielts_tutorial.wait_matches(t,w.student_id,w.topic,w.mode) ELSE 0 END matching_count
   FROM unipathway_ielts_tutorial.waitlist w LEFT JOIN public.profiles p ON p.user_id=w.student_id AND p.tenant_id=t
   WHERE w.tenant_id=t AND ((r='student' AND w.student_id=a) OR (manager AND w.status='waiting' AND w.expires_at>now() AND unipathway_ielts_tutorial.approved(t,w.student_id,'student')))
   ORDER BY w.requested_at,w.id LIMIT 201
  ) q;
  IF jsonb_array_length(rows)>200 THEN RAISE EXCEPTION 'Waiting list exceeds verified review limit'; END IF;
 END IF;
 RETURN jsonb_build_object('tenant_id',t,'actor_id',a,'role',r,'enabled',true,'eligible',ok,'requests',rows);
END $f$;
CREATE FUNCTION unipathway_ielts_tutorial.wait_command(t uuid,req uuid,action text,entry uuid,rev integer,k text,md text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid:=auth.uid(); h text; prior jsonb; w unipathway_ielts_tutorial.waitlist; answer jsonb;
BEGIN
 IF NOT unipathway_ielts_tutorial.approved(t,a,'student') OR NOT unipathway_ielts_tutorial.enabled(t) THEN RAISE EXCEPTION 'Approved learner required' USING ERRCODE='42501'; END IF;
 IF action IS NULL OR action NOT IN ('join','withdraw') OR entry IS NULL OR rev IS NULL OR rev<0 OR k IS NULL OR k NOT IN ('diagnostic','listening','reading','writing','speaking','grammar','pronunciation') OR md IS NULL OR md NOT IN ('online','in_class') THEN RAISE EXCEPTION 'Valid waiting-list action required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(t::text,654));
 h:=unipathway_ielts_tutorial.fingerprint(jsonb_build_array(action,entry,rev,k,md));
 prior:=unipathway_ielts_tutorial.receipt(t,a,req,'waitlist_'||action,h);IF prior IS NOT NULL THEN RETURN prior;END IF;
 SELECT * INTO w FROM unipathway_ielts_tutorial.waitlist x WHERE x.tenant_id=t AND x.student_id=a AND x.topic=k AND x.mode=md FOR UPDATE;
 IF FOUND AND (w.id IS DISTINCT FROM entry OR w.revision IS DISTINCT FROM rev) THEN RAISE EXCEPTION 'Waiting-list request changed; refresh'; END IF;
 IF NOT FOUND AND rev<>0 THEN RAISE EXCEPTION 'Waiting-list request unavailable; refresh'; END IF;
 IF action='join' THEN
  IF w.id IS NOT NULL AND w.status='waiting' AND w.expires_at>now() THEN RAISE EXCEPTION 'Already waiting for this topic and delivery mode'; END IF;
  IF EXISTS(SELECT 1 FROM unipathway_ielts_tutorial.slots s WHERE s.tenant_id=t AND s.student_id=a AND s.topic=k AND s.mode=md AND s.status='booked' AND s.ends_at>now()) THEN RAISE EXCEPTION 'Existing matching tutorial reservation'; END IF;
  IF w.id IS NULL THEN
   INSERT INTO unipathway_ielts_tutorial.waitlist(id,tenant_id,student_id,topic,mode) VALUES(entry,t,a,k,md) RETURNING * INTO w;
  ELSE
   UPDATE unipathway_ielts_tutorial.waitlist x SET status='waiting',requested_at=now(),expires_at=now()+interval '30 days',fulfilled_slot=NULL,revision=x.revision+1,updated_at=now()
    WHERE x.id=entry AND x.tenant_id=t AND x.student_id=a RETURNING * INTO w;
  END IF;
 ELSE
  IF w.id IS NULL OR w.status<>'waiting' THEN RAISE EXCEPTION 'Active waiting-list request required'; END IF;
  UPDATE unipathway_ielts_tutorial.waitlist x SET status='withdrawn',revision=x.revision+1,updated_at=now() WHERE x.id=entry AND x.tenant_id=t AND x.student_id=a RETURNING * INTO w;
 END IF;
 answer:=jsonb_build_object('id',w.id,'tenant_id',w.tenant_id,'student_id',w.student_id,'topic',w.topic,'mode',w.mode,'revision',w.revision,'status',w.status);
 INSERT INTO unipathway_ielts_tutorial.audit(request_id,tenant_id,actor_id,action,fingerprint,result) VALUES(req,t,a,'waitlist_'||action,h,answer);
 RETURN answer;
END $f$;
-- Mark a matching request fulfilled only after the actual booking is saved.
-- A later cancellation is not an automatic rejoin or a new reservation.
CREATE FUNCTION unipathway_ielts_tutorial.fulfil_waitlist() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE w unipathway_ielts_tutorial.waitlist;
BEGIN
 IF NEW.status='booked' AND OLD.status='open' AND NEW.student_id IS NOT NULL THEN
  UPDATE unipathway_ielts_tutorial.waitlist x SET status='fulfilled',fulfilled_slot=NEW.id,revision=x.revision+1,updated_at=now()
   WHERE x.tenant_id=NEW.tenant_id AND x.student_id=NEW.student_id AND x.topic=NEW.topic AND x.mode=NEW.mode AND x.status='waiting' AND x.expires_at>now()
   RETURNING * INTO w;
  IF FOUND THEN
   INSERT INTO unipathway_ielts_tutorial.audit(request_id,tenant_id,actor_id,action,fingerprint,slot_id,result)
    VALUES(gen_random_uuid(),w.tenant_id,NEW.student_id,'waitlist_fulfilled',unipathway_ielts_tutorial.fingerprint(jsonb_build_array(w.id,w.revision,NEW.id)),NEW.id,jsonb_build_object('id',w.id,'revision',w.revision,'status','fulfilled'));
  END IF;
 END IF;
 RETURN NEW;
END $f$;
CREATE TRIGGER ielts_tutorial_waitlist_fulfil AFTER UPDATE OF status ON unipathway_ielts_tutorial.slots FOR EACH ROW EXECUTE FUNCTION unipathway_ielts_tutorial.fulfil_waitlist();
REVOKE ALL ON FUNCTION unipathway_ielts_tutorial.wait_matches(uuid,uuid,text,text),unipathway_ielts_tutorial.wait_workspace(uuid,text),unipathway_ielts_tutorial.wait_command(uuid,uuid,text,uuid,integer,text,text),unipathway_ielts_tutorial.fulfil_waitlist() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION unipathway_ielts_tutorial.wait_workspace(uuid,text),unipathway_ielts_tutorial.wait_command(uuid,uuid,text,uuid,integer,text,text) TO authenticated;
CREATE FUNCTION public.get_ielts_tutorial_waitlist(p_tenant uuid,p_role text) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_tutorial.wait_workspace(p_tenant,p_role) $f$;
CREATE FUNCTION public.manage_ielts_tutorial_waitlist(p_tenant uuid,p_request uuid,p_action text,p_entry uuid,p_revision integer,p_topic text,p_mode text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_tutorial.wait_command(p_tenant,p_request,p_action,p_entry,p_revision,p_topic,p_mode) $f$;
REVOKE ALL ON FUNCTION public.get_ielts_tutorial_waitlist(uuid,text),public.manage_ielts_tutorial_waitlist(uuid,uuid,text,uuid,integer,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_ielts_tutorial_waitlist(uuid,text),public.manage_ielts_tutorial_waitlist(uuid,uuid,text,uuid,integer,text,text) TO authenticated;
NOTIFY pgrst,'reload schema';
