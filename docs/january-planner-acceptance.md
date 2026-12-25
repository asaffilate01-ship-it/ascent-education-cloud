# January 2027 teaching review

Open **Programmes → Review lesson drafts → Open weekly planner** in an authorised centre. Select a school to limit displayed drafts. The clash check still uses all proposals returned for the centre. Never project this page. It contains tutor keys and may display staff information.

## What changes

- The Monday–Saturday board covers 4–30 January in Pakistan time. Drag a session to preview a day, or use the date, start time and room controls. Enter a reason and choose **Apply to rehearsal**. Undo reverses local changes. Closing or refreshing clears them.
- Check the original room capacity, clashes, maintenance and the centre calendar separately. A suggestion uses known records only. It never reserves a room. Room checks on dated commitments recognise exact room codes after trimming and case normalisation.
- **Load centre evidence** requires an eligible centre director with MFA. Without evidence, local planning uses the review queue and visible active recurring slots. It cannot recommend staff or store notes. Programme leaders retain the existing review scope.
- The staffing view uses one confirmed window per lecturer and date. Replacing or withdrawing it appends a record. The lowest stated limit for the week applies. Weekly hours include Sunday commitments and count separately recorded entries separately. Confirm duplicates and qualification relevance manually. A recorded credential alone cannot establish teaching eligibility. Private school outlines cannot receive recommendations.
- **Log proposed time** records a proposal for review. It does not change the source queue, reserve resources or restore local moves on reload. The service checks against original proposals, so a dependent second move may be refused. Reload evidence and inspect history if confirmation fails. Never enter personal details, documents, meeting links or credentials in a reason.
- **Academic review** checks lesson structure and lists available evidence. The rights indicator refers to a module record linked to a reviewed specification. Verify each resource and distribution scope. Independent review requests and changes requested are private notes. No notifications are sent. History shows planning entries and existing decision records, with no authority to approve.
- **Rehearse** walks through display, sample response, interruption and close. It starts no meeting or recording and creates no attendance. Logging a walkthrough does not establish device acceptance.

## Repeatable checks

Use an isolated checkout with the project dependencies and Playwright browsers installed. Leave PLAYWRIGHT_BASE_URL unset to use the local app.

```sh
npm test -- src/test/intake-review.test.tsx src/test/intakeCoverage.test.ts src/test/januaryPlanner.test.ts
node scripts/test-january-teaching-journal.mjs
npx playwright test --config playwright.january.config.ts
```

The SQL test uses an in-memory database with synthetic roles and fixtures. Browser requests use synthetic academic records and block external services. The device profiles exercise layout and interaction. They cannot establish physical hardware or installed PWA behaviour.

## Before enabling shared records

1. Run the full application build and browser suite in a complete checkout. Check both centre scopes, a programme leader, an MFA director, a director without MFA and a signed-out session.
2. Review the additive candidate in `scripts/review/january-planning.sql` against the current schema in isolation. Check access helpers, table grants, role changes, two concurrent editors, replay, stale data and cross-centre rejection. Use a tracked, approved additive migration for activation. No database installation occurs through the browser.
3. Verify synthetic reads and journal writes in isolation. Compare the source queue, lesson, assignment, booking and decision records before and after. They must stay unchanged. If the service is withdrawn, revoke function execution from authenticated users and preserve the private journal for audit.
4. Before any real teaching decision, verify the lecturer and module eligibility, availability, independent academic review, programme and centre authority, material rights, rooms and timetable. Repeat staff access and MFA checks for each centre. Keep approvals separate.

## Physical acceptance record

Use authorised synthetic accounts on an isolated environment. Record the build, centre alias, device and OS, browser or installation mode, reviewer, date, result and issue reference for each row. Keep all evidence private.

| Platform | Check | Initial status |
| --- | --- | --- |
| Android browser and installed PWA | Touch reschedule, rotate, background and reopen, undo, sign out and check Back | Pending |
| iPhone Safari and Home Screen app | Date and time picker, keyboard, zoom, resume and sign out | Pending |
| iPad and Android tablet | Portrait, landscape, split view, keyboard navigation and alternatives | Pending |
| Desktop browser and installed PWA | Drag, keyboard alternative, resize, reload and access revocation | Pending |
| Classroom panel | Only show the safe classroom screen. Verify back-row legibility, touch, backup display and clearing | Pending |
| Online and hybrid | Use an isolated test room. Check captions, audio, sample response, reconnect and teardown with recording off | Pending |

For each installed app, disconnect after loading and attempt a synthetic note. Require an unconfirmed status. Reconnect, check history before retrying and confirm no duplicate or queued operational action. Switch centre or sign out and confirm no private drafts, tutor details or keys remain visible.
