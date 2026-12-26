import { test, expect, afterEach } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { tutorWindow } from "@/lib/tutorWindow";
import TutorWindowCheck from "@/pages/office/TutorWindowCheck";
afterEach(cleanup);
const form = {
  start: "2027-01-04",
  hours: "3",
  slots: ["Monday · 12–3 pm", "Monday · 3–6 pm", "Friday · 6–9 pm"],
};
test("requires each part of the proposed class, start date, known load and valid workday", () => {
  const check = (start: string, minutes = 0, date = "2027-01-04") =>
    tutorWindow(form, date, start, minutes);
  expect(check("14:00", 90)).toContain("Declared hours cover");
  expect(check("14:00", 91)).toContain("exceed");
  expect(check("16:30")).toContain("Outside");
  expect(check("09:00")).toContain("8 am");
  expect(check("18:00", 0, "2027-01-08")).toContain("Friday");
  expect(check("18:00", 0, "2027-01-09")).toContain("Outside");
  expect(check("18:00", 0, "2027-01-01")).toContain("Before");
  expect(check("14:00", NaN)).toContain("Check");
  expect(
    tutorWindow({ ...form, slots: [form.slots[0]] }, "2027-01-04", "14:00", 0),
  ).toContain("3–6 pm");
  expect(
    tutorWindow({ ...form, hours: " " }, "2027-01-04", "14:00", 0),
  ).toContain("clarification");
});
test("prompts for load and clears stale feedback without a save action", () => {
  render(<TutorWindowCheck form={form} />);
  fireEvent.click(screen.getByText("Check a proposed weekly class"));
  const change = (label: RegExp, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  change(/First class date/, "2027-01-04");
  change(/Start time/, "14:00");
  expect(screen.getByRole("status")).toHaveTextContent("Enter the proposed");
  change(/Existing weekly/, "0");
  expect(screen.getByRole("status")).toHaveTextContent("Declared hours cover");
  change(/Existing weekly/, "91");
  expect(screen.getByRole("status")).toHaveTextContent("exceed");
  expect(screen.queryByRole("button", { name: /save/i })).toBeNull();
});
