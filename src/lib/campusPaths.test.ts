import { describe, expect, it } from "vitest";
import { campusPaths, campusLinks } from "./campusPaths";
import { KNOWN_UNIPATHWAY_ROLES } from "./roleMembership";
import { addresses, mayCompose } from "./mailWorkspace";
import { canRequestDomainMail } from "./domainMailAccess";
describe("Campus shortcuts and mail scopes", () => {
  it("covers every known role and rejects unsupported identities", () => {
    expect(Object.keys(campusPaths).sort()).toEqual(
      [...KNOWN_UNIPATHWAY_ROLES].sort(),
    );
    for (const role of KNOWN_UNIPATHWAY_ROLES) {
      const links = campusLinks(role);
      expect(links.length).toBeGreaterThan(0);
      expect(new Set(links.map(([, href]) => href)).size).toBe(links.length);
    }
    for (const role of ["constructor", "__proto__", "guest", ""])
      expect(campusLinks(role)).toEqual([]);
  });
  it("keeps staff tools out of learner and guardian shortcuts", () => {
    for (const role of ["student", "parent_guardian"])
      for (const [, path] of campusLinks(role))
        expect(path).not.toMatch(
          /^\/(director|landlord|security|office|admissions|lecturer)\//,
        );
  });
  it("requires the selected membership and a separate mailbox send right", () => {
    expect(
      canRequestDomainMail({
        id: "a",
        tenantId: "centre",
        role: "hr_officer",
        roles: ["student"],
      }),
    ).toBe(false);
    const memberships = [
      { user_id: "a", mailbox_id: "one", can_send: true },
      { user_id: "a", mailbox_id: "two", can_send: false },
    ];
    expect(mayCompose(memberships, "a", "one")).toBe(true);
    expect(mayCompose(memberships, "b", "one")).toBe(false);
    expect(mayCompose(memberships, "a", "two")).toBe(false);
    expect(
      mayCompose([{ ...memberships[0], can_send: "false" }], "a", "one"),
    ).toBe(false);
  });
  it("rejects malformed lists and keeps a single copy of repeated recipients", () => {
    expect(addresses("a@example.org, A@example.org")).toEqual([
      "a@example.org",
    ]);
    for (const value of [
      "",
      "bad",
      "a@example.org,",
      "a@example.org\nb@example.org",
    ])
      expect(addresses(value)).toEqual([]);
  });
});
