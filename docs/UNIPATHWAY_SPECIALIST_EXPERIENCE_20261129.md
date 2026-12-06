# UniPathway specialist experience — 29 November 2026

## Purpose and scope

This phase implements the specialist-workspace, public-discovery, optional-tool loading, and date/recovery priorities identified in `UNIPATHWAY_EXPERIENCE_AUDIT_20261129.md`. It retains UniPathway's navy, forest and paper palette, bundled Sora/Manrope typography, approved imagery and existing role-specific services.

The design priority is to put the current task and its verified records before secondary explanations, summaries and preparation tools. The implementation also corrects learner-selection continuity, so an unavailable requested link cannot silently display another learner's records.

## Delivered changes

| Surface | Change | Resulting behavior |
| --- | --- | --- |
| Finance | Invoice filters and records precede aggregate totals; teaching-pay tools are grouped in a disclosure. | Finance staff can find the invoice to review without first passing four separate teaching-pay workflows. Existing commission rows open and focus the University referrals tab. |
| Admissions | The searchable application queue leads; application checks, consultation triage, handover and service activation follow. | Review actions preserve the exact application and existing pipeline context. Tablets retain readable task cards; wide tables have a scrollable minimum width. Clear filters retains the chosen view and unrelated parameters and restores search focus. Empty centre records remain distinct from no search matches. |
| IQA dashboard | Allocated work precedes explanatory material. | Review, release and all-work links open the corresponding independently allocated queue. Counts continue to require the complete verified allocation snapshot. |
| IQA review | The review queue and open assessment precede policy and feedback-library material. | Validated URL stage filters support history and reload without discarding the current assessment or unsent rationale. Clearing filters returns focus to search. |
| Exams | Recorded timetable/location work and filtering precede secondary planning destinations. | Search and needs-review controls are easier to reach; reset restores focus. Calendar warnings retain their existing meaning and do not imply registration, invitations or board approval. |
| Guardian week | Learner choice and Next steps together precede the weekly detail cards. | Learning-plan, feedback and schedule links carry the selected link ID. Dates are explicit Pakistan time; missing, unshared and failed records remain distinguishable. |
| Guardian continuity | A shared URL selection hook connects weekly, activity and result views. | A default becomes explicit in the URL. Changing learners supports back/forward; unknown, empty and revoked requests require deliberate recovery instead of a fallback to another learner. Portal navigation preserves even an explicitly empty request. |
| Guardian learning | Requested links are matched exactly, with a clear route to choose a linked learner when no plan is available. | The existing all-shared-plans view remains available when no learner parameter is supplied; an explicit unavailable request never expands to every plan. |
| Homepage | Search and subject choices precede the repeated launch details, now an optional disclosure. | All destinations and launch labels remain. Bounded multiword search and category choices survive details/back/reload while preserving unrelated URL parameters and hashes. Existing launch deep links still open their guide. |
| Study guide | The optional calculator loads only when the delivery guide is first opened. | Closed-guide discovery does not initiate calculator exchange-rate work. Closing/reopening retains entered quotes. A failed component download stays local; an explicit reload reopens the comparison and preserves discovery filters. |
| Learning details | Module classes, coursework deadlines and guardian review dates use the existing Pakistan-time formatter. | Times do not change with the viewer's machine timezone. Ambiguous, invalid or reversed coursework dates receive verification guidance. Lecturer filter reset restores search focus. |

Rendered review also corrected a lone-letter wrap in the enlarged Exams title and fixed inherited specialist text that did not enlarge with rem-based controls. These corrections are scoped to the reviewed content rather than changing the global app typography.

## Preserved boundaries

- Existing active-role, centre, enrolled/assigned-module and independent-review checks remain authoritative.
- Guardian data still comes from the existing server RPCs and their separate verification/sharing permissions. The selection hook changes which returned link is displayed; it grants no access.
- Existing finance calculations, invoice/payment identity, sponsor allocation, pending evidence and confirmed-receipt handling are unchanged.
- IQA filters do not record a decision. Human marking, independent verification and explicit release remain separate operations, with their existing revision and uncertain-receipt controls.
- Exam planning activation gates and public launch-phase decisions remain unchanged.
- There are no schema migrations, new dependencies, provider activations, paid-provider requests or production-record changes in this phase.

## Verification

The change includes targeted regression tests for record order, direct work-queue navigation, application context, URL filters, focus recovery, guardian back/forward and revocation, explicit unavailable learner IDs, and Pakistan-time date boundaries. Existing finance and independent-review tests continue to cover their write and authorization contracts.

`e2e/specialist-experience.spec.ts` is included in Production CI. It exercises the public homepage and study guide plus finance, admissions, IQA, exams and guardian workspaces with synthetic records. It covers 360, 390, 768 and 1440 CSS-pixel widths, light mode, dark mode with enlarged text, keyboard operation, empty sources, failures and retry. Text-range checks inspect bottom-tab labels as well as document overflow. Unexpected external requests are blocked, and navigation is checked for unexpected record writes.

The optional calculator's real chunk-download failure and recovery were also exercised against the production build, beyond the development-server suite. CI identified a browser compatibility gap in retrying the same failed module: local Chromium 158 recovered, while CI Chromium 145 retained the failure. The explicit recovery now reloads only after user action, retains the query and reopens the comparison through its stable anchor. This follows [Vite's documented load-error fallback](https://vite.dev/guide/build.html#load-error-handling), without an automatic reload loop.

Exact final unit, browser, build and CI results are recorded in the pull request. The browser workflow retains screenshots and failure traces in its existing artifact. Source checks and synthetic rendering do not establish an authenticated hosted deployment, physical-device acceptance or complete accessibility conformance.

## Follow-on work

1. Observe authorised learners, guardians and staff completing their real tasks on affordable Android devices, tablets and desktops. Use completion problems and connection behavior to prioritize the next changes.
2. Continue the separate learner-success roadmap for scheduled reassessment, retention evidence, durable objective relationships and cross-session cohort recovery. These require their own teaching and backend acceptance.
3. Apply measured performance work to the remaining optional tools and long record collections. This phase defers the calculator specifically; it does not claim a general page-speed improvement without device/network measurements.

Keep future changes grounded in real records and actions. Do not add decorative metrics, implied automatic approvals or unverified integration claims to create a premium appearance.
