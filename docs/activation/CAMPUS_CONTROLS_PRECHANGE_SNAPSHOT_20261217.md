# Campus controls install — pre-change schema snapshot (17 Dec 2026)

Scope-limited schema metadata snapshot for the objects touched by
`scripts/activation/hosted-install.sql` (main `8ff68c5baaa65a825a18d427a83a65863d86b3a1`,
sha256 `a5e24cced6d88fbe676e5be975d9b5d750806759d5f680cf1317b0b730d4d2a1`, 474 lines, 35,118 bytes).

This is a metadata snapshot plus reversal statements, not a database backup. The daily
backup list (More → Database → Manage → Backups) was not visible to the agent and is unverified.

## Project
- UniPathway, Lovable Cloud ref `sthrhcmjypwuorlbscfw`, PostgreSQL 17.6, not paused.
- Migration history before: 32 applied entries, no findings, newest checkpoint `1796568781184`.

## Independently verified state before the change (read-only catalog queries, 14:13–14:20 UTC)
- `public.unipathway_cctv_cameras`: RLS enabled, not forced; 0 rows, 0 enabled.
- Table ACL: `{postgres=arwdDxtm/postgres,anon=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres,sandbox_exec=ar/postgres}`
- Column ACLs: all NULL (id, tenant_id, name, location, provider_camera_id, enabled, security_live, security_playback, created_at).
- Policies (both permissive): `cctv authorised inventory` (SELECT) and `cctv centre managers` (ALL), each
  `same_tenant(tenant_id) AND (has_role(auth.uid(),'superadmin') OR has_role(auth.uid(),'centre_director'))`.
- Unique constraint `(tenant_id, provider_camera_id)` present.
- No user triggers on the camera table or anywhere in schema `auth`.
- `auth.users`: id, email, email_confirmed_at, banned_until, deleted_at, is_anonymous present.
  `auth.sessions`: id, user_id, aal, not_after present. `auth.uid()`, `auth.jwt()` present.
- Referenced columns present on `tenants`, `profiles`, `user_roles`, `student_enrolments`, `cctv_access_events`.
- No collisions: schemas `unipathway_identity`, `unipathway_site_ops`, `campus_access` absent; no
  `public.campus_*` functions; no `campus_camera_scope` policy; no `campus_lease_lookup` index.

The owner's supplied snapshot (table ACL, NULL column ACLs, two policies, checkpoint `1796568781184`) matches exactly.

## Existing data
No existing row is modified. The only row written is the single default row in the new
`unipathway_site_ops.gate` table (writes off, owner reads off).

## Reversal statements (not run; for an authorised operator through a tracked migration)
```sql
drop policy campus_camera_scope on public.unipathway_cctv_cameras;
grant insert, update, delete on public.unipathway_cctv_cameras to authenticated;
drop function public.campus_floor(uuid,text,text,uuid,text), public.campus_screen(uuid,text),
  public.campus_manage(uuid,text,text,text), public.campus_overview(uuid), public.campus_guest(uuid),
  public.campus_camera(uuid,uuid,boolean,boolean,text,text,text),
  public.campus_control(uuid,text,text,text,uuid,integer,uuid),
  public.campus_view_allowed(uuid,uuid,text,text);
drop schema campus_access cascade;
drop schema unipathway_site_ops cascade;
drop schema unipathway_identity cascade;
```

## Applied
Tracked migration `drizzle/migrations/0032_campus_controls_hosted_install.sql`, byte-identical to the
reviewed file (same sha256). History after: 33 entries, newest checkpoint `1797516891516`.
