-- Rollback for tracked migration 0095 (oq_inbox course identity guard). NOT applied automatically.
-- Pre-change state recorded on 2026-12-25 at repository revision 82fc3bbe099791f38317648c80d4ceda2fdd97af
-- (migration ledger 95 rows, head 0094_director_delivery_evidence):
--   * oq_inbox.prevent_duplicate_identity() did not exist.
--   * oq_inbox.drafts had no user triggers; row level security on, no policies, owner-only privileges.
--   * Schema oq_inbox access: owner only.
-- The change is definitions only and alters no records, so restoring the prior state is exactly:
-- Apply as a new forward tracked migration if a rollback is required.
set local lock_timeout='3s';
drop trigger if exists protect_course_identity on oq_inbox.drafts;
drop function if exists oq_inbox.prevent_duplicate_identity();
