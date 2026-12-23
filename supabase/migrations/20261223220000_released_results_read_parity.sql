-- Fresh installs create assessment tables before the conditional activation script,
-- so its SELECT grant is skipped. The managed deployment already has this grant.
-- Keep the existing learner and reviewer policies. No new write or anonymous grants.
do $$
begin
 if not exists (
   select 1 from pg_class c join pg_policy p on p.polrelid=c.oid
   where c.oid='public.unipathway_assessment_released_results'::regclass
     and c.relrowsecurity and p.polcmd='r'
     and p.polname='only released results visible to own student and reviewers'
 ) then raise exception 'Verify released result policies before enabling reads'; end if;
 if not has_table_privilege('authenticated','public.unipathway_assessment_released_results','SELECT') then
   grant select on public.unipathway_assessment_released_results to authenticated;
 end if;
end $$;
