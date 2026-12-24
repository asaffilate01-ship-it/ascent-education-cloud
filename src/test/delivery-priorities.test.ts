import { expect, it } from "vitest";
import { deliveryRows } from "@/lib/deliveryPriorities";
import { teachingSchools } from "@/lib/schoolRoutes";
import { summariseRecord } from "@/lib/learning/recordSummary";
import type { ReadinessCheck } from "@/lib/readiness";
import { readFileSync } from "node:fs";
it("maps 28 priorities to existing routes and isolated follow-ups at all schools", () => {
  const app = readFileSync("src/App.tsx", "utf8");
  const titles = new Set<string>();
  for (const school of teachingSchools) {
    const rows = deliveryRows(school.slug, [], Date.now(), []);
    expect(rows).toHaveLength(28);
    expect(
      ["P0", "P1", "P2"].map(
        (p) => rows.filter((r) => r.priority === p).length,
      ),
    ).toEqual([12, 10, 6]);
    for (const r of rows) {
      expect(r.missing).toBeGreaterThan(0);
      expect(r.draft.title.length).toBeLessThanOrEqual(200);
      expect(
        app.includes('path="' + r.route.split("?")[0] + '"'),
        r.route,
      ).toBe(true);
      titles.add(r.draft.title);
    }
  }
  expect(titles.size).toBe(336);
  expect(() => deliveryRows("unknown", [], 1)).toThrow();
});
it("does not count a task as acceptance or allow a duplicate check to hide a gap", () => {
  const now = Date.parse("2026-12-24T00:00:00Z");
  const first = deliveryRows(null, [], now)[0];
  const checks = first.evidence.map(
    ({ key }) =>
      ({
        check_key: key,
        status: "pass",
        checked_by: "reviewer",
        checked_at: "2026-12-23T00:00:00Z",
        valid_until: "2027-01-01T00:00:00Z",
        evidence_reference: "record",
      }) as ReadinessCheck,
  );
  expect(deliveryRows(null, checks, now)[0].missing).toBe(0);
  const [r] = deliveryRows(null, [...checks, checks[0]], now, [
    {
      id: "1",
      tenant_id: "tenant",
      title: first.draft.title,
      status: "done",
      due_on: "2026-12-24",
    },
  ]);
  expect(r.missing).toBe(1);
  expect(r.open).toHaveLength(0);
});
it("counts explicit attendance independently of calls and compares dates in Pakistan time", () => {
  const base = { ref: "one", detail: "", when: "2026-12-24" };
  const report = summariseRecord(
    [
      { ...base, kind: "Attendance", mark: "absent" },
      { ...base, kind: "Attendance", mark: "excused" },
      { ...base, kind: "Joined class" },
      { ...base, kind: "Lesson", progress: "older" },
      { ...base, kind: "Submission", when: "2026-12-23T20:00:00Z" },
    ],
    "2026-12-24",
    "2026-12-24",
  );
  expect(report).toMatchObject({
    Absent: 1,
    Present: 0,
    "Current completions": 0,
    "Earlier revisions": 1,
    Submissions: 1,
  });
  expect(summariseRecord([], "2026-02-30")).toBeNull();
  expect(summariseRecord([], "2026-02-02", "2026-01-01")).toBeNull();
});
