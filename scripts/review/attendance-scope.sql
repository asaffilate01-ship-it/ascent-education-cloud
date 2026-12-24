-- Narrow existing permissive SELECT policies only. No new grants or writes.
create policy "Limit attendance reads to learner, assigned lecturer or centre oversight"
on public.attendance_records as restrictive for select to authenticated
using (
  tenant_id = public.get_user_tenant_id(auth.uid())
  and (
    student_id = auth.uid()
    or public.has_role(auth.uid(),'centre_director'::public.app_role)
    or public.has_role(auth.uid(),'programme_leader'::public.app_role)
    or public.has_role(auth.uid(),'superadmin'::public.app_role)
    or (
      public.has_role(auth.uid(),'lecturer'::public.app_role)
      and exists (
        select 1 from public.modules m
        where m.id = attendance_records.module_id
          and m.tenant_id = attendance_records.tenant_id
          and m.lecturer_id = auth.uid()
      )
    )
  )
);
