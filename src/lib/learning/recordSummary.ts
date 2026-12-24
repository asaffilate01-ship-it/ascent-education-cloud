import type { Evidence } from "./moduleHistory";
import { pakistanDay } from "@/lib/staffTasks";

export function summariseRecord(rows: Evidence[], from = "", until = "") {
  const valid = (value: string) =>
    /^\d{4}-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().startsWith(value);
  if (
    (from && !valid(from)) ||
    (until && !valid(until)) ||
    (from && until && until < from)
  )
    return null;
  const totals = {
    Present: 0,
    Late: 0,
    Absent: 0,
    "Current completions": 0,
    "Earlier revisions": 0,
    "Lessons started": 0,
    Submissions: 0,
    "Completed quizzes": 0,
    "Released results": 0,
  };
  for (const row of rows) {
    if (!row.when || !Number.isFinite(Date.parse(row.when))) return null;
    const day =
      row.when.length === 10 ? row.when : pakistanDay(new Date(row.when));
    if (!valid(day)) return null;
    if ((from && day < from) || (until && day > until)) continue;
    if (row.kind === "Attendance") {
      if (row.mark === "present") totals.Present++;
      if (row.mark === "late") totals.Late++;
      if (row.mark === "absent") totals.Absent++;
    }
    if (row.kind === "Lesson") {
      if (row.progress === "older") totals["Earlier revisions"]++;
      if (row.progress === "started") totals["Lessons started"]++;
      if (row.progress === "completed") totals["Current completions"]++;
    }
    if (row.kind === "Submission") totals.Submissions++;
    if (row.kind === "Quiz") totals["Completed quizzes"]++;
    if (row.kind === "Released result") totals["Released results"]++;
  }
  return totals;
}
