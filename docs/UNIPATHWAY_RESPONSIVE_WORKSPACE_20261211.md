# Responsive UniPathway workspace — 11 December 2026

Base main: 224905e83579f9fa98d9a0a43ccfe89e965f2a15, including the green #488 tracked seed ACL migration, #486 franchise delivery review, and #487 campaign governance.

This branch carries forward all nine changed files from #485 at 2e4eef04d96891def42f72b3fd43fe9afd5d3202 after confirming no overlapping file changes with the new main. The old PR passed Production CI and Android; its iOS job was cancelled twice, with no compiler log available. Consolidation retains those changes, runs fresh integrated CI, and avoids representing cancellation as success.

## Responsive improvements

- Existing role-aware mobile tab destinations retained. Every role now has a direct service-directory destination; roles with an existing workspace tab do not get a duplicate. Public and authenticated tabs measure their actual height including safe-area padding; the shell reserves space for the fixed bar and sticky actions.
- The shared drawer traps focus, makes background branches inert, restores focus and document scrolling when closed or resized, accounts for native safe areas and distinguishes horizontal swipe dismissal from vertical scrolling. The overlay remains dismissible. Route/role changes retain the existing reset behaviour.
- Reusable responsive section navigation provides a mobile selector and desktop/tablet navigation buttons; hidden panels stay mounted while changing sections, preserving edits. Franchise HQ and director workspace shows only applicable sections and current centre/revision. Stale plan revision submissions are blocked until explicitly reloaded. Centre changes remain scoped by existing RLS.
- Tests cover selection, retained drafts, service-directory tab uniqueness across roles, mobile drawer focus/background isolation and existing browser layout checks. These are source implementations awaiting the latest exact-revision CI and real-device acceptance.

## Critical hosted release boundary

The merged seed ACL migration is **not yet installed**: read-only hosted inspection on 11 December confirmed anonymous EXECUTE remains true, service-role EXECUTE true, authenticated EXECUTE false, expected trigger present, migration version 20261210224734 not recorded. Install the exact merged migration using the project's supported tracked managed migration mechanism; independently verify effective permissions and recorded migration receipt. Do not apply raw SQL or replay historical migrations. Institutional identity, franchise, private documents and financial/provider activation still require managed installation and live acceptance. No Lovable agent build, live provider call or hosted write was performed.

## 12 December follow-up

Added role-scoped active Services highlighting for recognised extra workspace destinations; daily tabs retain precedence, unknown/public/foreign-role destinations do not create a false selected task. The shared safe-area reservation now tracks each mounted bar separately, so a public/authenticated route transition or stale ResizeObserver callback cannot clear another active bar's measured height. Added unit/component regressions. All changes preserve the existing role and default-off backend gates. Actual device/browser acceptance remains blocked by the GitHub Actions startup incident in issue #491. No visual screenshot or native runtime acceptance is asserted.
