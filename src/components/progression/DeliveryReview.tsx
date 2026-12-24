import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { db } from "@/lib/db";
import { useAuth } from "@/contexts/AuthContext";
import { pagedRows } from "@/lib/pagedRows";
import { verifiedQueueScope, verifyQueueRows } from "@/lib/dashboardQueueScope";
import { type ReadinessCheck } from "@/lib/readiness";
import { type Activity, deliveryRows } from "@/lib/deliveryPriorities";
import { pakistanDay } from "@/lib/staffTasks";
import type { StaffTaskDraft } from "@/lib/admissionsTaskHandoff";

type Props = {
  slug: string | null;
  checks: ReadinessCheck[];
  now: number;
  assign: (draft: StaffTaskDraft) => void;
};
export default function DeliveryReview(props: Props) {
  const { user } = useAuth();
  if (!user?.tenantId || !verifiedQueueScope(user, ["centre_director"]))
    return null;
  return (
    <Panel
      key={JSON.stringify([user.id, user.tenantId, props.slug])}
      {...props}
      tenant={user.tenantId}
      actor={user.id}
    />
  );
}
function Panel(props: Props & { actor: string; tenant: string }) {
  const [open, show] = useState(false);
  return (
    <section className="rounded-2xl border p-4 text-sm">
      <button
        className="flex min-h-11 w-full items-center justify-between text-left font-bold"
        type="button"
        aria-expanded={open}
        onClick={() => show(!open)}
      >
        Delivery priorities · P0–P2 <span>{open ? "Close" : "Open"}</span>
      </button>
      {open && <Loaded {...props} />}
    </section>
  );
}
function Loaded({
  tenant,
  actor,
  slug,
  checks,
  now,
  assign,
}: Props & { actor: string; tenant: string }) {
  const [tier, choose] = useState("P0"),
    [query, search] = useState(""),
    [mode, filter] = useState("all");
  const tasks = useQuery({
    queryKey: [
      "staff-followups",
      actor,
      tenant,
      "centre_director",
      "delivery",
      slug,
    ],
    retry: false,
    gcTime: 0,
    queryFn: async () => {
      const titles = deliveryRows(slug, checks, now).map((r) => r.draft.title);
      const rows = await pagedRows<Activity>(() =>
        db
          .from("unipathway_staff_tasks")
          .select("id,tenant_id,title,status,due_on")
          .eq("tenant_id", tenant)
          .in("title", titles),
      );
      return verifyQueueRows<Activity>(
        rows,
        tenant,
        (r) =>
          titles.includes(r.title) &&
          ["open", "in_progress", "blocked", "cancelled", "done"].includes(
            r.status,
          ) &&
          /^\d{4}-\d{2}-\d{2}$/.test(r.due_on),
      );
    },
  });
  const rows = deliveryRows(
    slug,
    checks,
    now,
    tasks.isError || tasks.isFetching ? undefined : tasks.data,
  );
  const today = pakistanDay(new Date(now));
  const shown = rows.filter(
    (r) =>
      (tier === "all" || r.priority === tier) &&
      [r.title, r.owner, r.detail, r.code]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim()) &&
      (mode === "all" ||
        (mode === "missing" && r.missing > 0) ||
        (mode === "overdue" && r.open?.some((t) => t.due_on < today)) ||
        (mode === "blocked" && r.open?.some((t) => t.status === "blocked")) ||
        (mode === "unassigned" && r.open?.length === 0)),
  );
  const field = "block min-h-11 w-full rounded-lg border bg-background px-3";
  return (
    <div className="space-y-4">
      <p>
        Follow-ups use the school selected above. Linked checks cover the
        centre. An up-to-date check does not certify a feature or approve a
        course.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <label>
          Priority
          <select
            className={field}
            value={tier}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="P0">P0 · Core operations</option>
            <option value="P1">P1 · Teaching</option>
            <option value="P2">P2 · Extensions</option>
            <option value="all">All 28 priorities</option>
          </select>
        </label>
        <label>
          Review filter
          <select
            className={field}
            value={mode}
            onChange={(e) => filter(e.target.value)}
          >
            <option value="all">All items</option>
            <option value="missing">Evidence needed</option>
            <option value="overdue">Overdue follow-ups</option>
            <option value="blocked">Blocked follow-ups</option>
            <option value="unassigned">No open follow-up</option>
          </select>
        </label>
        <label>
          Find an area
          <input
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
            className={field}
          />
        </label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status">
          {tasks.isFetching
            ? "Loading follow-ups…"
            : tasks.isError
              ? "Follow-ups unavailable. Task counts cannot be verified."
              : shown.length + " matching priorities"}
        </p>
        <button
          className="min-h-11 font-semibold underline"
          disabled={tasks.isFetching}
          onClick={() => void tasks.refetch()}
        >
          Refresh follow-ups
        </button>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        {shown.map((r) => (
          <article
            key={r.code}
            className="min-w-0 space-y-2 rounded-xl border bg-background p-4 [overflow-wrap:anywhere]"
          >
            <div className="font-semibold text-muted-foreground">
              {r.priority} · {r.code} · {r.owner}
            </div>
            <h3 className="text-base font-bold">{r.title}</h3>
            <p>{r.detail}</p>
            <details>
              <summary className="cursor-pointer py-3 font-semibold">
                {r.missing} linked evidence gaps
              </summary>
              {r.evidence.map((e) => (
                <p key={e.key}>
                  {e.current ? "Current" : "Review"} ·{" "}
                  {e.key.replaceAll("_", " ")}
                </p>
              ))}
            </details>
            {r.open && (
              <p>
                {r.open.length} open ·{" "}
                {r.open.filter((t) => t.status === "blocked").length} blocked ·{" "}
                {r.open.filter((t) => t.due_on < today).length} overdue
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <Link
                to={r.route}
                aria-label={"Open " + r.title}
                className="inline-flex min-h-11 items-center font-semibold underline"
              >
                Open workspace
              </Link>
              <button
                className="min-h-11 rounded-lg border px-3 font-semibold"
                aria-label={"Manage tasks for " + r.title}
                onClick={() => assign(r.draft)}
              >
                Manage tasks
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
