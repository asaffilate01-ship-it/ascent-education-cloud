# UniPathway learning community — Circle-inspired release review

## Evidence and scope
Reviewed Circle's official course spaces, events directory, posts and moderation documentation:
- https://help.circle.so/p/basics/spaces/spaces-overview
- https://help.circle.so/p/courses/course-setup/courses-overview
- https://help.circle.so/p/live-and-events/events/event-directory-overview
- https://help.circle.so/p/administration/moderation/moderation-overview
- https://help.circle.so/p/administration/moderation/manage-moderation-settings
- https://github.com/discourse/discourse and https://github.com/frappe/lms (public README and feature patterns only; no copied code or installed service).

Read-only verified UNIPATHWAY hosted metadata: RLS enabled on both legacy forum tables, but permissive policies restrict reads by centre rather than module and grant broad author/staff mutations. Anonymous table SELECT grant exists (authenticated-only policies limit effective rows; do not claim confirmed anonymous disclosure). Both tables currently have zero rows. Existing reply count trigger is retained with qualified table access and direct routine execution revoked in the candidate.

## Implemented source candidate
- Reuse legacy forum routes and tables. Restrict direct browser access at both table/column grants and RLS. Preserve records, quarantine existing rows as pending; no data deletion or auto-publication. Module-less legacy discussions are retained for controlled review, not shown in a learner space.
- Private, centre-scoped gate default disabled. Exact verified institutional membership and current approved session. Active module/programme, enrolled student or assigned lecturer; centre academic managers explicitly verified. No public profiles, member directory, arbitrary DMs or private data export.
- Mediated reads return bounded visible module spaces/topics/replies and own-content indicator; no author IDs/names exposed. All new posts/replies require independent human staff review. Staff cannot approve their own content; pin/lock and reviewed solution remain supported. Withdrawal retained in append-only audit. Stable request IDs protect unchanged draft retry during the mounted workspace; no claim of cross-device draft sync or guaranteed delivery.
- Responsive module directory, search/status filters, lesson/class/material links, safe unavailable state, exact receipt validation, module/role navigation, private support. Twelve original peer-learning prompts with separate tutor-only guidance; explicit draft apply, not automatic post or module approval.
- Managed v10 26 steps/112 metadata probes; candidate requires institutional overlay. Disposable tests exercise legacy policies, cross-centre and same-centre module denial, session/gate revocation, independent review, duplicate retries and direct table denial. Exact CI and independent production acceptance required.
- Source UI intentionally cannot fall back to unverified legacy discussion reads. Until the managed candidate is installed and safeguarding/gate accepted, users see unavailable/disabled and retain existing private support and classroom tools. This is a deliberate temporary safety restriction, not deletion of feature or records.

## Remaining P0–P12 work
P0: managed migration, verify actual core policies, grants, RPC ownership, other legacy routines, realtime publications, storage and clients, two-centre real-account and revocation tests. No enabling between steps.
P1/P4: real-device learner/tutor tests, private course space layout and safe moderation handoff, responsive keyboard and screen-reader access.
P2/P3/P5: full syllabus mapping, lesson comments only for exact released lesson revisions, assignments, approved quizzes and learning materials. Preserve separate independent marks.
P6/P7/P8: centre/community access for partner services only through verified purpose-limited permissions; not shared membership by assumption.
P9/P10: no community paywall or AI-generated publication/monitoring until consent, human review and scoped provider acceptance.
P11/P12: verified adult career/alumni events, opt-in notifications, separate age-appropriate safeguarding and moderation capacity. Add explicit reporting, appeal and incident queue, notification/retention policies, staff coverage and escalation before any community launch. Do not copy commercial engagement incentives into school safeguarding or grades.
