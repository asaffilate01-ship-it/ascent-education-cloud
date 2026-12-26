-- Optional after education-worker-contracts.sql. No existing records are copied.
CREATE TABLE public.uni_schedule_notice_gate (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id),
  enabled boolean NOT NULL DEFAULT false,
  approval_reference text NOT NULL CHECK(length(trim(approval_reference)) BETWEEN 8 AND 160)
);
CREATE TABLE public.uni_schedule_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  lecture_id uuid NOT NULL,
  operation text NOT NULL CHECK(operation IN ('INSERT','UPDATE','DELETE')),
  changed_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE public.uni_schedule_notice_gate ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uni_schedule_changes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.uni_schedule_notice_gate,public.uni_schedule_changes FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.uni_schedule_notice() RETURNS trigger LANGUAGE plpgsql
SECURITY DEFINER SET search_path='' AS $$
DECLARE centre uuid; lecture uuid; change_id uuid;
BEGIN
  IF TG_OP='DELETE' THEN centre:=OLD.tenant_id; lecture:=OLD.id;
  ELSE centre:=NEW.tenant_id; lecture:=NEW.id; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.uni_schedule_notice_gate g
    JOIN public.uni_factory_delivery_gate f USING(tenant_id)
    WHERE g.tenant_id=centre AND g.enabled AND f.enabled AND f.enabled_at<=now())
  THEN RETURN NULL; END IF;
  IF TG_OP='UPDATE' THEN
    IF OLD IS NOT DISTINCT FROM NEW THEN RETURN NULL; END IF;
    IF (OLD.tenant_id,OLD.id) IS DISTINCT FROM (NEW.tenant_id,NEW.id)
    THEN RAISE EXCEPTION 'Schedule identity changed'; END IF;
  END IF;
  INSERT INTO public.uni_schedule_changes(tenant_id,lecture_id,operation)
    VALUES(centre,lecture,TG_OP) RETURNING id INTO change_id;
  INSERT INTO public.omniqora_event_outbox(tenant_id,event_type,source_table,source_id,entity_type)
    VALUES(centre,'timetable.changed','uni_schedule_changes',change_id,'schedule_change');
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.uni_schedule_notice() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER uni_schedule_notice AFTER INSERT OR UPDATE OR DELETE ON public.scheduled_lectures
FOR EACH ROW EXECUTE FUNCTION public.uni_schedule_notice();
