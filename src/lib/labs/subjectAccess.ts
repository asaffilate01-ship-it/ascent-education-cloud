import type { LabKind } from "./labScope";
export const teachingRoles = [
  "lecturer",
  "centre_director",
  "programme_leader",
  "superadmin",
];
export const subjects: LabKind[] = ["language", "tech"];
export function parseSubjects(
  input: unknown,
  id: string,
  centre: string,
  role: string,
): LabKind[] {
  const r = input as Record<string, unknown>;
  if (
    !r ||
    r.member !== id ||
    r.role !== role ||
    r.centre !== centre ||
    !centre ||
    !id ||
    !["student", ...teachingRoles].includes(role) ||
    subjects.some((k) => typeof r[k] !== "boolean")
  )
    throw Error("Unverified subject response");
  return subjects.filter((k) => r[k] === true);
}
export function labVisible(path: string, allowed: LabKind[], role: string) {
  const route = path.split(/[?#]/)[0];
  if (route === "/labs/tech" || route === "/labs/language")
    return allowed.some((k) => route === "/labs/" + k);
  if (route === "/labs/teach")
    return teachingRoles.includes(role) && allowed.length > 0;
  if (route === "/classroom-screen") return teachingRoles.includes(role);
  return true;
}
