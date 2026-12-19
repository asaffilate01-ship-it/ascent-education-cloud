import { afterEach, expect, it, vi } from "vitest";
import {
  render,
  screen,
  cleanup,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import January from "@/pages/planning/January";
import { feeOptions } from "@/lib/januaryFees";
import { readFileSync } from "node:fs";

const { rpc, auth } = vi.hoisted(() => ({ rpc: vi.fn(), auth: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { rpc } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: auth }));
vi.mock("@/components/layout/DashboardLayout", () => ({ default: () => null }));
vi.mock("@/components/PublicNav", () => ({ default: () => null }));
vi.mock("@/components/PublicFooter", () => ({ default: () => null }));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
const family = {
  id: "family",
  role: "parent_guardian",
  roles: ["parent_guardian"],
  tenantId: "site",
};
const data = {
  account: "family",
  tenant: "site",
  learners: [
    { id: "a", name: "One" },
    { id: "b", name: "Two" },
  ],
  items: [],
};
function open() {
  auth.mockReturnValue({ user: family });
  rpc.mockImplementation(async (name) => ({
    data:
      name === "school_trial_times"
        ? [{ id: "s", available: 1, starts: "2030-01-05T10:00:00Z" }]
        : data,
  }));
  render(
    <MemoryRouter>
      <January />
    </MemoryRouter>,
  );
}
it("keeps a selected time until switching siblings, clears consent and only submits an enquiry", async () => {
  open();
  fireEvent.click(await screen.findByText("Use as preference"));
  const select = screen.getByLabelText(/Planning for/);
  fireEvent.change(select, { target: { value: "a" } });
  const time = screen.getByLabelText(/Preferred day/) as HTMLInputElement;
  expect(time.value).toContain("PKT");
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.change(select, { target: { value: "b" } });
  expect(time.value).toBe("");
  expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(
    false,
  );
  fireEvent.change(screen.getByLabelText(/What would you/), {
    target: { value: "Admissions" },
  });
  fireEvent.change(screen.getByLabelText(/Question for admissions/), {
    target: { value: "What is required?" },
  });
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByText("Send admissions enquiry"));
  await screen.findByText(/Request sent for review/);
  expect(rpc).toHaveBeenCalledWith(
    "january_planner",
    expect.objectContaining({
      p_action: "request",
      p: expect.objectContaining({
        learner: "b",
        kind: "Admissions",
        consent: true,
      }),
    }),
  );
  expect(
    rpc.mock.calls.every(([name]) =>
      ["school_trial_times", "january_planner"].includes(name),
    ),
  ).toBe(true);
});
it("does not show unverified family records", async () => {
  auth.mockReturnValue({ user: family });
  rpc.mockResolvedValue({ data: { ...data, account: "different" } });
  render(
    <MemoryRouter>
      <January />
    </MemoryRouter>,
  );
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toContain("could not verify"),
  );
  expect(screen.queryByText("One")).toBeNull();
});
it("keeps the January course allowlist in step with the catalogue", () => {
  const script = readFileSync(
    "scripts/activation/january-planning.sql",
    "utf8",
  );
  const ids = script
    .match(/course' not in \(([^)]+)\)/)?.[1]
    .replaceAll("'", "")
    .split(",");
  expect(ids).toEqual(
    Object.values(feeOptions)
      .flat()
      .map((c) => c.id),
  );
});
