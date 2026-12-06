# Curriculum delivery workspace — learner-success P3/P4/P6/P9

This release extends the existing Course Content Hub and Programme Management screens. It does not create or activate another catalogue or another set of database tables.

- Programme Management: centre-scoped programme/module relationship checks, multiword search, status filter, 20-row pages and a programme-specific delivery link.
- Course Content Hub: explicit active-role and centre boundary, bounded 250-row reads (10,000-record maximum per inventory), 50-ID query batches, catalogue/material uniqueness checks and an on-demand delivery desk.
- Delivery desk: metadata from `unipathway_lessons`, `unipathway_module_materials`, `unipathway_assessment_briefs`, `unipathway_exam_syllabuses` and `unipathway_syllabus_objectives`. Draft and published counts are separate; archived/withdrawn content is not counted as published. Only modules visible to the verified workspace are queried.
- Filter by programme, search and missing visible evidence. Lecturers can open their module-specific lessons, materials, assessment briefs and individual plans. Academic managers can open existing syllabus, specification and assessment management workflows. Counts refer to RLS-visible records, not external approval or complete mastery/outcome mapping.
- A failed or partial delivery read hides delivery totals and offers retry. A valid programme deep link opens the relevant inventory; an unrecognised programme does not grant access. Account/role changes clear workspace selection.

## Acceptance and limits
Tests cover scope, duplicate/foreign records, statuses, pagination, filters, links, read failure/retry and scoped deep links. CI is required before merge. Exact deployed schema, independent approval and real authenticated learning access remain separate acceptance tasks. The qualification/source-rights activation and report registry gaps documented during the earlier read-only audit have not been resolved here. The current release is read-only except for navigation to pre-existing separately protected editors. It neither publishes content nor assigns teaching automatically.

Next: harden structured lesson authoring, connect shared reviewed syllabus objectives to differentiated practice, and reconcile approved forward schema patches in an authorised isolated rehearsal before production activation. No Lovable agent or deployment action, paid credits, database writes or provider activation are part of this release.
