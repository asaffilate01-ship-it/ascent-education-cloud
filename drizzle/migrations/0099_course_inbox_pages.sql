-- Keep the installed institution, author and receipt guards in place.
-- Only the lesson size check and deterministic page boundary change.
DO $migration$
DECLARE
  def text := pg_catalog.pg_get_functiondef('public.oq_review_course(jsonb)'::regprocedure);
  old_size text := $q$jsonb_array_length(lesson->'slides')<>6$q$;
  old_page text := 'order by a.received_at desc limit 100';
  old_sort text := 'order by d.received_at desc)';
BEGIN
  IF position(old_size in def)=0 OR position(old_page in def)=0 OR position(old_sort in def)=0
     OR position('pending_local_review' in def)=0 OR position('oq_inbox.copies' in def)=0 THEN
    RAISE EXCEPTION 'Review installed course intake before applying this migration';
  END IF;
  def:=replace(def,old_size,$q$jsonb_array_length(lesson->'slides') not between 3 and 30$q$);
  def:=replace(def,old_sort,'order by d.received_at desc,d.event_id desc)');
  def:=replace(def,old_page,$page$
    and (p->>'before' is null or (a.received_at,a.event_id) < (
      select prev.received_at,prev.event_id from oq_inbox.drafts prev
      where prev.event_id=(p->>'before')::uuid and prev.institution=a.institution
        and prev.state='pending_local_review'
    ))
    order by a.received_at desc,a.event_id desc limit 100$page$);
  EXECUTE def;
END
$migration$;
