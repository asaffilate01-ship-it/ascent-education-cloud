-- Private Jhelum planning outlines: 12 draft programmes and 41 draft modules copied from the
-- 12 base central outlines (neutral titles, codes and module numbers only). No AV outlines,
-- no people, enrolment, teaching, fee, offer, catalogue or access changes.
do $$
declare
 c uuid; j uuid; n integer; hit boolean; probe text;
 trg_before text; trg_after text; rls_before text; rls_after text; central_before text; central_after text;
 orig_role text; orig_claims text;
begin
 perform set_config('lock_timeout','3s',true);
 lock table public.programmes, public.modules in access exclusive mode;
 lock table public.tenants, public.schools, public.course_catalogue in share mode;

 -- Preconditions
 if (select count(*) from public.tenants where slug='unipathway' and status::text='active')<>1
  or (select count(*) from public.tenants where slug='jhelum' and status::text='onboarding')<>1
  or (select count(*) from public.tenants)<>2 then raise exception 'Jhelum drafts: centres differ from the expected state'; end if;
 select id into c from public.tenants where slug='unipathway';
 select id into j from public.tenants where slug='jhelum';

 if exists(select 1 from public.programmes where tenant_id=j) or exists(select 1 from public.modules where tenant_id=j)
  or exists(select 1 from public.student_enrolments where tenant_id=j) or exists(select 1 from public.user_roles where tenant_id=j)
  or exists(select 1 from public.applications where tenant_id=j)
 then raise exception 'Jhelum drafts: Jhelum already holds programmes, modules, enrolments, applications or roles'; end if;

 if (select count(*) from public.course_catalogue where tenant_id=j)<>12
  or (select count(*) from public.course_catalogue cc join public.schools s on s.tenant_id=cc.tenant_id and s.id=cc.school_id
       where cc.tenant_id=j and not cc.active and cc.approval_status='draft' and not s.active
        and cc.external_code='UP-SCH-'||upper(s.code) and cc.external_code ~ '^UP-SCH-[A-Z]+$')<>12
 then raise exception 'Jhelum drafts: Jhelum catalogue is not 12 inactive draft school records'; end if;

 if (select count(*) from public.programmes)<>46 or (select count(*) from public.programmes where tenant_id=c)<>46
  or (select count(*) from public.modules)<>250 or (select count(*) from public.modules where tenant_id=c)<>250
  or (select count(*) from public.programmes where tenant_id=c and awarding_body::text='UNIPATHWAY_DRAFT' and status::text='draft' and course_number ~ '^UP-SCH-[A-Z]+$')<>12
  or (select count(*) from public.modules m join public.programmes p on p.id=m.programme_id
       where p.tenant_id=c and m.tenant_id=c and p.awarding_body::text='UNIPATHWAY_DRAFT' and p.course_number ~ '^UP-SCH-[A-Z]+$'
        and m.status::text='draft' and m.lecturer_id is null)<>41
  or (select count(*) from public.programmes p join public.course_catalogue cc on cc.tenant_id=j and cc.external_code=p.course_number
       where p.tenant_id=c and p.awarding_body::text='UNIPATHWAY_DRAFT' and p.course_number ~ '^UP-SCH-[A-Z]+$')<>12
 then raise exception 'Jhelum drafts: central outlines differ from the expected 46 programmes, 250 modules and 12 base outlines'; end if;

 -- Guards and access rules must be fully enabled before starting
 if (select count(*) from pg_trigger where tgname='aa_school_draft_guard' and not tgisinternal and tgenabled='O')<>17
  or (select count(*) from pg_trigger where tgname='aa_school_draft_guard' and not tgisinternal)<>17
  or not exists(select 1 from pg_trigger where tgname='aa_school_draft_guard' and tgrelid='public.programmes'::regclass and tgenabled='O'
       and tgfoid='unipathway_school_drafts.guard_programme()'::regprocedure)
  or not exists(select 1 from pg_trigger where tgname='aa_school_draft_guard' and tgrelid='public.modules'::regclass and tgenabled='O'
       and tgfoid='unipathway_school_drafts.guard_module()'::regprocedure)
 then raise exception 'Jhelum drafts: draft guards are not all enabled'; end if;

 select md5(string_agg(t.tgrelid::regclass::text||'|'||t.tgname||'|'||t.tgfoid::regprocedure::text||'|'||t.tgenabled::text||'|'||t.tgtype::text,','
        order by t.tgrelid::regclass::text,t.tgname)) into trg_before
  from pg_trigger t where not t.tgisinternal and t.tgrelid in ('public.programmes'::regclass,'public.modules'::regclass);
 select md5((select string_agg(k.relname||k.relrowsecurity::text||k.relforcerowsecurity::text,',' order by k.relname) from pg_class k
        where k.oid in ('public.programmes'::regclass,'public.modules'::regclass))
       ||(select string_agg(p.tablename||'|'||p.policyname||'|'||p.permissive||'|'||p.cmd||'|'||p.roles::text||'|'||coalesce(p.qual,'')||'|'||coalesce(p.with_check,''),','
        order by p.tablename,p.policyname) from pg_policies p where p.schemaname='public' and p.tablename in ('programmes','modules'))) into rls_before;
 if (select count(*) from pg_class k where k.oid in ('public.programmes'::regclass,'public.modules'::regclass) and k.relrowsecurity)<>2
 then raise exception 'Jhelum drafts: row level security is not enabled'; end if;
 select md5((select string_agg(to_jsonb(p)::text,',' order by p.id) from public.programmes p where p.tenant_id=c)
       ||(select string_agg(to_jsonb(m)::text,',' order by m.id) from public.modules m where m.tenant_id=c)) into central_before;

 -- Suspend only the two insert guards, inside this locked transaction
 alter table public.programmes disable trigger aa_school_draft_guard;
 alter table public.modules disable trigger aa_school_draft_guard;

 insert into public.programmes(tenant_id,title,level,awarding_body,credits,duration,modules_count,status,enrolled,course_number,launch_phase)
 select j,p.title,'Planning','UNIPATHWAY_DRAFT',0,null,p.modules_count,'draft',0,p.course_number,null
 from public.programmes p
 join public.course_catalogue cc on cc.tenant_id=j and cc.external_code=p.course_number
 join public.schools s on s.tenant_id=cc.tenant_id and s.id=cc.school_id and cc.external_code='UP-SCH-'||upper(s.code)
 where p.tenant_id=c and p.awarding_body::text='UNIPATHWAY_DRAFT' and p.course_number ~ '^UP-SCH-[A-Z]+$'
 order by p.course_number;
 get diagnostics n=row_count;
 if n<>12 then raise exception 'Jhelum drafts: expected 12 programmes, prepared %',n; end if;

 insert into public.modules(programme_id,tenant_id,title,code,module_number,credits,lecturer_id,status)
 select jp.id,j,m.title,m.code,m.module_number,0,null,'draft'
 from public.programmes jp
 join public.programmes cp on cp.tenant_id=c and cp.course_number=jp.course_number and cp.awarding_body::text='UNIPATHWAY_DRAFT'
 join public.modules m on m.programme_id=cp.id and m.tenant_id=c
 where jp.tenant_id=j
 order by m.code;
 get diagnostics n=row_count;
 if n<>41 then raise exception 'Jhelum drafts: expected 41 modules, prepared %',n; end if;

 alter table public.programmes enable trigger aa_school_draft_guard;
 alter table public.modules enable trigger aa_school_draft_guard;

 -- Exact restoration of guards and access rules
 select md5(string_agg(t.tgrelid::regclass::text||'|'||t.tgname||'|'||t.tgfoid::regprocedure::text||'|'||t.tgenabled::text||'|'||t.tgtype::text,','
        order by t.tgrelid::regclass::text,t.tgname)) into trg_after
  from pg_trigger t where not t.tgisinternal and t.tgrelid in ('public.programmes'::regclass,'public.modules'::regclass);
 select md5((select string_agg(k.relname||k.relrowsecurity::text||k.relforcerowsecurity::text,',' order by k.relname) from pg_class k
        where k.oid in ('public.programmes'::regclass,'public.modules'::regclass))
       ||(select string_agg(p.tablename||'|'||p.policyname||'|'||p.permissive||'|'||p.cmd||'|'||p.roles::text||'|'||coalesce(p.qual,'')||'|'||coalesce(p.with_check,''),','
        order by p.tablename,p.policyname) from pg_policies p where p.schemaname='public' and p.tablename in ('programmes','modules'))) into rls_after;
 if trg_after is distinct from trg_before or rls_after is distinct from rls_before
  or (select count(*) from pg_trigger where tgname='aa_school_draft_guard' and not tgisinternal and tgenabled='O')<>17
  or exists(select 1 from pg_trigger t where not t.tgisinternal and t.tgenabled<>'O' and t.tgrelid in ('public.programmes'::regclass,'public.modules'::regclass))
 then raise exception 'Jhelum drafts: guards or access rules were not restored exactly'; end if;

 -- Scope and counts
 select md5((select string_agg(to_jsonb(p)::text,',' order by p.id) from public.programmes p where p.tenant_id=c)
       ||(select string_agg(to_jsonb(m)::text,',' order by m.id) from public.modules m where m.tenant_id=c)) into central_after;
 if central_after is distinct from central_before then raise exception 'Jhelum drafts: central records changed'; end if;

 if (select count(*) from public.programmes)<>58 or (select count(*) from public.programmes where tenant_id=c)<>46
  or (select count(*) from public.modules)<>291 or (select count(*) from public.modules where tenant_id=c)<>250
  or (select count(*) from public.programmes p where p.tenant_id=j and p.awarding_body::text='UNIPATHWAY_DRAFT' and p.status::text='draft'
       and p.level='Planning' and p.credits=0 and p.enrolled=0 and p.duration is null and p.launch_phase is null
       and p.course_number ~ '^UP-SCH-[A-Z]+$'
       and p.modules_count=(select count(*) from public.modules m where m.programme_id=p.id)
       and exists(select 1 from public.course_catalogue cc where cc.tenant_id=j and cc.external_code=p.course_number))<>12
  or (select count(distinct course_number) from public.programmes where tenant_id=j)<>12
  or (select count(*) from public.programmes where tenant_id=j)<>12
  or (select count(*) from public.modules m join public.programmes p on p.id=m.programme_id and p.tenant_id=j
       where m.tenant_id=j and m.status::text='draft' and m.credits=0 and m.lecturer_id is null)<>41
  or (select count(*) from public.modules where tenant_id=j)<>41
  or exists(select 1 from public.programmes where tenant_id=j and course_number like '%-AV-%')
  or exists(select 1 from public.modules where tenant_id=j and code like '%-AV-%')
  or exists(select 1 from public.modules m join public.programmes p on p.id=m.programme_id where m.tenant_id is distinct from p.tenant_id)
  or exists((select p.course_number,p.title,m.code,m.title,m.module_number from public.modules m join public.programmes p on p.id=m.programme_id where p.tenant_id=j
             except select p.course_number,p.title,m.code,m.title,m.module_number from public.modules m join public.programmes p on p.id=m.programme_id
              where p.tenant_id=c and p.awarding_body::text='UNIPATHWAY_DRAFT' and p.course_number ~ '^UP-SCH-[A-Z]+$'))
  or exists(select 1 from public.student_enrolments where tenant_id=j) or exists(select 1 from public.user_roles where tenant_id=j)
  or (select count(*) from public.course_catalogue where tenant_id=j)<>12
 then raise exception 'Jhelum drafts: postcondition counts or scope differ'; end if;

 -- Restored guards must refuse ordinary changes to the new outlines (each refusal is undone)
 foreach probe in array array[
  format('update public.programmes set status=''active'' where tenant_id=%L',j),
  format('update public.programmes set awarding_body=''OTHM'' where tenant_id=%L',j),
  format('update public.programmes set launch_phase=1 where tenant_id=%L',j),
  format('delete from public.programmes where tenant_id=%L',j),
  format('insert into public.programmes(tenant_id,title,level,awarding_body,status) values(%L,''Probe'',''Planning'',''UNIPATHWAY_DRAFT'',''draft'')',j),
  format('update public.modules set status=''active'' where tenant_id=%L',j),
  format('update public.modules set title=title||'' x'' where tenant_id=%L',j),
  format('delete from public.modules where tenant_id=%L',j),
  format('insert into public.modules(programme_id,tenant_id,title,status) select id,tenant_id,''Probe'',''draft'' from public.programmes where tenant_id=%L limit 1',j)
 ] loop
  hit:=false;
  begin execute probe;
  exception when others then hit:=sqlerrm like 'Private school draft:%';
   if not hit then raise exception 'Jhelum drafts: unexpected refusal for % (%)',probe,sqlerrm; end if;
  end;
  if not hit then raise exception 'Jhelum drafts: not refused: %',probe; end if;
 end loop;

 -- Negative access checks: visitors and signed-in users without the centre manager role see no drafts
 orig_role:=current_setting('role');
 orig_claims:=coalesce(current_setting('request.jwt.claims',true),'');
 perform set_config('role','anon',true);
 select count(*) into n from public.programmes where awarding_body::text='UNIPATHWAY_DRAFT' or tenant_id=j;
 perform set_config('role',orig_role,true);
 if n<>0 then raise exception 'Jhelum drafts: anonymous visitors can see % draft outlines',n; end if;

 perform set_config('request.jwt.claims',json_build_object('sub',gen_random_uuid(),'role','authenticated')::text,true);
 perform set_config('role','authenticated',true);
 select (select count(*) from public.programmes where awarding_body::text='UNIPATHWAY_DRAFT' or tenant_id=j)
       +(select count(*) from public.modules where tenant_id=j) into n;
 perform set_config('role',orig_role,true);
 perform set_config('request.jwt.claims',orig_claims,true);
 if n<>0 then raise exception 'Jhelum drafts: a signed-in non-manager can see % draft records',n; end if;
 if current_setting('role') is distinct from orig_role then raise exception 'Jhelum drafts: session role was not restored'; end if;
end $$;