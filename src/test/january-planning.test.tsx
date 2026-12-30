import { afterEach, expect, it, vi } from "vitest";
import {
  render,
  screen,
  cleanup,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { familyReturn } from "@/lib/januaryNavigation";
import { MemoryRouter } from "react-router-dom";
import January from "@/pages/planning/January";
import { feeOptions } from "@/lib/januaryFees";
import { readFileSync } from "node:fs";

const { rpc, auth } = vi.hoisted(() => ({ rpc: vi.fn(), auth: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { rpc } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: auth }));
vi.mock("@/components/layout/DashboardLayout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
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

it("carries only catalogue fields through sign-in and never redirects staff", async () => {
  auth.mockReturnValue({ user: null });
  const route =
    "/january?programme=acca&option=skills&paper=TX&mode=hybrid&request=Admissions&name=Private&url=https://example.invalid";
  render(
    <MemoryRouter initialEntries={[route]}>
      <January />
    </MemoryRouter>,
  );
  const href = screen
    .getByRole("link", { name: "Sign in to continue" })
    .getAttribute("href")!;
  const link = new URL(href, "https://example.test");
  expect(link.pathname).toBe("/login");
  const admissionHref = screen.getByRole("link", {
    name: "Ask admissions without creating an account",
  }).getAttribute("href")!;
  const admission = new URL(admissionHref, "https://example.test");
  expect(admission.pathname).toBe("/contact");
  expect(admission.hash).toBe("#contact-form");
  expect(admission.searchParams.get("area")).toBe("accounting");
  expect(admission.searchParams.get("course")).toContain("TX");
  expect(admission.searchParams.get("mode")).toBe("blended");
  expect(admissionHref).not.toMatch(/Private|invalid/);
  expect(screen.queryByRole("link", { name: "Create an account" })).toBeNull();
  expect(href).not.toMatch(/Private|invalid/);
  expect((screen.getByLabelText(/ACCA paper/) as HTMLSelectElement).value).toBe(
    "TX",
  );
  link.searchParams.set("next", "//example.invalid");
  expect(familyReturn(link.searchParams, "parent_guardian")).toBe(
    "/january?programme=acca&option=skills&mode=hybrid&paper=TX&request=Admissions",
  );
  expect(familyReturn(link.searchParams, "centre_director")).toBeNull();
  expect(familyReturn(link.searchParams, "superadmin")).toBeNull();
  link.searchParams.set("option", "other");
  expect(familyReturn(link.searchParams, "student")).not.toMatch(/other|TX/);
  expect(
    screen.getByText(/Compare the in-class fee/).getAttribute("href"),
  ).toContain("option=skills&mode=centre&paper=TX");
});
const record = {
  id: "r",
  learner: "a",
  nickname: "One",
  course: "pk9",
  mode: "centre",
  state: "Requested",
  kind: "Trial",
  preference: "Thursday",
  submitted: "2026-12-19T09:00:00Z",
};
it("blocks a second open trial for that learner only, including across modes", async () => {
  auth.mockReturnValue({ user: family });
  rpc.mockImplementation(async (name) => ({
    data: name === "school_trial_times" ? [] : { ...data, items: [record] },
  }));
  render(
    <MemoryRouter>
      <January />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByText("Plan for One"));
  fireEvent.click(screen.getByRole("button", { name: /Online PKR/ }));
  expect(screen.getByText(/already has an open/)).toBeTruthy();
  expect(screen.queryByText("Send trial request")).toBeNull();
  fireEvent.click(screen.getByText("Plan for Two"));
  expect(screen.getByText("Send trial request")).toBeTruthy();
  expect(screen.queryByText(/already has an open/)).toBeNull();
  expect(
    rpc.mock.calls.every(
      ([name, args]) =>
        name === "school_trial_times" || args.p_action === "list",
    ),
  ).toBe(true);
});
it("filters the loaded staff page and cancels status changes without a write", async () => {
  auth.mockReturnValue({
    user: { ...family, role: "admissions_admin", roles: ["admissions_admin"] },
  });
  rpc.mockResolvedValue({
    data: {
      ...data,
      learners: null,
      items: [
        record,
        {
          ...record,
          id: "v",
          nickname: "Two",
          state: "Closed",
          kind: "Admissions",
          mode: "online",
        },
      ],
    },
  });
  render(
    <MemoryRouter>
      <January staff />
    </MemoryRouter>,
  );
  fireEvent.change(await screen.findByLabelText("Status"), {
    target: { value: "Requested" },
  });
  expect(screen.getByText(/1 of 2 shown/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Search this page"), {
    target: { value: "Two" },
  });
  expect(screen.getByText(/No matches/)).toBeTruthy();
  fireEvent.click(screen.getByText("Clear filters"));
  expect(screen.getByText(/2 of 2 shown/)).toBeTruthy();
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  fireEvent.click(screen.getByText("Start review"));
  expect(confirm).toHaveBeenCalledOnce();
  confirm.mockRestore();
  expect(rpc).toHaveBeenCalledTimes(1);
});
