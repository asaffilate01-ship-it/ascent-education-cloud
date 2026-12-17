import { useState } from 'react';
import type { Attempt, Participant } from '@/lib/labs/labApi';

export default function LabRoster({
  people,
  attempts,
  activity,
  label,
  online,
}: {
  people: Participant[];
  attempts: Attempt[];
  activity: string | null;
  label: (id: string | null) => string;
  online: (time: string) => boolean;
}) {
  const [filter, set] = useState('All');
  const best = new Map<string, number>();
  for (const a of attempts) {
    if (
      !activity ||
      a.activity_id !== activity ||
      a.score === null ||
      !Number.isFinite(a.score)
    )
      continue;
    best.set(a.user_id, Math.max(best.get(a.user_id) ?? a.score, a.score));
  }
  const visible = people.filter(
    (p) =>
      filter === 'All' ||
      (filter === 'Needs help'
        ? p.hand_raised || p.status === 'stuck'
        : filter === 'Remote'
          ? p.location === 'remote'
          : p.location === 'in_class'),
  );
  return (
    <div className="p-3">
      <div className="flex flex-wrap items-center gap-2">
        <label>
          Show students{' '}
          <select
            className="min-h-11 rounded-lg border bg-background px-2"
            value={filter}
            onChange={(e) => set(e.target.value)}
          >
            {['All', 'Needs help', 'Remote', 'Classroom'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <span role="status" className="text-sm">
          {visible.length} of {people.length} shown
        </span>
      </div>
      <ul className="mt-3 divide-y">
        {visible.map((p) => {
          const present = online(p.last_seen);
          return (
            <li
              key={p.id}
              className="grid gap-2 py-3 text-sm [overflow-wrap:anywhere] sm:grid-cols-2 lg:grid-cols-4"
            >
              <div>
                <strong>{p.display_name}</strong>
                <p>
                  {p.location === 'remote' ? 'Remote' : 'Classroom'} ·{' '}
                  {present ? 'Online' : 'Away'}
                </p>
              </div>
              <span
                className={
                  p.hand_raised || p.status === 'stuck'
                    ? 'font-bold text-primary'
                    : ''
                }
              >
                {p.hand_raised
                  ? 'Hand raised'
                  : p.status === 'done'
                    ? 'Done'
                    : p.status === 'stuck'
                      ? 'Stuck'
                      : present
                        ? 'Working'
                        : 'Away'}
              </span>
              <span>Working on · {label(p.current_activity)}</span>
              <span>
                Best on current ·{' '}
                {best.has(p.user_id) ? best.get(p.user_id) + '%' : '—'}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
