import { it, expect } from "vitest";
import { weeklyPreview } from "@/lib/learning/weeklyPreview";
const p = {
  tenant_id: "c",
  module_id: "m",
  programme_id: "p",
  programme_code: "UP",
  room: "A",
  proposed_on: "2027-01-04",
  start_time: "09:00",
  end_time: "10:30",
};
const staff = (rows: (typeof p)[]) =>
  rows.map((r) => ({
    id: r.module_id,
    tenant_id: "c",
    programme_id: r.programme_id,
    lecturer_id: null,
  }));
it("keeps a compatible slot and resolves a later-week clash at the same centre", () => {
  const rows = [
    p,
    { ...p, module_id: "n", programme_id: "q", proposed_on: "2027-01-11" },
  ];
  const preview = weeklyPreview(rows, staff(rows), []);
  expect(preview.get("m")?.candidate?.changed).toBe(false);
  expect(preview.get("n")?.candidate).toMatchObject({
    date: "2027-01-11",
    start: "10:30",
    changed: true,
  });
  expect(weeklyPreview(rows.reverse(), staff(rows), [])).toEqual(preview);
});
it("offers weekdays in the same week and never places a 31st weekly class in a full room", () => {
  const rows = Array.from({ length: 31 }, (_, i) => ({
    ...p,
    module_id: String(i),
    proposed_on: "2027-01-30",
    start_time: "16:30",
    end_time: "18:00",
  }));
  const initial = JSON.stringify(rows);
  const results = [...weeklyPreview(rows, staff(rows), []).values()];
  expect(results.every((r) => r.outside)).toBe(true);
  const found = results.flatMap((r) => (r.candidate ? [r.candidate] : []));
  expect(found).toHaveLength(30);
  expect(
    found.every((r) => r.date >= "2027-01-25" && r.date <= "2027-01-29"),
  ).toBe(true);
  expect(new Set(found.map((r) => r.date + r.start)).size).toBe(30);
  expect(JSON.stringify(rows)).toBe(initial);
});
it("checks assigned tutors, programme and booked room even when names have different case", () => {
  const rows = [
    p,
    { ...p, module_id: "n", room: "B", programme_id: "q" },
    { ...p, module_id: "o", room: "C" },
  ];
  const units = staff(rows).map((x, i) => ({
    ...x,
    lecturer_id: i === 2 ? null : "lecturer",
  }));
  const results = weeklyPreview(rows, units, [
    {
      ...p,
      id: "s",
      module_id: "other",
      room: " a ",
      day_of_week: 1,
      lecturer_id: null,
      is_active: true,
      effective_from: "2027-01-09",
      effective_until: null,
    },
  ]);
  expect(results.get("m")?.candidate?.start).toBe("10:30");
  expect(results.get("n")?.candidate?.start).toBe("09:00");
  expect(results.get("o")?.candidate?.start).toBe("09:00");
  expect(() => weeklyPreview(rows, [], [])).toThrow();
  expect(() =>
    weeklyPreview(
      rows,
      units.map((u) => ({ ...u, tenant_id: "x" })),
      [],
    ),
  ).toThrow();
});
it.each([
  ["08:30", "10:00"],
  ["12:00", "13:30"],
  ["16:15", "17:45"],
  ["16:30", "18:00"],
])("flags unsupported teaching hours at %s", (start_time, end_time) => {
  expect(
    weeklyPreview([{ ...p, start_time, end_time }], staff([p]), []).get("m")
      ?.outside,
  ).toBe(true);
});
