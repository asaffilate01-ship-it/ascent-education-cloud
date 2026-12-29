-- Additive managed migration candidate. Apply once through the centre's migration workflow.
-- Restrictive policies cannot grant access. Existing tenant, role and assignment
-- checks and reviewer-stamping triggers must stay in place.
create policy ielts_practice_distinct_marker on public.ielts_practice_submissions
as restrictive for update to authenticated
using (student_id <> auth.uid())
with check (
  student_id <> auth.uid() and
  case when nullif(btrim(teacher_feedback), '') is null then
    reviewed_by is null and reviewed_at is null and teacher_band is null
  else reviewed_by = auth.uid() and reviewed_at is not null end
);

create policy ielts_recording_distinct_marker on public.ielts_speaking_recordings
as restrictive for update to authenticated
using (student_id <> auth.uid())
with check (
  student_id <> auth.uid() and
  case when nullif(btrim(teacher_feedback), '') is null then
    reviewed_by is null and reviewed_at is null and
    num_nonnulls(fluency_band, lexical_band, grammar_band, pronunciation_band) = 0
  else reviewed_by = auth.uid() and reviewed_at is not null and
    num_nonnulls(fluency_band, lexical_band, grammar_band, pronunciation_band) in (0,4)
  end
);

-- Other labs keep their own assessment rules.
create policy ielts_lab_distinct_marker on public.interactive_lab_attempts
as restrictive for update to authenticated
using (
  lab_kind <> 'language' or activity_id not like '%:en-ielts-class-%' or user_id <> auth.uid()
)
with check (
  lab_kind <> 'language' or activity_id not like '%:en-ielts-class-%' or
  (user_id <> auth.uid() and
    case when nullif(btrim(teacher_feedback), '') is null then
      (feedback_by is null and feedback_at is null) or (feedback_by = auth.uid() and feedback_at is not null)
    else feedback_by = auth.uid() and feedback_at is not null end)
);
