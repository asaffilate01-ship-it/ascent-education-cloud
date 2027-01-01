-- One-time operator action after approval of the public timetable.
-- Refuse ambiguous ownership, existing sessions on first activation or tenant replacement.
do $$
declare target uuid; existing uuid;
begin
 lock table school_trials.site,school_trials.sessions in share row exclusive mode;
 select t.id into strict target from public.tenants t
 where t.slug='unipathway' and t.status='active'
 and exists(select 1 from public.school_tuition_tracks tr where tr.tenant_id=t.id and tr.active and tr.launch_phase=1)
 and not exists(select 1 from public.school_tuition_tracks tr where tr.tenant_id<>t.id and tr.active);
 select tenant into existing from school_trials.site where singleton;
 if existing=target then return; end if;
 if existing is not null or exists(select 1 from school_trials.sessions)
 or exists(select 1 from school_trials.highlights) then
  raise exception 'Review existing trial site, sessions and highlights before registration';
 end if;
 insert into school_trials.site(tenant) values(target);
end $$;
