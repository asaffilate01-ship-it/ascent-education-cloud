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

it("checks ten private classes without copying or losing the destination warning",async()=>{
  const incoming={...course,count:10,title:"Cambridge IGCSE Computer Science 0478"};
  rpc.mockResolvedValueOnce({data:[incoming]});
  for(const ordinal of [1,1,2,3,4,5,6,7,8,9,10,9]){
    rpc.mockResolvedValueOnce({data:{id:eid,revision:1,ordinal,lesson:{...lesson,title:"Topic "+ordinal},draft:null,at:null}});
  }
  render(<CreatorInbox role="centre_director" label="Class 9 STEM" code="TUITION-01" target={target} changed={vi.fn()}/>);
  fireEvent.click(screen.getByText("Review incoming classes"));
  fireEvent.click(await screen.findByText(incoming.title));
  expect(await screen.findByRole("alert")).toHaveTextContent("0478");
  fireEvent.click(screen.getByText("Check all classes"));
  await screen.findByText("10 classes · 60 slides · 10 without a local copy");
  fireEvent.click(screen.getByText("9. Topic 9"));
  await screen.findByText("Topic 9");
  expect(screen.getByRole("checkbox")).toBeDisabled();
  expect(screen.getByText("Copy to private draft")).toBeDisabled();
  expect(rpc.mock.calls.map(c=>c[1].p.action)).toEqual(["list",...Array(12).fill("read")]);
});

it("discards partial coverage and confirmation when a class receipt is stale",async()=>{
  rpc.mockResolvedValueOnce({data:[{...course,count:2}]});
  for(const ordinal of [1,1,2])rpc.mockResolvedValueOnce({data:{id:eid,revision:1,ordinal,lesson,
    draft:ordinal===2?draft:null,at:ordinal===2?"2026-12-25T12:00:00Z":null}});
  render(<CreatorInbox role="programme_leader" label="Module" target={target} changed={vi.fn()}/>);
  fireEvent.click(screen.getByText("Review incoming classes"));
  fireEvent.click(await screen.findByText(course.title));
  fireEvent.click(await screen.findByRole("checkbox"));
  fireEvent.click(screen.getByText("Check all classes"));
  await screen.findByText(/Cannot confirm this record/);
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  expect(screen.queryByText("Copy to private draft")).not.toBeInTheDocument();
});
