-- Owner-only inventory. A clean installation is not permission to schedule.
with state as (
 select to_regprocedure('public.uni_timetable_exchange(uuid,uuid,uuid,uuid,uuid,text,jsonb)') as rpc,
   to_regnamespace('uni_timetable') as ns,
   exists(select from drizzle.__drizzle_migrations
     where created_at=1798292624695 and hash='e8f30c90d658bee3bd8659a5bd05d4a3a446f631410f97233311fe7888dc4412') tracked,
   (select count(*) from pg_policy where polrelid='public.scheduled_lectures'::regclass and not polpermissive
     and polname in ('uni_managed_timetable','uni_managed_creation','uni_managed_deletion')) guards
)
select case
 when ns is null and rpc is null and guards=0 and not tracked and
  (select max(created_at) from drizzle.__drizzle_migrations)=1798234174931
  and (select count(*) from drizzle.__drizzle_migrations)=98 then 'awaiting_0098'
 when tracked and ns is not null and rpc is not null and guards=3 and
  (select count(*) from pg_class where relnamespace=ns and relname in ('binding','draft','choice','review') and relrowsecurity)=4
  and has_function_privilege('authenticated',rpc,'execute') and not has_function_privilege('anon',rpc,'execute')
  and to_regprocedure('uni_timetable.reconcile()') is not null then 'installed_check_bindings'
 else 'investigate' end as installation
from state;
