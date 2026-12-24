import { verifyQueueRows } from "@/lib/dashboardQueueScope";
import { deliveryRows, type Activity } from "@/lib/deliveryPriorities";
import { teachingSchools } from "@/lib/schoolRoutes";
import { pakistanDay } from "@/lib/staffTasks";
import type { ReadinessCheck } from "@/lib/readiness";

function validDate(day: string) {
  return (
    typeof day === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    Number.isFinite(Date.parse(day)) &&
    new Date(day).toISOString().slice(0, 10) === day
  );
}
export function schoolFollowups(
  tenant: string,
  tasks: Activity[],
  checks: ReadinessCheck[],
  now: number,
) {
  if (
    !tenant ||
    !Number.isFinite(now) ||
    checks.some((c) => c.tenant_id !== tenant)
  )
    throw Error("Centre changed");
  const today = pakistanDay(new Date(now));
  const verified = verifyQueueRows<Activity>(
    tasks,
    tenant,
    (t) =>
      typeof t.title === "string" &&
      validDate(t.due_on) &&
      ["open", "in_progress", "blocked", "done", "cancelled"].includes(
        t.status,
      ),
  );
  const groups = new Map<string, Activity[]>();
  for (const task of verified) {
    if (task.status === "done" || task.status === "cancelled") continue;
    const list = groups.get(task.title) ?? [];
    list.push(task);
    groups.set(task.title, list);
  }
  return teachingSchools
    .flatMap((school) =>
      deliveryRows(school.slug, checks, now).map((area) => {
        const open = groups.get(area.draft.title) ?? [];
        const next = open.map((t) => t.due_on).sort()[0];
        const blocked = open.some((t) => t.status === "blocked");
        const overdue = !!next && next < today;
        const missing = !open.length && area.missing > 0;
        const rank = blocked
          ? 0
          : overdue
            ? 1
            : missing
              ? 2
              : open.length
                ? 3
                : 4;
        return {
          school,
          code: area.code,
          title: area.title,
          owner: area.owner,
          tier: area.priority,
          route: area.route,
          draft: area.draft,
          open: open.length,
          blocked,
          overdue,
          next,
          missing,
          rank,
          gaps: area.evidence.filter((e) => !e.current).map((e) => e.key),
          guidance: area.detail,
        };
      }),
    )
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        a.tier.localeCompare(b.tier) ||
        (a.next ?? "").localeCompare(b.next ?? "") ||
        a.code.localeCompare(b.code) ||
        a.school.title.localeCompare(b.school.title),
    );
}
export type FollowupRow = ReturnType<typeof schoolFollowups>[number];

// Include only fixed catalogue labels, verified dates and counts. Keep private
// evidence references, staff identities, task text and outcomes in the LMS.
export function followupCSV(rows: FollowupRow[], asOf: number) {
  const lines = [
    [
      "Snapshot UTC",
      "School",
      "Priority",
      "Area",
      "Suggested lead",
      "Open tasks",
      "Blocked",
      "Overdue",
      "Earliest due PKT",
      "Centre checks outstanding",
      "No open task for gap",
    ],
    ...rows.map((r) => [
      new Date(asOf).toISOString(),
      r.school.title,
      r.tier,
      r.title,
      r.owner,
      r.open,
      r.blocked ? "Yes" : "No",
      r.overdue ? "Yes" : "No",
      r.next ?? "",
      r.gaps.join(" | "),
      r.missing ? "Yes" : "No",
    ]),
  ];
  return lines
    .map((row) =>
      row
        .map((cell) => {
          const value = String(cell);
          return (
            '"' +
            (/^\s*[=+@-]/.test(value) ? "'" : "") +
            value.replaceAll('"', '""') +
            '"'
          );
        })
        .join(","),
    )
    .join("\r\n");
}
