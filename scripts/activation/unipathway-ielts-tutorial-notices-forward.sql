-- Private IELTS tutorial alerts. Install only after accepted tutorial and waiting-list patches.
-- Optional email is transactional, consent-bound and separately disabled. No backfill.
DO $preflight$
BEGIN
 IF to_regclass('unipathway_ielts_tutorial.slots') IS NULL OR to_regclass('unipathway_ielts_tutorial.waitlist') IS NULL OR to_regprocedure('unipathway_ielts_tutorial.wait_matches(uuid,uuid,text,text)') IS NULL OR NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='auth' AND table_name='users' AND column_name='email_confirmed_at') THEN RAISE EXCEPTION 'Reconcile tutorial and verified identity predecessors';END IF;
END $preflight$;
CREATE SCHEMA unipathway_ielts_notice;
REVOKE ALL ON SCHEMA unipathway_ielts_notice FROM PUBLIC,anon,authenticated,service_role;
GRANT USAGE ON SCHEMA unipathway_ielts_notice TO authenticated,service_role;
CREATE TABLE unipathway_ielts_notice.gates(tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id),enabled boolean NOT NULL DEFAULT false,email_enabled boolean NOT NULL DEFAULT false,CHECK(NOT email_enabled OR enabled));
CREATE TABLE unipathway_ielts_notice.preferences(
 tenant_id uuid NOT NULL REFERENCES public.tenants(id),user_id uuid NOT NULL,role text NOT NULL CHECK(role IN ('student','lecturer')),
 email_opt_in boolean NOT NULL DEFAULT false,email_hash text,revision integer NOT NULL DEFAULT 1 CHECK(revision>0),updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,user_id,role),CHECK(email_opt_in=(email_hash IS NOT NULL))
);
CREATE TABLE unipathway_ielts_notice.events(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL REFERENCES public.tenants(id),user_id uuid NOT NULL,role text NOT NULL CHECK(role IN ('student','lecturer')),
 kind text NOT NULL CHECK(kind IN ('booked','cancelled','reminder','availability')),source_id uuid NOT NULL,source_revision integer NOT NULL CHECK(source_revision>0),
 created_at timestamptz NOT NULL DEFAULT now(),read_at timestamptz,
 email_state text NOT NULL DEFAULT 'not_requested' CHECK(email_state IN ('not_requested','queued','processing','accepted','suppressed','needs_review')),
 consent_revision integer,email_hash text,lease uuid,leased_at timestamptz,provider_id text,updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tenant_id,user_id,role,kind,source_id,source_revision),
 CHECK((email_state='processing')=(lease IS NOT NULL)),
 CHECK(email_state<>'accepted' OR provider_id IS NOT NULL)
);
CREATE INDEX ielts_notice_owner ON unipathway_ielts_notice.events(tenant_id,user_id,role,created_at DESC);
CREATE INDEX ielts_notice_queue ON unipathway_ielts_notice.events(tenant_id,email_state,created_at);
ALTER TABLE unipathway_ielts_notice.gates ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_ielts_notice.preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE unipathway_ielts_notice.events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA unipathway_ielts_notice FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION unipathway_ielts_notice.enabled(t uuid,mail boolean DEFAULT false) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $f$
 SELECT unipathway_ielts_tutorial.enabled(t) AND EXISTS(SELECT 1 FROM unipathway_ielts_notice.gates g WHERE g.tenant_id=t AND g.enabled AND (NOT mail OR g.email_enabled))
$f$;
CREATE FUNCTION unipathway_ielts_notice.address(u uuid) RETURNS text LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $f$
 SELECT lower(btrim(a.email)) FROM auth.users a WHERE a.id=u AND a.email_confirmed_at IS NOT NULL AND a.deleted_at IS NULL AND NOT coalesce(a.is_anonymous,true) AND (a.banned_until IS NULL OR a.banned_until<=now()) AND length(a.email)<=254 AND a.email ~ '^[A-Za-z0-9.!#$%&*+/=?^_{}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,63}$'
$f$;
CREATE FUNCTION unipathway_ielts_notice.email_hash(v text) RETURNS text LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $f$ SELECT unipathway_ielts_tutorial.fingerprint(to_jsonb(v)) $f$;
CREATE FUNCTION unipathway_ielts_notice.add_event(t uuid,u uuid,r text,k text,source uuid,rev integer) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $f$
DECLARE p unipathway_ielts_notice.preferences; addr text; queue boolean:=false; inserted uuid;
BEGIN
 IF NOT unipathway_ielts_notice.enabled(t) OR NOT unipathway_ielts_tutorial.approved(t,u,r) THEN RETURN false;END IF;
 IF unipathway_ielts_notice.enabled(t,true) THEN
  SELECT * INTO p FROM unipathway_ielts_notice.preferences x WHERE x.tenant_id=t AND x.user_id=u AND x.role=r AND x.email_opt_in;
  IF FOUND THEN addr:=unipathway_ielts_notice.address(u);queue:=coalesce(p.email_hash=unipathway_ielts_notice.email_hash(addr),false);END IF;
 END IF;
 INSERT INTO unipathway_ielts_notice.events(tenant_id,user_id,role,kind,source_id,source_revision,email_state,consent_revision,email_hash)
 VALUES(t,u,r,k,source,rev,CASE WHEN queue THEN 'queued' ELSE 'not_requested' END,CASE WHEN queue THEN p.revision END,CASE WHEN queue THEN p.email_hash END)
 ON CONFLICT(tenant_id,user_id,role,kind,source_id,source_revision) DO NOTHING RETURNING id INTO inserted;
 RETURN inserted IS NOT NULL;
END $f$;
CREATE FUNCTION unipathway_ielts_notice.slot_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE k text;
BEGIN
 IF OLD.status='open' AND NEW.status='booked' THEN k:='booked';
 ELSIF OLD.status='booked' AND NEW.status='cancelled' THEN k:='cancelled';
 ELSE RETURN NEW;END IF;
 PERFORM unipathway_ielts_notice.add_event(NEW.tenant_id,NEW.student_id,'student',k,NEW.id,NEW.revision);
 PERFORM unipathway_ielts_notice.add_event(NEW.tenant_id,NEW.tutor_id,'lecturer',k,NEW.id,NEW.revision);
 RETURN NEW;
END $f$;
CREATE TRIGGER ielts_tutorial_notice_slot AFTER UPDATE OF status ON unipathway_ielts_tutorial.slots FOR EACH ROW EXECUTE FUNCTION unipathway_ielts_notice.slot_event();
CREATE FUNCTION unipathway_ielts_notice.current_event(v unipathway_ielts_notice.events) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $f$
BEGIN
 IF NOT unipathway_ielts_notice.enabled(v.tenant_id,true) OR NOT unipathway_ielts_tutorial.approved(v.tenant_id,v.user_id,v.role) OR v.created_at<now()-interval '24 hours' THEN RETURN false;END IF;
 IF v.kind='availability' THEN
  RETURN EXISTS(SELECT 1 FROM unipathway_ielts_tutorial.waitlist w WHERE w.id=v.source_id AND w.tenant_id=v.tenant_id AND w.student_id=v.user_id AND v.role='student' AND w.revision=v.source_revision AND w.status='waiting' AND w.expires_at>now() AND unipathway_ielts_tutorial.wait_matches(w.tenant_id,w.student_id,w.topic,w.mode)>0);
 END IF;
 RETURN EXISTS(SELECT 1 FROM unipathway_ielts_tutorial.slots s WHERE s.id=v.source_id AND s.tenant_id=v.tenant_id AND s.revision=v.source_revision AND ((v.role='student' AND s.student_id=v.user_id) OR (v.role='lecturer' AND s.tutor_id=v.user_id)) AND ((v.kind='cancelled' AND s.status='cancelled') OR (v.kind IN ('booked','reminder') AND s.status='booked' AND s.starts_at>now() AND unipathway_ielts_tutorial.approved(s.tenant_id,s.tutor_id,'lecturer') AND unipathway_ielts_tutorial.approved(s.tenant_id,s.student_id,'student'))));
END $f$;
CREATE FUNCTION unipathway_ielts_notice.mail_address(v unipathway_ielts_notice.events) RETURNS text LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $f$
DECLARE addr text;
BEGIN
 IF NOT unipathway_ielts_notice.current_event(v) THEN RETURN NULL;END IF;
 addr:=unipathway_ielts_notice.address(v.user_id);
 IF addr IS NULL OR v.email_hash IS DISTINCT FROM unipathway_ielts_notice.email_hash(addr) OR NOT EXISTS(SELECT 1 FROM unipathway_ielts_notice.preferences p WHERE p.tenant_id=v.tenant_id AND p.user_id=v.user_id AND p.role=v.role AND p.email_opt_in AND p.revision=v.consent_revision AND p.email_hash=v.email_hash) THEN RETURN NULL;END IF;
 RETURN addr;
END $f$;
CREATE FUNCTION unipathway_ielts_notice.workspace(t uuid,r text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid:=auth.uid(); p unipathway_ielts_notice.preferences; addr text; enabled boolean; ok boolean; rows jsonb:='[]';
BEGIN
 IF r NOT IN ('student','lecturer') OR NOT unipathway_ielts_tutorial.member(t,a,r) THEN RAISE EXCEPTION 'Verified centre participant required' USING ERRCODE='42501';END IF;
 enabled:=unipathway_ielts_notice.enabled(t);ok:=enabled AND unipathway_ielts_tutorial.approved(t,a,r);
 IF ok THEN
  SELECT * INTO p FROM unipathway_ielts_notice.preferences x WHERE x.tenant_id=t AND x.user_id=a AND x.role=r;
  addr:=unipathway_ielts_notice.address(a);
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.created_at DESC,q.id),'[]') INTO rows FROM(SELECT e.id,e.tenant_id,e.kind,e.source_id,e.created_at,e.read_at,e.email_state FROM unipathway_ielts_notice.events e WHERE e.tenant_id=t AND e.user_id=a AND e.role=r ORDER BY e.created_at DESC,e.id LIMIT 101)q;
 END IF;
 RETURN jsonb_build_object('tenant_id',t,'actor_id',a,'role',r,'enabled',enabled,'eligible',ok,'email_enabled',ok AND unipathway_ielts_notice.enabled(t,true),'verified_email',addr IS NOT NULL,'email_opt_in',coalesce(p.email_opt_in,false) AND addr IS NOT NULL AND p.email_hash=unipathway_ielts_notice.email_hash(addr),'revision',coalesce(p.revision,0),'events',rows);
END $f$;
CREATE FUNCTION unipathway_ielts_notice.preference(t uuid,r text,rev integer,allow boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid:=auth.uid(); p unipathway_ielts_notice.preferences; addr text; h text;
BEGIN
 IF r NOT IN ('student','lecturer') OR NOT unipathway_ielts_tutorial.member(t,a,r) OR allow IS NULL OR rev IS NULL OR rev<0 OR (allow AND (NOT unipathway_ielts_notice.enabled(t,true) OR NOT unipathway_ielts_tutorial.approved(t,a,r))) THEN RAISE EXCEPTION 'Verified participant required';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(t::text,654));
 IF allow THEN addr:=unipathway_ielts_notice.address(a);IF addr IS NULL THEN RAISE EXCEPTION 'Verified email required';END IF;h:=unipathway_ielts_notice.email_hash(addr);END IF;
 SELECT * INTO p FROM unipathway_ielts_notice.preferences x WHERE x.tenant_id=t AND x.user_id=a AND x.role=r FOR UPDATE;
 IF coalesce(p.revision,0)<>rev THEN RAISE EXCEPTION 'Preference changed; refresh';END IF;
 INSERT INTO unipathway_ielts_notice.preferences(tenant_id,user_id,role,email_opt_in,email_hash) VALUES(t,a,r,allow,h)
 ON CONFLICT(tenant_id,user_id,role) DO UPDATE SET email_opt_in=EXCLUDED.email_opt_in,email_hash=EXCLUDED.email_hash,revision=unipathway_ielts_notice.preferences.revision+1,updated_at=now() RETURNING * INTO p;
 UPDATE unipathway_ielts_notice.events e SET email_state='suppressed',updated_at=now() WHERE e.tenant_id=t AND e.user_id=a AND e.role=r AND e.email_state='queued';
 RETURN jsonb_build_object('tenant_id',t,'actor_id',a,'role',r,'email_opt_in',allow,'revision',p.revision);
END $f$;
CREATE FUNCTION unipathway_ielts_notice.mark_read(t uuid,r text,entry uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid:=auth.uid();found_id uuid;
BEGIN
 IF r NOT IN ('student','lecturer') OR NOT unipathway_ielts_tutorial.approved(t,a,r) OR NOT unipathway_ielts_notice.enabled(t) THEN RAISE EXCEPTION 'Approved participant required';END IF;
 UPDATE unipathway_ielts_notice.events e SET read_at=coalesce(e.read_at,now()) WHERE e.id=entry AND e.tenant_id=t AND e.user_id=a AND e.role=r RETURNING e.id INTO found_id;
 IF found_id IS NULL THEN RAISE EXCEPTION 'Notice unavailable';END IF;RETURN found_id;
END $f$;
-- Bounded scan, one reminder per booked revision and one availability notice per waiting request.
CREATE FUNCTION unipathway_ielts_notice.scan(t uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE v record;n integer:=0;
BEGIN
 IF NOT unipathway_ielts_notice.enabled(t) THEN RETURN 0;END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(t::text,654));
 FOR v IN SELECT s.id,s.revision,z.u,z.r FROM unipathway_ielts_tutorial.slots s CROSS JOIN LATERAL (VALUES(s.student_id,'student'::text),(s.tutor_id,'lecturer'::text)) z(u,r)
  WHERE s.tenant_id=t AND s.status='booked' AND s.starts_at>now() AND s.starts_at<=now()+interval '24 hours'
  AND unipathway_ielts_tutorial.approved(t,s.student_id,'student') AND unipathway_ielts_tutorial.approved(t,s.tutor_id,'lecturer')
  AND NOT EXISTS(SELECT 1 FROM unipathway_ielts_notice.events e WHERE e.tenant_id=t AND e.user_id=z.u AND e.role=z.r AND e.kind='reminder' AND e.source_id=s.id AND e.source_revision=s.revision)
  ORDER BY s.starts_at,s.id,z.r LIMIT 100
 LOOP IF unipathway_ielts_notice.add_event(t,v.u,v.r,'reminder',v.id,v.revision) THEN n:=n+1;END IF;END LOOP;
 FOR v IN SELECT w.id,w.revision,w.student_id FROM unipathway_ielts_tutorial.waitlist w WHERE w.tenant_id=t AND w.status='waiting' AND w.expires_at>now() AND unipathway_ielts_tutorial.approved(t,w.student_id,'student')
  AND NOT EXISTS(SELECT 1 FROM unipathway_ielts_notice.events e WHERE e.tenant_id=t AND e.user_id=w.student_id AND e.role='student' AND e.kind='availability' AND e.source_id=w.id AND e.source_revision=w.revision)
  AND unipathway_ielts_tutorial.wait_matches(t,w.student_id,w.topic,w.mode)>0 ORDER BY w.requested_at,w.id LIMIT 100
 LOOP IF unipathway_ielts_notice.add_event(t,v.student_id,'student','availability',v.id,v.revision) THEN n:=n+1;END IF;END LOOP;
 RETURN n;
END $f$;
CREATE FUNCTION unipathway_ielts_notice.claim(t uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE v unipathway_ielts_notice.events;addr text;
BEGIN
 -- Unknown sends are not automatically retried, even after a worker lease expires.
 UPDATE unipathway_ielts_notice.events e SET email_state='needs_review',lease=NULL,updated_at=now() WHERE e.tenant_id=t AND e.email_state='processing' AND e.leased_at<now()-interval '10 minutes';
 IF NOT unipathway_ielts_notice.enabled(t,true) THEN RETURN NULL;END IF;
 FOR v IN SELECT * FROM unipathway_ielts_notice.events e WHERE e.tenant_id=t AND e.email_state='queued' ORDER BY e.created_at,e.id LIMIT 50 FOR UPDATE SKIP LOCKED LOOP
  addr:=unipathway_ielts_notice.mail_address(v);
  IF addr IS NULL THEN UPDATE unipathway_ielts_notice.events e SET email_state='suppressed',updated_at=now() WHERE e.id=v.id;CONTINUE;END IF;
  UPDATE unipathway_ielts_notice.events e SET email_state='processing',lease=gen_random_uuid(),leased_at=now(),updated_at=now() WHERE e.id=v.id RETURNING * INTO v;
  RETURN jsonb_build_object('id',v.id,'tenant_id',v.tenant_id,'kind',v.kind,'lease',v.lease,'recipient',addr);
 END LOOP;
 RETURN NULL;
END $f$;
CREATE FUNCTION unipathway_ielts_notice.authorize_send(t uuid,entry uuid,l uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE v unipathway_ielts_notice.events;addr text;
BEGIN
 SELECT * INTO v FROM unipathway_ielts_notice.events e WHERE e.tenant_id=t AND e.id=entry AND e.lease=l AND e.email_state='processing' AND e.leased_at>=now()-interval '10 minutes' FOR UPDATE;
 IF NOT FOUND THEN RETURN NULL;END IF;
 addr:=unipathway_ielts_notice.mail_address(v);
 IF addr IS NULL THEN UPDATE unipathway_ielts_notice.events e SET email_state='suppressed',lease=NULL,updated_at=now() WHERE e.id=v.id;RETURN NULL;END IF;
 RETURN jsonb_build_object('id',v.id,'tenant_id',t,'kind',v.kind,'lease',l,'recipient',addr);
END $f$;
CREATE FUNCTION unipathway_ielts_notice.finish(t uuid,entry uuid,l uuid,outcome text,provider text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE v uuid;
BEGIN
 IF outcome IS NULL OR outcome NOT IN ('accepted','needs_review') OR (outcome='accepted' AND (provider IS NULL OR provider !~ '^[a-zA-Z0-9_-]{1,100}$')) OR (outcome='needs_review' AND provider IS NOT NULL) THEN RAISE EXCEPTION 'Valid provider receipt required';END IF;
 UPDATE unipathway_ielts_notice.events e SET email_state=outcome,provider_id=provider,lease=NULL,updated_at=now() WHERE e.tenant_id=t AND e.id=entry AND e.lease=l AND e.email_state='processing' RETURNING e.id INTO v;
 RETURN v IS NOT NULL;
END $f$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA unipathway_ielts_notice FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION unipathway_ielts_notice.workspace(uuid,text),unipathway_ielts_notice.preference(uuid,text,integer,boolean),unipathway_ielts_notice.mark_read(uuid,text,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION unipathway_ielts_notice.scan(uuid),unipathway_ielts_notice.claim(uuid),unipathway_ielts_notice.authorize_send(uuid,uuid,uuid),unipathway_ielts_notice.finish(uuid,uuid,uuid,text,text) TO service_role;
CREATE FUNCTION public.get_ielts_tutorial_notices(p_tenant uuid,p_role text) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_notice.workspace(p_tenant,p_role) $f$;
CREATE FUNCTION public.set_ielts_notice_preference(p_tenant uuid,p_role text,p_revision integer,p_enabled boolean) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_notice.preference(p_tenant,p_role,p_revision,p_enabled) $f$;
CREATE FUNCTION public.read_ielts_tutorial_notice(p_tenant uuid,p_role text,p_id uuid) RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_notice.mark_read(p_tenant,p_role,p_id) $f$;
CREATE FUNCTION public.scan_ielts_tutorial_notices(p_tenant uuid) RETURNS integer LANGUAGE sql SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_notice.scan(p_tenant) $f$;
CREATE FUNCTION public.claim_ielts_tutorial_notice(p_tenant uuid) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_notice.claim(p_tenant) $f$;
CREATE FUNCTION public.authorize_ielts_tutorial_notice(p_tenant uuid,p_id uuid,p_lease uuid) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_notice.authorize_send(p_tenant,p_id,p_lease) $f$;
CREATE FUNCTION public.finish_ielts_tutorial_notice(p_tenant uuid,p_id uuid,p_lease uuid,p_outcome text,p_provider_id text) RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path='' AS $f$ SELECT unipathway_ielts_notice.finish(p_tenant,p_id,p_lease,p_outcome,p_provider_id) $f$;
REVOKE ALL ON FUNCTION public.get_ielts_tutorial_notices(uuid,text),public.set_ielts_notice_preference(uuid,text,integer,boolean),public.read_ielts_tutorial_notice(uuid,text,uuid),public.scan_ielts_tutorial_notices(uuid),public.claim_ielts_tutorial_notice(uuid),public.authorize_ielts_tutorial_notice(uuid,uuid,uuid),public.finish_ielts_tutorial_notice(uuid,uuid,uuid,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_ielts_tutorial_notices(uuid,text),public.set_ielts_notice_preference(uuid,text,integer,boolean),public.read_ielts_tutorial_notice(uuid,text,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.scan_ielts_tutorial_notices(uuid),public.claim_ielts_tutorial_notice(uuid),public.authorize_ielts_tutorial_notice(uuid,uuid,uuid),public.finish_ielts_tutorial_notice(uuid,uuid,uuid,text,text) TO service_role;
NOTIFY pgrst,'reload schema';
