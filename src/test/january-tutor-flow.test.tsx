import { afterEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import TutorInbox from "@/pages/office/TutorInbox";
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { rpc } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/components/enquiry/TutorSummary", () => ({
  TutorSummary: () => null,
}));
vi.mock(
  "../../supabase/functions/_shared/tutor-form",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("../../supabase/functions/_shared/tutor-form")
    >()),
    readTutor: (form: unknown) => form,
  }),
);
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
it("suggests exact declared choices, leaves partial skills blank and never writes on open", async () => {
  const row = {
    id: "id",
    name: "Example",
    reference: "UP-TEST",
    state: "New",
    subjects: ["Physics"],
    related: true,
    received: "2026-12-19T10:00:00Z",
    mail_accepted: null,
  };
  rpc
    .mockResolvedValueOnce({ data: { tenant: "site", items: [row] } })
    .mockResolvedValueOnce({
      data: {
        ...row,
        tenant: "site",
        revision: 1,
        form: {
          ...row,
          modes: ["Online"],
          skills: ["Active learning"],
          slots: ["Friday"],
          equipment: [],
          cv: "Physics",
          email: "test@example.invalid",
          phone: "03000000000",
          whatsapp: "03000000000",
        },
      },
    });
  render(
    <MemoryRouter>
      <TutorInbox tenant="site" />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByText("Filter by teaching need"));
  fireEvent.change(screen.getByLabelText("Subject"), {
    target: { value: "Physics" },
  });
  fireEvent.change(screen.getByLabelText("Skill"), {
    target: { value: "learning" },
  });
  fireEvent.change(screen.getByLabelText("Teaching format"), {
    target: { value: "Online" },
  });
  fireEvent.click(screen.getByText("Find applications"));
  fireEvent.click(await screen.findByText(/Example · New/));
  expect(
    await screen.findByText(/Another application uses this email/),
  ).toBeTruthy();
  expect(
    (screen.getByLabelText("Proposed subject") as HTMLSelectElement).value,
  ).toBe("Physics");
  expect(
    (screen.getByLabelText("Proposed skill") as HTMLSelectElement).value,
  ).toBe("");
  expect(
    (screen.getByLabelText("Proposed mode") as HTMLSelectElement).value,
  ).toBe("Online");
  expect(rpc.mock.calls.map(([name]) => name)).toEqual([
    "january_tutor_search",
    "review_tutor_intake",
  ]);
  expect(rpc.mock.calls[1][1].p_action).toBe("view");
});

it('opens the new application queue without changing a candidate',async()=>{
 rpc.mockResolvedValue({data:{tenant:'site',items:[]}});
 render(<MemoryRouter><TutorInbox tenant="site"/></MemoryRouter>);
 fireEvent.click(await screen.findByRole('button',{name:'Review all new applications'}));
 expect(await screen.findByText('No matching applications. Try removing a filter or widening the pay range.')).toBeVisible();
 expect(rpc).toHaveBeenLastCalledWith('january_tutor_search',{p_offset:0,p_query:'',p_filters:{state:'New'}});
 expect(rpc).toHaveBeenCalledTimes(1);
});
