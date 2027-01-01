import { it, expect } from "vitest";
import { studyDates, reminders } from "./StudyWeek";
it("uses calendar days across leap days and year boundaries", () => {
  expect(studyDates("2028-02-28")).toEqual([
    "2028-02-28",
    "2028-03-01",
    "2028-03-04",
  ]);
  expect(studyDates("2027-12-31")).toEqual([
    "2027-12-31",
    "2028-01-02",
    "2028-01-05",
  ]);
  expect(studyDates("2027-02-29")).toEqual([]);
});
it("exports three generic floating local reminders without academic content", () => {
  const dates = studyDates("2027-03-27");
  const file = reminders(dates, "16:30", new Date("2027-01-01T00:00:00Z"));
  expect(file.match(/SUMMARY:Independent study/g)).toHaveLength(3);
  expect(file).toContain("DTSTART:20270329T163000");
  expect(file).not.toMatch(/DESCRIPTION|ATTENDEE|LOCATION/);
  expect(() => reminders(dates, "16:30\\r\\nATTENDEE:x", new Date())).toThrow();
});
