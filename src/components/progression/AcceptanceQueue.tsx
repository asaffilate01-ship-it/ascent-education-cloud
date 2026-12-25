import { useState } from 'react';
import { acceptanceQueue } from '@/lib/acceptanceActions';
import type { ReadinessCheck } from '@/lib/readiness';
import type { StaffTaskDraft } from '@/lib/admissionsTaskHandoff';
import { Button } from '@/components/ui/button';

export function AcceptanceQueue({
  checks,
  now,
  assign,
}: {
  checks: ReadinessCheck[];
  now: number;
  assign: (draft: StaffTaskDraft) => void;
}) {
  const [opened, setOpen] = useState(false);
  const [area, choose] = useState('');
  const [view, show] = useState('outstanding');
  const [search, find] = useState('');
  const rows = acceptanceQueue(checks, now);
  const pending = rows.filter((r) => !r.current);
  const areas = Array.from(new Set(rows.map((r) => r.area))).sort();
  const visible = rows.filter(
    (r) =>
      (!area || r.area === area) &&
      (view === 'all' ||
        (view === 'current'
          ? r.current
          : !r.current && (view !== 'mandatory' || r.mandatory))) &&
      (r.title + ' ' + r.instruction)
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  return (
    <details
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className="rounded-xl border bg-card p-4 text-sm [overflow-wrap:anywhere]"
    >
      <summary className="min-h-11 cursor-pointer py-2 font-bold">
        Collect launch evidence · {pending.length} outstanding
      </summary>
      {opened && (
        <>
          <p>
            Whole centre · {rows.length} registered checks ·{' '}
            {pending.filter((r) => r.mandatory).length} outstanding checks
            require a pass. A rehearsal or completed task cannot clear a check.
          </p>
          <div className="my-3 grid gap-3 sm:grid-cols-3 [&_select]:block [&_select]:min-h-11 [&_select]:w-full [&_select]:rounded-lg [&_select]:border [&_select]:bg-background [&_select]:px-2">
            <label>
              Evidence area
              <select value={area} onChange={(e) => choose(e.target.value)}>
                <option value="">All areas</option>
                {areas.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
            <label>
              Evidence view
              <select value={view} onChange={(e) => show(e.target.value)}>
                <option value="outstanding">Outstanding</option>
                <option value="mandatory">Pass required</option>
                <option value="current">Current</option>
                <option value="all">All recorded checks</option>
              </select>
            </label>
            <label>
              Find a check
              <input
                type="search"
                className="block min-h-11 w-full rounded-lg border bg-background px-3"
                value={search}
                onChange={(e) => find(e.target.value)}
                placeholder="Teams, rights, tutor…"
              />
            </label>
          </div>
          <p role="status">
            Showing {visible.length} of {rows.length} registered checks
          </p>
          <div className="mt-3 grid max-h-[34rem] gap-3 overflow-y-auto lg:grid-cols-2">
            {visible.map((r) => (
              <div
                key={r.id}
                className="min-w-0 rounded-xl border bg-background p-3"
              >
                <p className="text-xs font-medium">
                  {r.area} ·{' '}
                  {r.current
                    ? 'Evidence current'
                    : r.mandatory
                      ? 'Pass required'
                      : 'Review needed'}
                </p>
                <h3 className="my-2 font-bold first-letter:uppercase">
                  {r.title}
                </h3>
                <p>{r.instruction}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    className="min-h-11"
                    aria-label={'Review record for ' + r.title}
                    onClick={() => {
                      const el = document.getElementById(
                        'readiness-check-' + encodeURIComponent(r.id),
                      );
                      if (el) {
                        el.scrollIntoView({ block: 'start' });
                        el.querySelector('summary')?.focus({
                          preventScroll: true,
                        });
                      }
                    }}
                  >
                    Review record
                  </Button>
                  {r.draft && !r.current && (
                    <Button
                      className="min-h-11"
                      aria-label={'Evidence tasks for ' + r.title}
                      onClick={() => r.draft && assign(r.draft)}
                    >
                      Evidence tasks
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </details>
  );
}
