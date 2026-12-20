create or replace function public.uni_notebook(p_task uuid,p_action text,p_revision integer default null,p_pages jsonb default null,p_attempt uuid default null,p_help boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); s uuid; c uuid; tutor uuid; m uuid; v public.uni_ink; item jsonb; stroke jsonb; ident uuid;
begin
 if unipathway_identity.session_approved() is not true then
   raise exception 'Approved MFA session required' using errcode='42501';
 end if;
 select p.student_id,x.tenant_id,x.lecturer_id,x.id into s,c,tutor,m
 from public.unipathway_learning_tasks t join public.unipathway_learning_plans p on p.id=t.plan_id
 join public.modules x on x.id=p.module_id where t.id=p_task for update of t;
 if u is null or s is null or c is null or not exists(
 select 1 from public.profiles f join public.user_roles r on r.user_id=f.user_id and r.tenant_id=f.tenant_id
 where f.tenant_id=c and f.user_id=u and ((u=s and r.role='student' and public.can_view_unipathway_module(m))
 or (u<>s and u=tutor and r.role='lecturer' and p_action='snapshot' and public.can_manage_unipathway_module(m))))
 or not exists(select 1 from public.student_enrolments e join public.modules x on x.programme_id=e.programme_id and x.tenant_id=e.tenant_id where x.id=m and e.student_id=s and e.status='active')
 then raise exception 'Notebook access unavailable' using errcode='42501'; end if;
 if p_action='snapshot' then
 return (select jsonb_build_object('revision',a.revision,'pages',a.pages) from public.uni_ink_submissions a
 join public.unipathway_learning_attempts b on b.id=a.attempt and b.task_id=a.task
 where a.attempt=p_attempt and a.task=p_task and a.centre=c and a.learner=s);
 end if;
 select * into v from public.uni_ink where task=p_task and learner=s and centre=c;
 if p_action='read' then return jsonb_build_object('revision',coalesce(v.revision,0),'pages',v.pages);end if;
 if p_revision is distinct from coalesce(v.revision,0) then raise exception 'Revision changed' using errcode='40001';end if;
 if p_action='submit' and v.revision is not null and exists(select 1 from jsonb_array_elements(v.pages) j where length(trim(j->>'text'))>0 or jsonb_array_length(j->'ink')>0) then
 ident:=gen_random_uuid();
 perform public.submit_unipathway_learning_attempt(p_task,ident,'Notebook submission • revision '||v.revision,coalesce(p_help,false));
 insert into public.uni_ink_submissions(attempt,task,learner,centre,revision,pages) values(ident,p_task,s,c,v.revision,v.pages);
 return jsonb_build_object('attempt',ident,'revision',v.revision);
 end if;
 if p_action is distinct from 'save' or p_pages is null or octet_length(p_pages::text)>1500000 or jsonb_typeof(p_pages)<>'array' or jsonb_array_length(p_pages) not between 1 and 20 then raise exception 'Invalid notebook';end if;
 for item in select value from jsonb_array_elements(p_pages) loop
 if not (item ?& array['text','paper','ink']) or jsonb_typeof(item->'text')<>'string' or length(item->>'text')>8000 or coalesce(item->>'paper','') not in ('Plain','Grid','Ruled') or jsonb_typeof(item->'ink')<>'array' or jsonb_array_length(item->'ink')>1500 then raise exception 'Invalid page'; end if;
 for stroke in select value from jsonb_array_elements(item->'ink') loop
 if coalesce(stroke->>'color','') not in ('navy','red','green','highlight','eraser') or jsonb_typeof(stroke->'points') is distinct from 'string' or length(stroke->>'points')>60000 or (stroke->>'points') !~ '^[0-9]{1,3},[0-9]{1,3}( [0-9]{1,3},[0-9]{1,3})*$' then raise exception 'Invalid stroke';end if;
 end loop;end loop;
 insert into public.uni_ink(task,learner,centre,revision,pages) values(p_task,s,c,p_revision+1,p_pages)
 on conflict(task,learner,centre) do update set revision=excluded.revision,pages=excluded.pages,updated_at=now();
 return jsonb_build_object('revision',p_revision+1);
end $$;
create or replace function public.uni_campus(p_action text,p_asset uuid default null,p_student uuid default null,p_loan uuid default null,p_due timestamptz default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); c uuid; dev public.uni_classroom_devices;
begin
 if unipathway_identity.session_approved() is not true then
   raise exception 'Approved MFA session required' using errcode='42501';
 end if;
 select (select distinct f.tenant_id from public.profiles f join public.user_roles r on r.user_id=f.user_id and r.tenant_id=f.tenant_id where f.user_id=u and r.role='centre_director') into c;
 if c is null then raise exception 'Director required' using errcode='42501';end if;
 if p_action='view' then return jsonb_build_object('links',(select coalesce(jsonb_agg(to_jsonb(w)-'centre'),'[]') from public.uni_link_sample w where w.centre=c),
 'devices',(select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'tag',d.asset_tag,'label',d.label,'ready',d.condition='working' and d.lifecycle='active',
 'loan',l.id,'due',l.due_at,'returned',l.returned_at,'borrower',f.full_name) order by d.asset_tag),'[]') from public.uni_classroom_devices d left join public.uni_device_loan l on l.device=d.id and l.centre=c and l.cleared_at is null left join public.profiles f on f.user_id=l.learner and f.tenant_id=c where d.tenant_id=c and (l.id is not null or (d.kind='computer' and d.asset_tag like 'LOAN-%'))));
 end if;
 select * into dev from public.uni_classroom_devices where id=p_asset and tenant_id=c for update;
 if not found then raise exception 'Check device';end if;
 if p_action='issue' and dev.kind='computer' and dev.asset_tag like 'LOAN-%' and dev.condition='working' and dev.lifecycle='active' and p_due>now() and p_due<=now()+interval '24 hours'
 and exists(select 1 from public.profiles f join public.student_enrolments e on e.student_id=f.user_id and e.tenant_id=f.tenant_id join public.user_roles r on r.user_id=f.user_id and r.tenant_id=f.tenant_id where f.user_id=p_student and f.tenant_id=c and e.status='active' and r.role='student') then
 insert into public.uni_device_loan(centre,device,learner,issued_by,due_at) values(c,p_asset,p_student,u,p_due);
 elsif p_action='return' then
 update public.uni_device_loan set returned_at=now(),returned_by=u where id=p_loan and device=p_asset and centre=c and returned_at is null;
 if not found then raise exception 'Check loan';end if;
 elsif p_action='clear' then
 update public.uni_device_loan set cleared_at=now(),cleared_by=u where id=p_loan and device=p_asset and centre=c and returned_at is not null and cleared_at is null;
 if not found then raise exception 'Check return';end if;
 else raise exception 'Check eligibility or due time';end if;
 return jsonb_build_object('ok',true);
end $$;
revoke all on function public.uni_notebook(uuid,text,integer,jsonb,uuid,boolean),public.uni_campus(text,uuid,uuid,uuid,timestamptz) from public,anon,service_role;
grant execute on function public.uni_notebook(uuid,text,integer,jsonb,uuid,boolean),public.uni_campus(text,uuid,uuid,uuid,timestamptz) to authenticated;