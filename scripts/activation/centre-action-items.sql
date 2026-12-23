-- Restores public.action_items from 20260928190000 (action centre) with the live access model:
-- own rows in the member's own centre, approved institutional session, read plus "mark done" only.
DO $pre$
BEGIN
 IF to_regclass('public.action_items') IS NOT NULL THEN RAISE EXCEPTION 'action_items already exists and requires reconciliation'; END IF;
 IF to_regprocedure('public.unipathway_institutional_access()') IS NULL OR to_regprocedure('public.get_user_tenant_id(uuid)') IS NULL
 THEN RAISE EXCEPTION 'Institutional access prerequisites are missing'; END IF;
END $pre$;

CREATE TABLE public.action_items (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, user_id uuid not null, action_type text not null,
 title text not null, description text, source_type text, source_id uuid, priority text not null default 'normal' check(priority in ('low','normal','high','critical')),
 due_at timestamptz, status text not null default 'open' check(status in ('open','in_progress','done','dismissed')),
 action_url text, created_at timestamptz not null default now(), completed_at timestamptz
);
CREATE INDEX action_items_owner_open_idx ON public.action_items(user_id,status,due_at);
CREATE INDEX action_items_tenant_idx ON public.action_items(tenant_id);
REVOKE ALL ON public.action_items FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.action_items TO authenticated;
GRANT UPDATE(status,completed_at) ON public.action_items TO authenticated;
ALTER TABLE public.action_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "actions own read" ON public.action_items FOR SELECT TO authenticated
 USING(user_id=(select auth.uid()) AND tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  AND (select public.unipathway_institutional_access()) IS TRUE);
CREATE POLICY "actions own complete" ON public.action_items FOR UPDATE TO authenticated
 USING(user_id=(select auth.uid()) AND tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  AND (select public.unipathway_institutional_access()) IS TRUE AND status IN ('open','in_progress'))
 WITH CHECK(user_id=(select auth.uid()) AND tenant_id=(select public.get_user_tenant_id((select auth.uid())))
  AND (select public.unipathway_institutional_access()) IS TRUE AND status='done' AND completed_at IS NOT NULL);

DO $post$
BEGIN
 IF has_table_privilege('anon','public.action_items','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
 OR has_any_column_privilege('anon','public.action_items','SELECT,INSERT,UPDATE')
 OR has_table_privilege('authenticated','public.action_items','INSERT,UPDATE,DELETE,TRUNCATE')
 OR NOT has_table_privilege('authenticated','public.action_items','SELECT')
 OR NOT has_column_privilege('authenticated','public.action_items','status','UPDATE')
 OR NOT has_column_privilege('authenticated','public.action_items','completed_at','UPDATE')
 OR has_column_privilege('authenticated','public.action_items','title','UPDATE')
 OR has_column_privilege('authenticated','public.action_items','user_id','UPDATE')
 OR has_column_privilege('authenticated','public.action_items','tenant_id','UPDATE')
 OR has_any_column_privilege('authenticated','public.action_items','INSERT')
 OR (SELECT count(*) FROM pg_policies WHERE schemaname='public' AND tablename='action_items')<>2
 OR (SELECT count(*) FROM public.action_items)<>0
 THEN RAISE EXCEPTION 'Action item permissions are not as intended'; END IF;
END $post$;
