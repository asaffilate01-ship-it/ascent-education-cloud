-- READ ONLY: privileged routine review inventory. No bodies or data returned.
-- A text marker, fixed search_path or grant is not proof of authorisation.
-- Classify intentionally public endpoints and inspect each routine/callee before activation.
SELECT p.oid::regprocedure::text AS routine,
 has_function_privilege('anon',p.oid,'EXECUTE') AS anon_execute,
 has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated_execute,
 coalesce((SELECT regexp_replace(v,'^search_path=','') FROM unnest(coalesce(p.proconfig,ARRAY[]::text[])) v WHERE v LIKE 'search_path=%' LIMIT 1),'not explicitly set') AS configured_search_path,
 CASE WHEN position('unipathway_identity.session_approved' IN p.prosrc)>0 OR position('unipathway_institutional_access' IN p.prosrc)>0 THEN 'direct institutional marker; review'
 WHEN position('auth.uid' IN p.prosrc)>0 THEN 'identity marker; review role/centre/current-session checks'
 ELSE 'no direct marker; inspect callees or intentional public contract' END AS review_hint
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND p.prosecdef AND p.prokind='f'
 AND (has_function_privilege('anon',p.oid,'EXECUTE') OR has_function_privilege('authenticated',p.oid,'EXECUTE'))
ORDER BY routine;
