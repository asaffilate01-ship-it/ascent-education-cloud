# UniPathway experience audit and implementation — 29 November 2026

## Decision

The existing forest, paper and navy identity, bundled Sora/Manrope typography and approved Pakistan learning imagery provide a coherent visual foundation. The largest observed usability gaps were the order of information, repeated navigation, ambiguous current-location states and small-screen accessibility. This release improves those journeys while retaining course claims, launch phases, authorisation boundaries and existing backend contracts.

The work follows the repository's PRODUCT.md and DESIGN.md, with the Taste and Impeccable guidance used for hierarchy, targeted critique, responsive adaptation and hardening. It does not introduce a new visual identity or a separate hosted site.

## Audit coverage

Rendered before-and-after review covers the public homepage, study directory, student home, student courses, a student module, lecturer home and centre director home. The browser matrix uses 360, 390, 768 and 1440 CSS-pixel widths in light mode, then the same widths in dark mode with the root text size doubled. It also exercises menus, the notification panel, query-specific resource navigation, empty records, source-read failures and retry.

All signed-in browser data is synthetic. The harness blocks unexpected external requests and checks that browsing does not create teaching, assessment, finance or enrolment records. Shared navigation is also reviewed in source for every existing role. This is not an authenticated production audit of every role, a physical-device certification, or a claim of complete WCAG conformance.

## Findings and changes delivered

| Surface | Observed problem | Implemented change |
| --- | --- | --- |
| Public course discovery | Five detailed launch cards appeared before search and were repeated in the directory. On a phone, the course-finding controls were absent from the first screen. | Search, categories and result counts now precede course results. The unchanged launch guide is an optional disclosure. The study page's decorative image remains on desktop; the phone introduction is compact. |
| Public menus | Choosing the current route could leave the mobile menu open; keyboard focus could leave a desktop disclosure open. | Location-key navigation closes menus, and focus leaving the desktop disclosure dismisses it. Current public sections are identified consistently. |
| Search recovery | Search/filter updates could lose hashes or unrelated URL parameters; clearing did not restore keyboard focus. | Bounded search and category state remain shareable in the URL. Updates preserve unrelated parameters and hashes; clearing returns focus to the search field. |
| Public mobile navigation | The raised Apply treatment competed with surrounding content, labels were fixed at small pixel sizes, and the full chat bubble covered content. | Five consistent task tabs use rem text, a clear active background and uniform touch targets. The WhatsApp entry is compact on phones/tablets and retains its full accessible name. |
| Student home | A generic four-tile shortcut panel appeared before the next verified lesson. In the baseline 390px viewport, its Start lesson action first appeared around y=757px. | Continue learning and the learning agenda now precede the quick-access strip. Existing lesson resolution and saved-progress semantics are unchanged. |
| Lecturer home | Generic shortcuts repeated the teaching actions, and account/timesheet panels preceded assigned module work. | One teaching-action group retains scheduling, classroom, materials, readiness and attendance. Assigned module work now precedes account and timesheet utilities. |
| Centre director home | Generic shortcuts and two application-form queues occupied the first phone screen before operational next actions. | Operational next actions and the recorded summary appear first, followed by application queues and specialist checks. Recorded invoice payments are labelled as such, with their scope explained, rather than presented as recognised revenue. |
| Enrolled courses | Each module repeated the full ten-destination journey, and practice tools preceded enrolled work. Search required adjacent words. | A search-led enrolled-course list offers Open module plus direct Lessons, Coursework and Feedback actions. Registration detail and optional practice tools are quieter. Search matches words in any order across programme/module metadata. |
| Module navigation | Today could appear active on other student pages, and Resources and Recordings could both appear current because query parameters were ignored. | Current-state matching uses the exact destination and relevant module/kind parameters. Only one destination is current, with the appropriate resource disclosure open. All previous destinations remain available. |
| Module overview | “Continue your next lesson” did not resolve a specific saved or next lesson. | The action accurately says Open lessons; lecturer authoring remains Build and publish lessons. Module identity and learning records are grouped into clearer sections. |
| Shared dashboard shell | URL-derived breadcrumb prefixes could point to incomplete routes such as /labs. Utility access varied by screen size. | Breadcrumbs link to the verified active role's real dashboard and show the actual page title. Workspace options expose All services, student Saved learning, assigned-role switching and theme controls across sizes. |
| Drawer recovery | Same-page navigation and a switch to desktop layout could leave a mobile drawer/focus trap active. Search had no direct recovery action. | Same-entry navigation closes the drawer, the desktop breakpoint releases its scroll lock, and Clear page search restores focus. No destination or permission is added. |
| Enlarged text | A first implementation review found icon controls expanding into a three-row phone header and tab labels splitting inside words. | Icon-only controls retain fixed touch-sized dimensions. Bottom tabs reflow into readable rows when enlarged text leaves insufficient line width, while ordinary phone layouts retain their normal tab row. |
| Notifications | A custom overlay used menu semantics without the corresponding keyboard behavior and truncated important text at small sizes. | The existing Radix popover provides a named Recent notifications dialog, Escape dismissal, focus return, explicit close, wrapped rem text and bounded scrolling. Read/realtime/confirmed-receipt logic is unchanged. |
| Content landmarks | App's outer main enclosed navigation and nested route-owned main elements, including a duplicate homepage target. Other legacy routes depended on the outer landmark. | Routes now own their main landmark. Public, auth, legacy and loading/error branches receive explicit semantic ownership where needed; status/alert announcements remain nested inside main. The shared skip link focuses the current route's main. |

## Preserved functional boundaries

- Public discovery remains separate from role-guarded learning and staff workspaces.
- Course availability and phase wording continue to use the established programme/launch source; this release does not activate a course or provider.
- Active role membership, centre scope, enrolled/assigned modules and released-result rules retain their existing authority.
- Module links carry their verified module identifier. Unrelated navigation does not inherit learner or assessment query parameters.
- Notifications are marked read only after the existing matching server receipt; failed and stale responses retain their prior handling.
- No schema migration, new package dependency, paid AI/provider activation or production record mutation is included.

## Verification and release evidence

Meaningful regression coverage includes keyboard menu operation and focus return, same-route and breakpoint drawer dismissal, exact current module destinations, reordered multiword search, filter/hash preservation, confirmed notification read handling, role changes, and main-landmark ownership in ordinary and exceptional branches.

`e2e/navigation-experience.spec.ts` adds five browser scenarios to Production CI. It captures the representative width/theme matrix and checks public discovery, learning navigation, three role shells, notifications and empty/failed/retry states. Existing public, academic, assessment, finance and cohort acceptance suites remain in place.

The release also runs the application TypeScript check, repository lint, complete application unit suite, production build, database/edge checks and native build workflows. Exact results and the reviewed commit are recorded in the pull request. Screenshots are retained by the browser CI artifact step; local before screenshots are audit evidence, not live-site screenshots.

## Next improvements, ordered by value

These are remaining opportunities, not features delivered by this release.

Follow-up: the specialist workspaces, public discovery, optional calculator loading and date/recovery items below are implemented in the subsequent phase documented in `UNIPATHWAY_SPECIALIST_EXPERIENCE_20261129.md`. This original audit retains the findings and scope of its own release.

1. **Validate real-user task completion.** With authorised accounts, observe a Pakistan-based learner, parent, lecturer and centre operator completing enrolment, a lesson, coursework, feedback and intervention across affordable Android, tablet and desktop devices. Measure completion, errors and retries before adding more dashboard widgets.
2. **Extend the task-priority approach to specialist roles.** Apply the reviewed next-action hierarchy to finance, admissions, assessment/IQA, exams and guardian screens using their verified queues. Their role routes are retained and covered by existing tests, but every specialist screen has not received a fresh visual redesign here.
3. **Reduce duplicate public discovery.** The homepage still offers overlapping launch and learning-area routes. A subsequent pass can consolidate these and preserve a visitor's chosen subjects when returning from details, without changing eligibility, fee or approval claims.
4. **Load optional discovery tools on demand.** The study savings calculator can still initialise exchange-rate work while its delivery guide is closed. Defer that optional component and use representative device/network measurements to prioritise further performance changes.
5. **Standardise remaining date and recovery details.** Some module-overview dates still use the viewer locale, and lecturer filter reset does not yet return focus. Align task-relevant dates to the documented Pakistan-time policy and extend the search recovery pattern where appropriate.
6. **Complete deeper learning continuity separately.** Scheduled reassessment, retention evidence, durable objective relationships and cross-session cohort recovery remain items in the learner-success roadmap. Their backend and teaching semantics require their own implementation and acceptance work.

Avoid adding decorative KPI charts, fabricated progress, automatic approvals or unverified integration badges in the name of a premium appearance. The next iterations should make actual work easier to locate, understand and complete.
