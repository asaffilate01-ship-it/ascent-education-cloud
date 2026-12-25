import type { ReadinessIntegration } from '@/lib/readiness';
import type { StaffTaskDraft } from '@/lib/admissionsTaskHandoff';
import { connectionActions } from '@/lib/integrationActions';
import { Button } from '@/components/ui/button';

export default function RequiredConnections({
  rows,
  now,
  assign,
}: {
  rows: ReadinessIntegration[];
  now: number;
  assign: (draft: StaffTaskDraft) => void;
}) {
  const services = connectionActions(rows, now);
  return (
    <details className="rounded-xl border bg-card p-4 text-sm [overflow-wrap:anywhere]">
      <summary className="min-h-11 cursor-pointer py-2 font-bold">
        Required connections · {services.filter((r) => r.current).length} of{' '}
        {services.length} current
      </summary>
      <p>
        Centre-wide health reports expire after 24 hours. Tasks and rehearsals
        leave production status unchanged.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {services.map((s) => (
          <div
            key={s.key}
            className="min-w-0 rounded-lg border bg-background p-3"
          >
            <h3 className="font-bold">{s.name}</h3>
            <p className="my-2 font-medium">{s.state}</p>
            <p>{s.plan}</p>
            <div className="flex flex-wrap gap-2 pt-2">
              {s.draft && (
                <Button
                  variant="outline"
                  className="min-h-11"
                  aria-label={'Follow up on ' + s.name}
                  onClick={() => s.draft && assign(s.draft)}
                >
                  Follow up
                </Button>
              )}
              {s.id && (
                <Button
                  variant="ghost"
                  className="min-h-11"
                  aria-label={'Inspect ' + s.name}
                  onClick={() => {
                    const el = document.getElementById(
                      'readiness-integration-' + encodeURIComponent(s.id!),
                    );
                    if (el) {
                      el.scrollIntoView({ block: 'center' });
                      el.focus({ preventScroll: true });
                    }
                  }}
                >
                  Inspect record
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>
    </details>
  );
}
