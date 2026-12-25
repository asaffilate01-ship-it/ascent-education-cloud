-- Rollback for tracked migration 0097 (oq_inbox identity review queue). NOT applied automatically.
-- Pre-change state recorded on 2026-12-25 at repository revision 14dabf9daf2bccf8c96ed380795644b5b6da0694
-- (migration ledger 97 rows, head 0096_integration_health_receipts):
--   * oq_inbox.identity_review did not exist.
--   * oq_inbox held three tables (binding, drafts, copies): row level security on, no policies, owner-only privileges.
--   * Schema oq_inbox access: owner only.
--   * oq_inbox.prevent_duplicate_identity() and trigger protect_course_identity present and enabled, untouched by 0097.
--   * Counts: drafts 1, copies 0, bindings 1 (enabled, this institution).
-- The change adds one new table holding one new pending row and alters no existing record or definition,
-- so restoring the prior state is exactly the statement below. Dropping the table also removes any review
-- decision recorded in it after 0097; export that table first if a decision exists.
-- Apply as a new forward tracked migration if a rollback is required (needs approval as a destructive change).
set local lock_timeout='3s';
drop table if exists oq_inbox.identity_review;
