import { it, expect } from "vitest";
import { labVisible, parseSubjects } from "./subjectAccess";
const row = {
  member: "a",
  centre: "one",
  role: "student",
  language: true,
  tech: false,
};
it("separates language practice from technology and teaching", () => {
  const allowed = parseSubjects(row, "a", "one", "student");
  expect(allowed).toEqual(["language"]);
  expect(labVisible("/labs/language?code=ABC123", allowed, "student")).toBe(
    true,
  );
  for (const link of ["/labs/tech", "/labs/teach", "/classroom-screen"])
    expect(labVisible(link, allowed, "student")).toBe(false);
});
it("rejects stale roles, wrong centres, unsupported roles and malformed grants", () => {
  for (const patch of [
    { member: "b" },
    { centre: "two" },
    { role: "lecturer" },
    { tech: "false" },
  ])
    expect(() =>
      parseSubjects({ ...row, ...patch }, "a", "one", "student"),
    ).toThrow();
  expect(() =>
    parseSubjects({ ...row, role: "assessor" }, "a", "one", "assessor"),
  ).toThrow();
});
it("allows teaching for the assigned subject and keeps screen access independent", () => {
  expect(labVisible("/labs/teach", [], "lecturer")).toBe(false);
  expect(labVisible("/classroom-screen", [], "lecturer")).toBe(true);
  expect(labVisible("/labs/teach", ["tech"], "lecturer")).toBe(true);
  expect(labVisible("/labs/language", ["tech"], "lecturer")).toBe(false);
});
