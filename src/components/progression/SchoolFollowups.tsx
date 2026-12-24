import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { verifiedQueueScope } from "@/lib/dashboardQueueScope";
import { db } from "@/lib/db";
import type { Activity } from "@/lib/deliveryPriorities";
import {
  schoolFollowups,
  followupCSV,
  type FollowupRow,
} from "@/lib/schoolFollowups";
import { teachingSchools } from "@/lib/schoolRoutes";
import type { ReadinessCheck } from "@/lib/readiness";
import type { StaffTaskDraft } from "@/lib/admissionsTaskHandoff";
import { Button } from "@/components/ui/button";

type Props = {
  checks: ReadinessCheck[];
  now: number;
  assign: (task: StaffTaskDraft) => void;
};
export default function SchoolFollowups(props: Props) {
  const { user } = useAuth();
  if (!user?.tenantId || !verifiedQueueScope(user, ["centre_director"]))
    return null;
  return (
    <Review
      {...props}
      tenant={user.tenantId}
      actor={user.id}
      key={JSON.stringify([user.id, user.tenantId])}
    />
  );
}

async function load(tenant: string) {
  const rows: Activity[] = [];
  let expected: number | undefined;
  do {
    const { data, count, error } = await db
      .from("unipathway_staff_tasks")
      .select("id,tenant_id,title,status,due_on", { count: "exact" })
      .eq("tenant_id", tenant)
      .like("title", "Delivery %")
      .in("status", ["open", "in_progress", "blocked"])
      .order("id")
      .range(rows.length, rows.length + 249);
    if (
      error ||
      !Array.isArray(data) ||
      !Number.isSafeInteger(count) ||
      count < 0 ||
      (expected !== undefined && count !== expected) ||
      rows.length + data.length > count ||
      (!data.length && rows.length < count)
    )
      throw Error("Incomplete follow-up data");
    expected = count;
    rows.push(...data);
  } while (rows.length < expected!);
  return rows;
}
function download(rows: FollowupRow[], snapshot: number) {
  const href = URL.createObjectURL(
    new Blob(["\uFEFF", followupCSV(rows, snapshot)], {
      type: "text/csv;charset=utf-8",
    }),
  );
  const link = document.createElement("a");
  link.href = href;
  link.download =
    "UniPathway-school-review-" +
    new Date(snapshot).toISOString().slice(0, 10) +
    ".csv";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(href), 30000);
}
const field =
  "block w-full min-w-0 min-h-11 rounded-lg border bg-background px-2 text-sm";
const modes = [
  ["attention", "Needs attention"],
  ["blocked", "Blocked"],
  ["overdue", "Overdue"],
  ["missing", "Evidence gap without a task"],
  ["all", "All areas"],
] as const;
function Review({
  tenant,
  actor,
  checks,
  now,
  assign,
}: Props & { tenant: string; actor: string }) {
  const [opened, toggle] = useState(false),
    [slug, choose] = useState(""),
    [tier, prioritise] = useState(""),
    [view, show] = useState("attention"),
    [limit, more] = useState(8);
  const tasks = useQuery({
    queryKey: [
      "staff-followups",
      actor,
      tenant,
      "centre_director",
      "school-overview",
    ],
    enabled: opened,
    retry: false,
    gcTime: 0,
    queryFn: () => load(tenant),
  });
  let rows: FollowupRow[] | undefined;
  if (opened && tasks.data && !tasks.isFetching && !tasks.isError) {
    try {
      rows = schoolFollowups(tenant, tasks.data, checks, now);
    } catch {
      rows = undefined;
    }
  }
  const scope =
    rows?.filter(
      (r) => (!slug || r.school.slug === slug) && (!tier || r.tier === tier),
    ) ?? [];
  const matches = (r: FollowupRow, key: string) =>
    key === "all" ||
    (key === "attention"
      ? r.rank < 3
      : key === "blocked"
        ? r.blocked
        : key === "overdue"
          ? r.overdue
          : r.missing);
  const selected = scope.filter((r) => matches(r, view));
  return (
    <section
      aria-label="All-school follow-ups"
      className="space-y-3 rounded-xl border bg-muted/20 p-3 text-sm"
    >
      <button
        type="button"
        aria-expanded={opened}
        className="flex min-h-11 w-full items-center justify-between gap-2 text-left font-semibold"
        onClick={() => toggle((v) => !v)}
      >
        Review follow-ups across 12 schools{" "}
        <span>{opened ? "Close" : "Open"}</span>
      </button>
      {opened && (
        <>
          <p>
            Compare visible delivery tasks across this centre. Evidence checks
            apply to the centre and can appear under several schools. Task
            completion never approves teaching.
          </p>
          <Button
            variant="outline"
            disabled={tasks.isFetching}
            onClick={() => void tasks.refetch()}
          >
            Refresh school tasks
          </Button>
          {tasks.isFetching ? (
            <p role="status">Checking all schools…</p>
          ) : !rows ? (
            <p role="alert">
              The school task list could not be verified. Refresh before making
              decisions.
            </p>
          ) : (
            <>
              <div className="grid gap-3 md:grid-cols-2">
                <label className="min-w-0">
                  Filter schools
                  <select
                    className={field}
                    value={slug}
                    onChange={(e) => {
                      choose(e.target.value);
                      more(8);
                    }}
                  >
                    <option value="">All 12 schools</option>
                    {teachingSchools.map((s) => (
                      <option key={s.slug} value={s.slug}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Delivery priority
                  <select
                    className={field}
                    value={tier}
                    onChange={(e) => {
                      prioritise(e.target.value);
                      more(8);
                    }}
                  >
                    <option value="">All priorities</option>
                    {["P0", "P1", "P2"].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
                {modes.map(([key, label]) => (
                  <button
                    key={key}
                    aria-pressed={view === key}
                    onClick={() => {
                      show(key);
                      more(8);
                    }}
                    className="min-w-0 rounded-lg border bg-background p-3 text-left [overflow-wrap:anywhere] aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                  >
                    <strong className="block text-xl tabular-nums">
                      {scope.filter((r) => matches(r, key)).length}
                    </strong>
                    {label}
                  </button>
                ))}
              </div>
              <p role="status">
                {selected.length} matching school areas · Counts may overlap
              </p>
              <div className="divide-y">
                {selected.slice(0, limit).map((r) => (
                  <article
                    key={r.draft.title}
                    className="space-y-2 py-4 [overflow-wrap:anywhere]"
                  >
                    <p className="font-medium text-muted-foreground">
                      {r.tier} · {r.school.title}
                    </p>
                    <h3 className="text-base font-bold">{r.title}</h3>
                    <p>
                      {r.open} open tasks{r.blocked ? " · Blocked" : ""}
                      {r.overdue ? " · Overdue" : ""}
                      {r.next
                        ? " · Earliest due " + r.next + " PKT"
                        : ""} · {r.gaps.length} centre checks outstanding
                    </p>
                    <details>
                      <summary className="min-h-11 cursor-pointer py-2 font-semibold">
                        Suggested lead · {r.owner}
                      </summary>
                      <p>{r.guidance}</p>
                      {r.gaps.map((key) => (
                        <p key={key}>Review · {key.replaceAll("_", " ")}</p>
                      ))}
                    </details>
                    <div className="flex flex-wrap gap-3">
                      <Button variant="outline" onClick={() => assign(r.draft)}>
                        Review tasks
                      </Button>
                      <Link
                        className="inline-flex min-h-11 items-center font-medium underline"
                        to={r.route}
                      >
                        Open workspace
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
              {limit < selected.length && (
                <Button variant="outline" onClick={() => more(limit + 8)}>
                  Show more areas
                </Button>
              )}
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  disabled={!selected.length}
                  onClick={() => download(selected, tasks.dataUpdatedAt)}
                >
                  Export filtered CSV
                </Button>
                <p>
                  Internal review only. Excludes names, task notes and evidence
                  references.
                </p>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
