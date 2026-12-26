-- Read-only operational review for an authorised database owner.
-- Counts are centre-scoped. No draft content, account details or evidence references are returned.
with queue as (
 select q.tenant_id,q.module_id,m.lecturer_id,
   (p.status::text='active' and m.status::text='active' and p.awarding_body::text<>'UNIPATHWAY_DRAFT') as active,
   (extract(isodow from q.proposed_on) between 1 and 5 and q.end_time-q.start_time=interval '90 minutes'
    and ((q.start_time>='09:00' and q.end_time<='12:00') or (q.start_time>='14:00' and q.end_time<='17:00')
      or (q.start_time>='18:00' and q.end_time<='21:00'))) as fits,
   exists(select from public.module_staff_eligibility e where e.tenant_id=q.tenant_id and e.module_id=q.module_id
     and e.user_id=m.lecturer_id and e.active and e.approved_by<>e.user_id and e.approved_at<=now()) as eligible,
   exists(select from public.education_staff_credentials c where c.tenant_id=q.tenant_id and c.staff_id=m.lecturer_id
     and c.status='reviewed' and c.verified_by<>c.staff_id and c.verified_at<=now() and nullif(btrim(c.evidence_reference),'') is not null
     and (c.issued_on is null or c.issued_on<=(now() at time zone 'Asia/Karachi')::date)
     and (c.expires_on is null or c.expires_on>=q.proposed_on)) as credential_on_first_day,
   exists(select from public.unipathway_lessons l where l.tenant_id=q.tenant_id and l.module_id=q.module_id and l.status='published') as published
 from public.uni_teaching_review_queue q
 left join public.modules m on m.id=q.module_id and m.tenant_id=q.tenant_id and m.programme_id=q.programme_id
 left join public.programmes p on p.id=m.programme_id and p.tenant_id=q.tenant_id
 where q.batch='jan-2027-v1'
)
select t.slug, count(q.module_id) proposed,
 count(q.module_id) filter(where q.active is not true) inactive_or_missing,
 count(q.module_id) filter(where q.fits is not true) outside_weekly_limits,
 count(q.module_id) filter(where q.lecturer_id is null) missing_tutor,
 count(q.module_id) filter(where q.eligible and q.credential_on_first_day) first_day_evidence,
 count(q.module_id) filter(where q.published) published,
 (select count(*) from public.user_roles r where r.tenant_id=t.id and r.role::text='centre_director') director_roles,
 (select count(*) from public.production_readiness_checks r where r.tenant_id=t.id and r.status='pending') pending_checks,
 (select count(*) from public.production_integrations i where i.tenant_id=t.id and i.required_for_launch and i.status='not_configured') unconfigured,
 to_regprocedure('public.uni_timetable_exchange(uuid,uuid,uuid,uuid,uuid,text,jsonb)') is not null exchange_installed
from public.tenants t left join queue q on q.tenant_id=t.id where t.slug in ('unipathway','jhelum')
group by t.id,t.slug order by t.slug;
