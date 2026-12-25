import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import CreatorInbox from "./CreatorInbox";
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
const brand: string = "unipathway";
const de = brand === "traindirekt";
const eid = "11111111-1111-4111-8111-111111111111",
  draft = "22222222-2222-4222-8222-222222222222",
  target = "33333333-3333-4333-8333-333333333333";
const course = {
  title: "Teaching example",
  revision: 1,
  id: eid,
  count: 1,
  version: "1.0",
  copied: 0,
};
const lesson = {
  title: "Practice",
  objective: "Explain",
  explanation: "Compare",
  workedExample: "Example",
  activity: "Reflect",
  lab: "Demo",
  quiz: "Question",
  homework: "Apply",
  revision: "Remember",
  reading: "Sources",
  slides: Array.from({ length: 6 }, (_, i) => ({
    title: "Slide title " + i,
    body: "Text",
    support: "Detail",
  })),
};
afterEach(() => {
  cleanup();
  rpc.mockReset();
});
for (const success of [true, false])
  it(
    "requires deliberate private copy and matching readback, match = " +
      success,
    async () => {
      const changed = vi.fn(),
        receipt = {
          id: eid,
          target,
          revision: 1,
          ordinal: 1,
          draft,
          at: "2026-12-24T08:00:00Z",
        };
      rpc
        .mockResolvedValueOnce({ data: [course] })
        .mockResolvedValueOnce({
          data: { ...receipt, draft: null, at: null, lesson },
        })
        .mockResolvedValueOnce({ data: receipt })
        .mockResolvedValueOnce({
          data: { ...receipt, draft: success ? draft : target, lesson },
        });
      render(
        <CreatorInbox
          target={target}
          label="Module 1"
          role="centre_director"
          changed={changed}
        />,
      );
      expect(rpc).not.toHaveBeenCalled();
      fireEvent.click(
        screen.getByText(de ? "Unterricht prüfen" : "Review incoming classes"),
      );
      fireEvent.click(await screen.findByText("Teaching example"));
      await screen.findByText("Slide title 0");
      fireEvent.click(screen.getByText(de ? "Weiter" : "Next slide"));
      expect(screen.getByText("Slide title 1")).toBeTruthy();
      const copy = screen.getByText(
        de ? "Als privaten Entwurf speichern" : "Copy to private draft",
      );
      expect(copy.hasAttribute("disabled")).toBe(true);
      fireEvent.click(screen.getByRole("checkbox"));
      fireEvent.click(copy);
      await waitFor(() => expect(rpc).toHaveBeenCalledTimes(4));
      expect(rpc.mock.calls.map((x) => x[1].p.action)).toEqual([
        "list",
        "read",
        "copy",
        "read",
      ]);
      expect(rpc.mock.calls[2][1].p).toMatchObject({
        target,
        institution: brand,
        event: eid,
        confirmed: true,
        ordinal: 1,
        revision: 1,
      });
      if (success) await screen.findByText(new RegExp(draft));
      else await screen.findByText(/Cannot confirm|Nicht bestätigt/);
      expect(changed).toHaveBeenCalledTimes(success ? 1 : 0);
    },
  );

it("moves between classes without carrying approval or copying drafts", async () => {
  const page = (ordinal: number) => ({
    data: { id: eid, target, revision: 1, ordinal, draft: null, at: null,
      lesson: { ...lesson, title: "Lesson " + ordinal } },
  });
  rpc.mockResolvedValueOnce({ data: [{ ...course, count: 2 }] })
    .mockResolvedValueOnce(page(1)).mockResolvedValueOnce(page(2));
  render(<CreatorInbox target={target} label="Module 1" role="centre_director" changed={vi.fn()} />);
  fireEvent.click(screen.getByText("Review incoming classes"));
  fireEvent.click(await screen.findByText("Teaching example"));
  await screen.findByText("Lesson 1");
  expect(screen.getByText("Previous class")).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByText("Next class"));
  await screen.findByText("Lesson 2");
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  expect(screen.getByText("Next class")).toBeDisabled();
  expect(rpc).toHaveBeenCalledTimes(3);
});
