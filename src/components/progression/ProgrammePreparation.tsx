import ProgrammeOperations from './ProgrammeOperations';
import type { StaffTaskDraft } from '@/lib/admissionsTaskHandoff';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Evidence } from '@/lib/deliveryEvidence';
import { filters, preparationRows } from '@/lib/programmePreparation';
import { candidates } from '@/lib/learning/intakeReview';
import { Button } from '@/components/ui/button';

export default function ProgrammePreparation({
  report,
  slug,
  actor,
  assign,
}: {
  report: Evidence;
  slug: string | null;
  actor: string;
  assign: (task:StaffTaskDraft)=>void;
}) {
  const [open, toggle] = useState(false);
  const [filter, select] = useState('All programmes');
  const [search, find] = useState('');
  const tenant = report.tenant;
  const query = useQuery({
    queryKey: ['programme-preparation', actor, tenant, slug],
    enabled: open,
    retry: false,
    gcTime: 0,
    queryFn: async () => {
      const [s, c, p] = await Promise.all([
        supabase
          .from('schools')
          .select('id,tenant_id,code,active', { count: 'exact' })
          .eq('tenant_id', tenant),
        supabase
          .from('course_catalogue')
          .select(
            'id,tenant_id,school_id,external_code,active,approval_status',
            { count: 'exact' },
          )
          .eq('tenant_id', tenant),
        supabase
          .from('programmes')
          .select('id,tenant_id,course_number,title', { count: 'exact' })
          .eq('tenant_id', tenant),
      ]);
      if (
        s.error ||
        c.error ||
        p.error ||
        !s.data?.length ||
        !c.data?.length ||
        !p.data?.length ||
        s.count !== s.data.length ||
        c.count !== c.data.length ||
        p.count !== p.data.length
      )
        throw Error('Incomplete catalogue');
      return preparationRows(report, s.data, c.data, p.data, slug);
    },
  });
  const rows = query.isError || query.isFetching ? undefined : query.data;
  const matches = rows?.filter((p) =>
    (p.code + ' ' + p.title)
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  const visible = matches?.filter(filters[filter]);
  return (
    <section
      className="space-y-3 rounded-xl border p-3"
      aria-label="Programme preparation"
    >
      <Button
        variant="outline"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        {open ? 'Hide programme gaps' : 'Review programme gaps'}
      </Button>
      <p>
        Active catalogue totals exclude private drafts. Compare the catalogue
        with your LMS before releasing a course.
      </p>
      {open &&
        (query.isError ? (
          <p role="alert">
            Could not match the centre records. Refresh records to retry.
          </p>
        ) : !rows ? (
          <p role="status">Matching programmes…</p>
        ) : (
          <>
            <p className="font-semibold">
              Mapped programmes · {rows.length} / Private catalogue drafts ·{' '}
              {rows.filter((p) => p.status === 'Private draft').length}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label>
                Find a programme
                <input
                  type="search"
                  value={search}
                  onChange={(e) => find(e.target.value)}
                  className="block min-h-11 w-full rounded-lg border bg-background px-3"
                  placeholder="Title or code"
                />
              </label>
              <label>
                Preparation filter
                <select
                  className="block min-h-11 w-full rounded-lg border bg-background px-2"
                  value={filter}
                  onChange={(e) => select(e.target.value)}
                >
                  {Object.entries(filters).map(([name, test]) => (
                    <option key={name} value={name}>
                      {name} ({matches?.filter(test).length})
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p role="status">
              Showing {visible?.length} of {rows.length}. Lecturer links do not
              confirm credentials. Proposed sessions still need approval.
            </p>
            <div className="max-h-[32rem] overflow-y-auto has-[details[open]]:max-h-none has-[details[open]]:overflow-visible">
              {visible?.map((p) => (
                <details key={p.code} className="border-t py-2">
                  <summary className="min-h-11 cursor-pointer py-2 font-semibold">
                    {p.title} · {p.code}
                    <span className="block text-sm font-normal">
                      {p.status} · Modules · {p.modules} / Active without
                      published lessons · {p.active - p.published}
                    </span>
                  </summary>
                  <dl className="grid gap-2 rounded-lg bg-muted p-3 sm:grid-cols-2">
                    {Object.entries({
                      'Proposed sessions': p.proposals,
                      'Omniqora copies': p.copies,
                      'Modules with studio records': p.drafts,
                      'Modules with reviewed specifications': p.specs,
                      'Modules with current rights reviews': p.rights,
                      'Modules with assessment briefs': p.briefs,
                      'Modules with lecturer links': p.staffed,
                      'Timetabled modules': p.timetabled,
                    }).map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-2">
                        <dt>{k}</dt>
                        <dd className="font-bold">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  <ProgrammeOperations course={p} actor={actor} report={report} assign={assign} />
                  <div className="flex flex-wrap gap-x-4 font-semibold underline [&_a]:py-3">
                    <Link
                      to={
                        '/director/course-content?programme=' +
                        encodeURIComponent(p.id)
                      }
                    >
                      Prepare course
                    </Link>
                    <Link to={'/director/programmes?school=' + p.school}>
                      School teaching review
                    </Link>
                    <Link
                      to={
                        '/director/specifications' +
                        (Object.hasOwn(candidates, p.code)
                          ? '?candidate=' + encodeURIComponent(p.code)
                          : '')
                      }
                    >
                      Check specifications
                    </Link>
                    <Link to="/office/recruitment-evidence">
                      Review credentials
                    </Link>
                    <Link to="/director/schedule">Open full timetable</Link>
                  </div>
                </details>
              ))}
            </div>
          </>
        ))}
    </section>
  );
}
