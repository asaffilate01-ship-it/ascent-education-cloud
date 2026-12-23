-- School catalogue bridge: inactive directory rows only. No access, activation, fees or LMS changes.
do $$
declare n int;
begin
  select count(*) into n from public.tenants;
  if n <> 2
     or (select count(*) from public.tenants where slug='unipathway' and status='active') <> 1
     or (select count(*) from public.tenants where slug='jhelum' and status='onboarding') <> 1
  then raise exception 'school_catalogue_bridge: tenant precondition failed'; end if;
  if exists(select 1 from public.schools) or exists(select 1 from public.course_catalogue)
  then raise exception 'school_catalogue_bridge: schools or course_catalogue not empty'; end if;
  if (select count(*) from public.programmes p join public.tenants t on t.id=p.tenant_id where t.slug<>'unipathway') <> 0
  then raise exception 'school_catalogue_bridge: unexpected non-central programmes'; end if;
  select count(*) into n from public.programmes;
  if n <> 46 or (select count(distinct course_number) from public.programmes) <> 46
  then raise exception 'school_catalogue_bridge: expected 46 distinct central courses'; end if;
  if (select count(*) from public.programmes where status='active' and awarding_body<>'UNIPATHWAY_DRAFT'
        and course_number in ('UP-L3-ACC','UP-L4-BUS','UP-L5-BUS','UP-L4-COM','UP-L5-COM')) <> 5
  then raise exception 'school_catalogue_bridge: expected five active programmes'; end if;
  if (select count(*) from public.programmes where status='draft' and awarding_body='UNIPATHWAY_DRAFT'
        and course_number ~ '^UP-SCH-(TECHNOLOGY|BUSINESS|FINANCE|HEALTH|TRAVEL|HOSPITALITY|AVIATION|CREATIVE|LANGUAGES|CONSTRUCTION|BEAUTY|TUITION)$') <> 12
     or (select count(*) from public.programmes where status='draft' and awarding_body='UNIPATHWAY_DRAFT'
        and course_number ~ '^UP-SCH-AVIATION-AV-[0-9]{3}$') <> 29
  then raise exception 'school_catalogue_bridge: expected 41 private drafts'; end if;
end $$;

insert into public.schools(tenant_id,name,code,active)
select t.id, v.name, v.code, false
from public.tenants t
cross join (values
  ('finance','School of Accounting & Finance'),
  ('aviation','School of Aviation'),
  ('hospitality','School of Hospitality'),
  ('travel','School of Travel & Tourism'),
  ('beauty','School of Beauty & Wellness'),
  ('health','School of Health & Social Care'),
  ('business','School of Business & Management'),
  ('technology','School of Technology'),
  ('languages','School of Languages'),
  ('tuition','School of STEM & Academic Tuition'),
  ('construction','School of Construction & Quantity Surveying'),
  ('creative','School of Creative Arts')
) v(code,name)
where t.slug in ('unipathway','jhelum');

-- Central: one inactive draft row per course number, linked to the centre's own school.
insert into public.course_catalogue(tenant_id,school_id,title,slug,course_family,awarding_route,external_code,delivery_modes,active,approval_status)
select p.tenant_id, s.id,
  case when p.awarding_body='UNIPATHWAY_DRAFT' then s.name||' · '||p.course_number else p.title end,
  lower(p.course_number),
  case when p.awarding_body<>'UNIPATHWAY_DRAFT' then 'regulated_pathway'
       when s.code='technology' then 'digital'
       when s.code='languages' then 'language'
       when s.code='hospitality' then 'hospitality'
       when s.code='construction' then 'trade'
       else 'vocational' end,
  'non_award', p.course_number, '{}'::text[], false, 'draft'
from public.programmes p
join public.tenants t on t.id=p.tenant_id and t.slug='unipathway'
join public.schools s on s.tenant_id=p.tenant_id and s.code=
  case when p.awarding_body='UNIPATHWAY_DRAFT' then lower(split_part(p.course_number,'-',3))
       else case split_part(p.course_number,'-',3) when 'ACC' then 'finance' when 'BUS' then 'business' when 'COM' then 'technology' end end;

-- Jhelum: only the 12 base school outlines, linked to Jhelum's own schools. Course codes only; no private titles, content or ids.
insert into public.course_catalogue(tenant_id,school_id,title,slug,course_family,awarding_route,external_code,delivery_modes,active,approval_status)
select s.tenant_id, s.id, s.name||' · '||p.course_number, lower(p.course_number),
  case s.code when 'technology' then 'digital' when 'languages' then 'language'
       when 'hospitality' then 'hospitality' when 'construction' then 'trade' else 'vocational' end,
  'non_award', p.course_number, '{}'::text[], false, 'draft'
from public.programmes p
join public.tenants c on c.id=p.tenant_id and c.slug='unipathway'
join public.tenants j on j.slug='jhelum'
join public.schools s on s.tenant_id=j.id and s.code=lower(split_part(p.course_number,'-',3))
where p.awarding_body='UNIPATHWAY_DRAFT' and p.course_number ~ '^UP-SCH-[A-Z]+$';

do $$
declare central uuid; local uuid;
begin
  select id into central from public.tenants where slug='unipathway';
  select id into local from public.tenants where slug='jhelum';
  if (select count(*) from public.schools) <> 24
     or (select count(*) from public.schools where tenant_id=central) <> 12
     or (select count(*) from public.schools where tenant_id=local) <> 12
     or exists(select 1 from public.schools where active or head_user_id is not null)
  then raise exception 'school_catalogue_bridge: school assertion failed'; end if;
  if (select count(*) from public.course_catalogue) <> 58
     or (select count(*) from public.course_catalogue where tenant_id=central) <> 46
     or (select count(distinct external_code) from public.course_catalogue where tenant_id=central) <> 46
     or (select count(*) from public.course_catalogue where tenant_id=local) <> 12
  then raise exception 'school_catalogue_bridge: catalogue count assertion failed'; end if;
  if exists(select 1 from public.course_catalogue c where c.active or c.approval_status<>'draft'
       or c.awarding_route<>'non_award' or c.delivery_modes<>'{}'::text[] or c.price_pkr is not null
       or c.corporate_price_pkr is not null or c.school_id is null or c.department_id is not null
       or c.slug<>lower(c.external_code))
  then raise exception 'school_catalogue_bridge: catalogue state assertion failed'; end if;
  if exists(select 1 from public.course_catalogue c join public.schools s on s.id=c.school_id where s.tenant_id<>c.tenant_id)
  then raise exception 'school_catalogue_bridge: cross-tenant link found'; end if;
  if (select count(*) from public.course_catalogue c join public.programmes p
        on p.tenant_id=c.tenant_id and p.course_number=c.external_code where c.tenant_id=central) <> 46
  then raise exception 'school_catalogue_bridge: central links assertion failed'; end if;
  if (select count(*) from public.course_catalogue c join public.schools s on s.id=c.school_id and s.tenant_id=c.tenant_id
        where c.tenant_id=local and c.external_code='UP-SCH-'||upper(s.code)) <> 12
     or (select count(distinct school_id) from public.course_catalogue where tenant_id=local) <> 12
  then raise exception 'school_catalogue_bridge: Jhelum match assertion failed'; end if;
  if (select count(*) from public.course_catalogue where course_family='regulated_pathway') <> 5
     or exists(select 1 from public.course_catalogue c join public.programmes p on p.title=c.title
               where p.awarding_body='UNIPATHWAY_DRAFT')
  then raise exception 'school_catalogue_bridge: title or family assertion failed'; end if;
  if (select count(*) from public.programmes) <> 46
     or (select count(*) from public.programmes where status='active') <> 5
     or (select count(*) from public.programmes where awarding_body='UNIPATHWAY_DRAFT' and status='draft') <> 41
  then raise exception 'school_catalogue_bridge: LMS programmes changed'; end if;
end $$;