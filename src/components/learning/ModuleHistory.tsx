import RecordSummary from "./RecordSummary";
import { useEffect, useState } from "react";
import { db } from "@/lib/db";
import { pagedRows } from "@/lib/pagedRows";
import { moduleHistory, type Evidence } from "@/lib/learning/moduleHistory";
type Scope = {
  tenant: string;
  moduleId: string;
  programme: string;
  self?: string;
};
export default function ModuleHistory(props: Scope) {
  const [open, set] = useState(false);
  return (
    <section className="w-full min-w-0 my-2 rounded-xl border bg-card p-3 text-sm">
      <button
        className="min-h-11 font-semibold text-primary underline underline-offset-4"
        aria-expanded={open}
        onClick={() => set(!open)}
      >
        {open ? "Close module record" : "View module record"}
      </button>
      {open && <RecordPanel key={JSON.stringify(props)} {...props} />}
    </section>
  );
}
function RecordPanel({ tenant, moduleId, programme, self }: Scope) {
  const [roster, list] = useState<string[]>(),
    [learner, pick] = useState(self || ""),
    [failed, fail] = useState(false);
  useEffect(() => {
    if (self) return;
    let live = true;
    pagedRows<{ student_id: string }>(
      () =>
        db
          .from("student_enrolments")
          .select("id,student_id")
          .eq("tenant_id", tenant)
          .eq("programme_id", programme)
          .eq("status", "active"),
      () => live,
    )
      .then((r) => {
        if (live) list([...new Set(r.map((x) => x.student_id))].sort());
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
    };
  }, [self, tenant, programme]);
  return (
    <div className="space-y-3">
      <p className="text-muted-foreground">
        Visible register marks, class joins and departures, latest lesson progress, completed quizzes,
        submissions and released marks. Missing entries do not establish absence
        or non-completion.
      </p>
      {!self &&
        (failed ? (
          <p role="alert">Unable to confirm enrolments. Reopen to retry.</p>
        ) : !roster ? (
          <p role="status">Checking enrolments…</p>
        ) : !roster.length ? (
          <p>No visible active enrolments.</p>
        ) : (
          <label>
            Active learner reference
            <select
              className="block min-h-11 w-full rounded-lg border bg-background"
              value={learner}
              onChange={(e) => pick(e.target.value)}
            >
              <option value="">Choose learner</option>
              {roster.map((id) => (
                <option key={id}>{id}</option>
              ))}
            </select>
          </label>
        ))}
      {learner && (
        <Timeline
          key={learner}
          tenant={tenant}
          id={moduleId}
          learner={learner}
        />
      )}
    </div>
  );
}
function Timeline({
  tenant,
  id,
  learner,
}: {
  tenant: string;
  id: string;
  learner: string;
}) {
  const [events, set] = useState<Evidence[]>(),
    [failed, fail] = useState(false),
    [kind, filter] = useState("");
  useEffect(() => {
    let live = true;
    moduleHistory(tenant, id, learner, () => live)
      .then((rows) => {
        if (live) set(rows);
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
    };
  }, [tenant, id, learner]);
  if (failed)
    return (
      <p role="alert">
        Could not verify all sources. Reopen the record to retry.
      </p>
    );
  if (!events) return <p role="status">Reading module activity…</p>;

  return (
    <>
      <RecordSummary events={events} moduleId={id} learner={learner}/>
      {!events.length?<p>No activity visible for this module.</p>:<>
      <label>
        Show records
        <select
          className="block min-h-11 rounded-lg border bg-background px-2"
          value={kind}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">All ({events.length})</option>
          {[...new Set(events.map((x) => x.kind))].map((k) => (
            <option key={k} value={k}>
              {k} ({events.filter((e) => e.kind === k).length})
            </option>
          ))}
        </select>
      </label>
      <ol
        className="max-h-96 overflow-auto divide-y print:max-h-none print:overflow-visible"
        aria-label="Module activity"
      >
        {events
          .filter((e) => !kind || kind === e.kind)
          .map((e) => (
            <li key={e.kind + e.ref} className="py-3 [overflow-wrap:anywhere]">
              <strong>{e.kind}</strong> ·{" "}
              <time dateTime={e.when}>
                {e.when.length === 10
                  ? e.when
                  : new Date(e.when).toLocaleString()}
              </time>
              <p>{e.detail}</p>
              <small className="text-muted-foreground">Reference {e.ref}</small>
            </li>
          ))}
      </ol></>}
    </>
  );
}
