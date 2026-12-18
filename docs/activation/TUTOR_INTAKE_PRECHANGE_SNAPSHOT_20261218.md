# Tutor intake install — pre-change record (18 Dec 2026)

Record for `scripts/activation/tutor-intake.sql` (implementation `42824e06`, sha256
`929b2aab4a96cabd4a087ec89823a0453cde21e4403110d5ff893a7fb18a6b16`), applied byte for byte as
tracked migration `drizzle/migrations/0034_tutor_intake.sql`.

This is a schema record plus reversal statements, not a database backup. The daily backup list
(More → Database → Manage → Backups) was not visible to the agent and is unverified.

## Before (read-only catalog checks)
- UniPathway, Lovable Cloud ref `sthrhcmjypwuorlbscfw`. History: 34 applied entries, no findings, checkpoint `1797533655671`.
- Schema `tutor_intake` absent; no `public.save_tutor_intake`, `review_tutor_intake` or `tutor_mail_attempt`.
- One active `unipathway` tenant. `unipathway_identity.session_approved()` present (authenticated execute only).
- `app_role` has no `hr_officer` value; one `centre_director` account qualifies by role. Approved staff accounts: 0.

## After
- History: 35 entries, checkpoint `1797584682685`. Both tables: RLS on, no policies, owner-only ACL, 0 rows.
- Schema usage: none for anon, authenticated or service_role.
- `save_tutor_intake`, `tutor_mail_attempt`: execute for service_role only. `review_tutor_intake`: execute for authenticated only.
- `unipathway-tutor-apply` deployed; server switch `UNIPATHWAY_TUTOR_INTAKE_ENABLED` not set, so it answers 503 "Registration closed".

## Reversal (only while both tables are empty; needs owner approval)
```sql
drop function public.tutor_mail_attempt(uuid,uuid,boolean);
drop function public.review_tutor_intake(uuid,integer,text,integer,text,jsonb);
drop function public.save_tutor_intake(uuid,text,jsonb);
drop schema tutor_intake cascade;
```

## Open before intake can be switched on
- `TURNSTILE_SECRET_KEY` (server) and `VITE_TURNSTILE_SITE_KEY` (public build) are not configured.
- Resend key is send-only, so the `notifications@unipathway.pk` sender status could not be read; it is proven only by the first real send.
- No approved staff account and no `hr_officer` role, so nobody can yet open the review register.
- No synthetic submission or email was sent.
