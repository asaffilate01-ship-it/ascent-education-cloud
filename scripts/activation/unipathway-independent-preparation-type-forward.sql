-- FIRST transaction only. Commit through the approved migration ledger before installing
-- the separate provision candidate. This sentinel means NO external awarding body.
-- Do not insert a programme, change an existing award or use this label as accreditation.
ALTER TYPE public.awarding_body ADD VALUE IF NOT EXISTS 'INDEPENDENT_PREPARATION';

-- Block use of the sentinel in the interval between the two committed migrations.
CREATE FUNCTION public.unipathway_preparation_type_pending_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $f$
BEGIN
 IF NEW.awarding_body::text='INDEPENDENT_PREPARATION' THEN RAISE EXCEPTION 'Independent preparation provisioning migration not installed';END IF;
 RETURN NEW;
END $f$;
REVOKE ALL ON FUNCTION public.unipathway_preparation_type_pending_guard() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER unipathway_preparation_type_pending BEFORE INSERT OR UPDATE OF awarding_body ON public.programmes FOR EACH ROW EXECUTE FUNCTION public.unipathway_preparation_type_pending_guard();
