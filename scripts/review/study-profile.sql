create function public.read_study_profile(p_application uuid, p_role text)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('application_id',i.application_id,'tenant_id',i.tenant_id,
   'request_id',i.request_id,'profile',i.payload->'study_profile')
 from unipathway_messages.intake i
 join public.applications a on a.id=i.application_id and a.tenant_id=i.tenant_id
 join public.tenants t on t.id=i.tenant_id
 where i.application_id=p_application and i.channel='admissions' and a.source='contact_form'
 and jsonb_typeof(i.payload->'study_profile')='object'
 and t.slug='unipathway' and t.status::text='active'
 and auth.uid() is not null and i.tenant_id=public.get_user_tenant_id(auth.uid())
 and unipathway_identity.session_approved() is true
 and unipathway_identity.admissions_session_allowed() is true
 and p_role in ('admissions_admin','centre_director')
 and exists(select from public.user_roles r where r.tenant_id=i.tenant_id
   and r.user_id=auth.uid() and r.role::text=p_role)
$$;
revoke all on function public.read_study_profile(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.read_study_profile(uuid,text) to authenticated;
