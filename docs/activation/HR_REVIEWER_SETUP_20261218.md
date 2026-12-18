# HR reviewer setup record — 18 December 2026

Project: UniPathway (`sthrhcmjypwuorlbscfw`). Base commit: `535b3c0b`. Owner-authorised scope: HR reviewer for tutor applications.

## Recovery position before changes
- A hosted backup could not be verified from the tools available; none is claimed.
- Pre-change state: 35 tracked migrations (checkpoint `1797584682685`), 17 accounts, 17 role rows, 0 approved accounts, 0 tutor applications, no `hr_officer` role value, no `jobs@unipathway.pk` account.
- Reversal: the new role value cannot be dropped but is inert when unassigned. The account is reversed by revoking its approved-account row (`revoked_at`), removing its single role row and profile, and deleting the user from the Users screen.

## Executed
1. Tracked migration `drizzle/migrations/0035_add_hr_officer_role.sql` — `ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'hr_officer';` only. History now 36 entries, checkpoint `1797589470034`.
2. One invitation to `jobs@unipathway.pk` through Auth Admin `inviteUserByEmail` (display name UniPathway Recruitment, redirect `https://unipathway.pk/reset-password`), issued 2026-12-18 10:25 UTC. It was sent by a temporary single-use server action locked by a one-time code, with the recipient fixed in its code; the action was deleted from the backend and the repository immediately afterwards (now answers 404).
3. In a separate transaction after the migration: one profile (UniPathway centre), one `hr_officer` role row for that centre, one `unipathway_identity.approved_accounts` row.

## Verified afterwards (metadata only)
- Exactly one `jobs@unipathway.pk` account; invited, email not confirmed, no authenticator registered — neither was done on the user's behalf.
- Roles: `hr_officer` only. No other account or role row changed (18 accounts, 18 role rows).
- `hr_officer` appears only in `review_tutor_intake`, `unipathway_identity.account_approved` and the general-staff branch of `campus_access.eligible`; no row-level policy names it.
- Tutor intake still off: the handler answers 503 "Registration closed"; 0 applications stored.

## Open before intake can be switched on
- The reviewer must accept the invitation, set a password and register an authenticator under Settings → Security.
- The standard sign-in page has no authenticator code step. Records open only in the session where the authenticator was verified; later sign-ins stay locked (fails closed) until a code step is added to sign-in or the recruitment pages.
- Redirect allow-list for `/reset-password` and the Resend sender domain could not be read with the available access.
- `UNIPATHWAY_TUTOR_INTAKE_ENABLED` and `VITE_UNIPATHWAY_TUTOR_INTAKE_ENABLED` remain unset; the manual email fallback stays in place.
