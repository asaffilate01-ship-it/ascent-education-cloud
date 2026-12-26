import type { Assignment, PlanningProposal, Slot } from "./intakeCoverage";

type Window = { day: number; start: number };
export type WeeklyOption = {
  date: string;
  start: string;
  end: string;
  changed: boolean;
};
export type WeeklyReview = { outside: boolean; candidate: WeeklyOption | null };
const time = (value: string) =>
  Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
const clock = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");
const weekday = (d: string) => new Date(d + "T00:00:00Z").getUTCDay() || 7;
const room = (v: string | null) => v?.trim().toUpperCase();
const shift = (date: string, n: number) =>
  new Date(Date.parse(date + "T00:00:00Z") + n * 86400000)
    .toISOString()
    .slice(0, 10);
const allowed = (w: Window) =>
  w.day <= 5 &&
  [540, 840, 1080].some(
    (base) => w.start >= base && w.start + 90 <= base + 180,
  );
const original = (p: PlanningProposal) => ({
  day: weekday(p.proposed_on),
  start: time(p.start_time),
});
const windows = Array.from({ length: 5 }, (_, i) =>
  [540, 630, 840, 930, 1080, 1170].map((start) => ({ day: i + 1, start })),
).flat();

// Compare two deterministic previews. First preserve valid starts, then try packing full
// 90-minute blocks when preserving an off-grid start prevents another lesson from fitting.
// A weekly reservation is considered occupied across weeks, including other schools.
export function weeklyPreview(
  proposals: PlanningProposal[],
  units: Assignment[],
  slots: Slot[],
) {
  const tenant = proposals[0]?.tenant_id;
  const tutors = new Map(units.map((u) => [u.id, u.lecturer_id]));
  if (
    units.length !== proposals.length ||
    tutors.size !== units.length ||
    new Set(proposals.map((p) => p.module_id)).size !== proposals.length ||
    proposals.some(
      (p) =>
        p.tenant_id !== tenant ||
        !units.some(
          (u) =>
            u.tenant_id === tenant &&
            u.id === p.module_id &&
            u.programme_id === p.programme_id,
        ) ||
        !/^2027-01-(0[4-9]|[12]\d|30)$/.test(p.proposed_on) ||
        !room(p.room) ||
        time(p.end_time) - time(p.start_time) !== 90,
    ) ||
    slots.some((s) => s.tenant_id !== tenant || !s.is_active)
  )
    throw Error("Timetable inputs could not be verified");
  const ordered = [...proposals].sort(
    (a, b) =>
      Number(allowed(original(b))) - Number(allowed(original(a))) ||
      (a.proposed_on + a.start_time + a.module_id).localeCompare(
        b.proposed_on + b.start_time + b.module_id,
      ),
  );
  function plan(preserve: boolean) {
    const placed: { p: PlanningProposal; w: Window }[] = [];
    const results = new Map<string, WeeklyReview>();
    let changed = 0;
    for (const p of ordered) {
      const tutor = tutors.get(p.module_id),
        base = original(p),
        outside = !allowed(base);
      const cost = (w: Window) =>
        Math.abs(w.day - base.day) * 1440 + Math.abs(w.start - base.start);
      const options = [...windows].sort((a, b) => cost(a) - cost(b));
      if (preserve && !outside) options.unshift(base);
      const win = options.find((w) => {
        const date = shift(p.proposed_on, w.day - base.day);
        return (
          !slots.some(
            (s) =>
              s.day_of_week === w.day &&
              (!s.effective_until || s.effective_until >= date) &&
              time(s.start_time) < w.start + 90 &&
              time(s.end_time) > w.start &&
              (s.module_id === p.module_id ||
                room(s.room) === room(p.room) ||
                (tutor && s.lecturer_id === tutor)),
          ) &&
          !placed.some(
            ({ p: q, w: v }) =>
              v.day === w.day &&
              Math.abs(w.start - v.start) < 90 &&
              (room(q.room) === room(p.room) ||
                p.programme_id === q.programme_id ||
                (tutor && tutors.get(q.module_id) === tutor)),
          )
        );
      });
      if (win) {
        placed.push({ p, w: win });
        if (cost(win)) changed++;
      }
      results.set(p.module_id, {
        outside,
        candidate: win
          ? {
              start: clock(win.start),
              end: clock(win.start + 90),
              date: shift(p.proposed_on, win.day - base.day),
              changed: cost(win) !== 0,
            }
          : null,
      });
    }
    return { results, count: placed.length, changed };
  }
  const first = plan(true);
  if (first.count === ordered.length) return first.results;
  const second = plan(false);
  return second.count > first.count ||
    (second.count === first.count && second.changed < first.changed)
    ? second.results
    : first.results;
}
