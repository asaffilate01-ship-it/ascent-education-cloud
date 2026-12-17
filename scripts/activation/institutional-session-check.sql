-- Tracked migration input for the restricted hosted campus installation only.
-- Session checks use the authenticated caller and expose only a boolean.
do $preflight$
begin
 if to_regprocedure('unipathway_identity.session_approved()') is null
    or to_regprocedure('public.unipathway_institutional_access()') is not null
 then raise exception 'Reconcile identity function signatures first'; end if;
end $preflight$;
CREATE FUNCTION public.unipathway_institutional_access()
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=''
AS $fn$ SELECT unipathway_identity.session_approved() $fn$;
REVOKE ALL ON FUNCTION public.unipathway_institutional_access() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.unipathway_institutional_access() TO authenticated;
do $verify$
begin
 if has_function_privilege('anon','public.unipathway_institutional_access()','EXECUTE')
 or not has_function_privilege('authenticated','public.unipathway_institutional_access()','EXECUTE')
 or not has_function_privilege('authenticated','unipathway_identity.session_approved()','EXECUTE')
 then raise exception 'Unexpected session check permissions'; end if;
end $verify$;
