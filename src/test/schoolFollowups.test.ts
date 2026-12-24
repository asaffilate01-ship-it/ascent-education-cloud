import { it, expect } from "vitest";
import { schoolFollowups, followupCSV } from "@/lib/schoolFollowups";
import { deliveryRows, type Activity } from "@/lib/deliveryPriorities";
const now = Date.parse("2026-12-24T20:00:00Z");
const title = deliveryRows("technology", [], now)[0].draft.title;
const task: Activity = {
  id: "sensitive-id",
  tenant_id: "c",
  title,
  status: "blocked",
  due_on: "2026-12-24",
};
it("orders real blockers ahead of evidence-only work and keeps the centre separate", () => {
  const list = schoolFollowups(
    "c",
    [
      task,
      { ...task, id: "b", status: "open", due_on: "2027-01-01" },
      {
        ...task,
        id: "c",
        title: "Delivery 01 · Centre-wide · School catalogue",
      },
    ],
    [],
    now,
  );
  expect(list.length).toBe(336);
  expect(list[0]).toMatchObject({
    school: { slug: "technology" },
    open: 2,
    overdue: true,
    blocked: true,
    missing: false,
    next: "2026-12-24",
  });
  expect(list.filter((r) => r.missing)).toHaveLength(335);
  expect(list.filter((r) => r.tier === "P0")).toHaveLength(144);
  expect(list.filter((r) => r.tier === "P1")).toHaveLength(120);
  expect(list.filter((r) => r.tier === "P2")).toHaveLength(72);
  const csv = followupCSV(list, now);
  expect(csv.split("\r\n")).toHaveLength(337);
  expect(csv).not.toContain(task.id);
  expect(followupCSV([{ ...list[0], owner: "=Test()" }], now)).toContain(
    "'=Test()",
  );
});
it("keeps checks outstanding after completion and rejects ambiguous records", () => {
  expect(
    schoolFollowups("c", [{ ...task, status: "done" }], [], now).every(
      (r) => r.missing,
    ),
  ).toBe(true);
  for (const invalid of [
    [task, task],
    [{ ...task, tenant_id: "other" }],
    [{ ...task, due_on: "2026-02-29" }],
  ]) {
    expect(() => schoolFollowups("c", invalid, [], now)).toThrow();
  }
});
