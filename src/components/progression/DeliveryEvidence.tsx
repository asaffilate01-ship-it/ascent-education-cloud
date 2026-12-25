import ProgrammePreparation from './ProgrammePreparation';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { verifiedQueueScope } from '@/lib/dashboardQueueScope';
import { db } from '@/lib/db';
import { actionRows, coverage, readEvidence } from '@/lib/deliveryEvidence';
import type { StaffTaskDraft } from '@/lib/admissionsTaskHandoff';
import type { ReadinessCheck } from '@/lib/readiness';
import { teachingSchools } from '@/lib/schoolRoutes';
import { Button } from '@/components/ui/button';

type Props = {
  slug: string | null;
  checks: ReadinessCheck[];
  now: number;
  assign: (work: StaffTaskDraft) => void;
};
export default function DeliveryEvidence(props: Props) {
  const { user } = useAuth();
  if (!user?.tenantId || !verifiedQueueScope(user, ['centre_director']))
    return null;
  return (
    <Panel
      key={[user.id, user.tenantId, props.slug].join(':')}
      {...props}
      actor={user.id}
      tenant={user.tenantId}
    />
  );
}
type Scope = Props & { actor: string; tenant: string };
function Panel(props: Scope) {
  const [open, show] = useState(false);
  const school = teachingSchools.find(s => s.slug === props.slug);
  return (
    <section
      className="min-w-0 rounded-2xl border bg-card p-4 text-sm [overflow-wrap:anywhere]"
      aria-label="Operational records"
    >
      <button
        className="flex min-h-11 w-full items-center justify-between text-left font-bold"
        type="button"
        aria-expanded={open}
        onClick={() => show(!open)}
      >
        <span className="min-w-0 pr-2">
          Delivery records · 16 workstreams
          <span className="block text-sm font-medium text-muted-foreground">
            {school?.title ?? 'Centre-wide'}
          </span>
        </span>
        <span>{open ? 'Close' : 'Open'}</span>
      </button>
      {open && <Records {...props} />}
    </section>
  );
}
function Records({ actor, tenant, slug, checks, now, assign }: Scope) {
  const [priority, choose] = useState('P0');
  const report = useQuery({
    queryKey: ['delivery-evidence', tenant, actor, slug],

    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 60000,
    queryFn: async () => {
      const { data, error } = await db.rpc('uni_delivery_evidence', {});
      if (error) throw Error('Report unavailable');
      return readEvidence(data, tenant);
    },
  });
  const result = report.isError ? null : report.data;
  const selected = teachingSchools.find((s) => s.slug === slug);
  const c = result && coverage(result, slug);
  const actions = result ? actionRows(result, slug, checks, now) : [];
  return (
    <div className="mt-2 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="max-w-xl">
          Counts show activity. Each approval requires separate evidence. School
          totals use programme codes. Centre figures include all schools.
        </p>
        <Button
          variant="outline"
          disabled={report.isFetching}
          onClick={() => void report.refetch()}
        >
          Refresh records
        </Button>
      </div>
      {report.isError ? (
        <p role="alert">
          Records unavailable. Verify the director session and centre, then
          refresh.
        </p>
      ) : !result || !c ? (
        <p role="status">Checking centre access and records…</p>
      ) : (
        <>
          <p className="font-bold" aria-live="polite">
            {result.site === 'jhelum' ? 'Jhelum' : 'UniPathway'} ·{' '}
            {selected?.title || 'All programmes'}
            {report.isFetching && ' · Refreshing records…'}
          </p>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {[
              ['Programmes', c.programmes],
              ['Modules', c.modules],
              ['Active without lessons', c.active - c.published],
              ['Without lecturer', c.modules - c.staffed],
            ].map(([title, value]) => (
              <div key={title} className="rounded-xl bg-muted p-3">
                <span className="block text-2xl font-bold tabular-nums">
                  {value}
                </span>
                {title}
              </div>
            ))}
          </div>
          <ProgrammePreparation report={result} slug={slug} actor={actor} assign={assign} />
          {c.unmapped > 0 && (
            <p>
              {c.unmapped} programmes have no school match. They appear in the
              centre totals only.
            </p>
          )}
          {selected && !c.programmes && (
            <p role="status">
              No programmes mapped to this school. Review course codes before
              making assignments.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {['P0', 'P1', 'P2', 'All'].map((p) => (
              <Button
                key={p}
                variant={priority === p ? 'default' : 'outline'}
                aria-pressed={priority === p}
                onClick={() => choose(p)}
              >
                {p} (
                {actions.filter((a) => a.priority === p || p === 'All').length})
              </Button>
            ))}
          </div>
          <div className="grid min-w-0 gap-3 xl:grid-cols-2">
            {actions
              .filter((a) => a.priority === priority || priority === 'All')
              .map((row) => (
                <article
                  key={row.title}
                  className="flex min-w-0 flex-col gap-3 rounded-xl border bg-background p-4"
                >
                  <h3 className="font-bold">
                    {row.number}. {row.title}
                  </h3>
                  {row.findings.length > 0 && (
                    <ul aria-label="Follow-up items" className="list-disc space-y-1 rounded-lg bg-muted py-3 pl-7 pr-3 font-medium">
                      {row.findings.map((line) => <li key={line}>{line}</li>)}
                    </ul>
                  )}
                  <dl className="space-y-1">
                    {row.signals.map((s) => (
                      <div key={s.label} className="flex justify-between gap-2">
                        <dt>
                          <span className="text-muted-foreground">
                            {s.scope} ·{' '}
                          </span>
                          {s.label}
                        </dt>
                        <dd className="font-bold tabular-nums">{s.value}</dd>
                      </div>
                    ))}
                  </dl>
                  <p>{row.next}</p>
                  {row.gaps.length > 0 ? (
                    <details>
                      <summary className="cursor-pointer py-2 font-semibold">
                        {row.gaps.length} evidence checks to review
                      </summary>
                      {row.gaps.map((k) => (
                        <p key={k} className="capitalize">
                          {k.replaceAll('_', ' ')}
                        </p>
                      ))}
                    </details>
                  ) : (
                    <p>
                      Mapped checks current. Confirm supporting records
                      separately.
                    </p>
                  )}
                  <div className="mt-auto flex flex-wrap items-center gap-x-4">
                    {row.links.map((l) => (
                      <Link
                        key={l.path}
                        className="inline-flex min-h-11 items-center font-semibold text-primary underline"
                        to={l.path}
                      >
                        {l.label}
                      </Link>
                    ))}
                    <Button
                      className="min-h-11"
                      aria-label={'Prepare follow-up for ' + row.title}
                      variant="outline"
                      disabled={report.isFetching}
                      onClick={() => assign(row.draft)}
                    >
                      Prepare follow-up
                    </Button>
                  </div>
                </article>
              ))}
          </div>
        </>
      )}
    </div>
  );
}
