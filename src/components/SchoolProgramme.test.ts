import { it, expect } from "vitest";
import { programmeTotals } from "./SchoolProgramme";
it("counts a partial group and separates tutor and learner time", () => {
  expect(programmeTotals(25, 8, 6, 2, 45)).toEqual({
    groups: 4,
    lessons: 12,
    teachingHours: 36,
    learnerHours: 9,
  });
});
it("rejects invalid class sizes and impossible durations", () => {
  for (const n of [0, -1, 1.1, 501, NaN])
    expect(programmeTotals(n, 8, 6, 2, 45)).toBeNull();
  expect(programmeTotals(25, 0, 6, 2, 45)).toBeNull();
  expect(programmeTotals(25, 8, 6, 2, 0)).toBeNull();
});
