-- Only for an unused installation. Submit as a new reviewed forward migration.
-- Do not delete the migration history. Any recorded data requires manual reconciliation.
do $rollback$
begin
 lock table uni_timetable.binding,uni_timetable.draft,uni_timetable.choice,uni_timetable.review in access exclusive mode nowait;
 if exists(select from uni_timetable.binding) or exists(select from uni_timetable.draft)
    or exists(select from uni_timetable.choice) or exists(select from uni_timetable.review) then
   raise exception 'Timetable records exist. Preserve the journal and reconcile manually.';
 end if;
 drop policy uni_managed_creation on public.scheduled_lectures;
 drop policy uni_managed_deletion on public.scheduled_lectures;
 drop policy uni_managed_timetable on public.scheduled_lectures;
 drop function public.uni_timetable_exchange(uuid,uuid,uuid,uuid,uuid,text,jsonb);
 drop function uni_timetable.manual_allowed(uuid);
 drop function uni_timetable.reconcile();
 drop table uni_timetable.review,uni_timetable.choice,uni_timetable.draft;
 drop table uni_timetable.binding;
 drop schema uni_timetable;
end $rollback$;
