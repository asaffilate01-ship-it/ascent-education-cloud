import {
  days,
  times,
  type TutorForm,
} from "../../supabase/functions/_shared/tutor-form";
import { clockMinutes, classEnd } from "./classDuration";

const ranges: Record<string, [number, number]> = {
  "8 am–12 pm": [480, 720],
  "12–3 pm": [720, 900],
  "3–6 pm": [900, 1080],
  "6–9 pm": [1080, 1260],
};
const validDate = (v: unknown): v is string =>
  typeof v === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
export const teachingStarts = [
  "09:00",
  "10:30",
  "14:00",
  "15:30",
  "18:00",
  "19:30",
];
export function tutorWindow(
  form: TutorForm,
  date: string,
  start: string,
  existingMinutes: number,
) {
  const begin = clockMinutes(start),
    end = classEnd(start, 90);
  if (
    !validDate(date) ||
    begin === null ||
    !end ||
    !Number.isInteger(existingMinutes) ||
    existingMinutes < 0 ||
    existingMinutes > 91 * 60
  )
    return "Check the class date, time and existing weekly minutes.";
  const day = (new Date(date + "T12:00:00Z").getUTCDay() || 7) - 1;
  if (
    day > 4 ||
    ![540, 840, 1080].some((base) => begin >= base && begin + 90 <= base + 180)
  )
    return "Outside weekday teaching hours. Choose another 90-minute window.";
  if (
    !validDate(form.start) ||
    typeof form.hours !== "string" ||
    !/^\d{1,2}$/.test(form.hours) ||
    +form.hours < 1 ||
    +form.hours > 91 ||
    !Array.isArray(form.slots) ||
    !form.slots.length
  )
    return "Availability needs clarification.";
  if (date < form.start) return "Before the declared start date.";
  if (existingMinutes + 90 > Number(form.hours) * 60)
    return "This class would exceed the declared weekly limit.";
  // A 14:00 class needs both adjacent afternoon bands. Never infer a missing band.
  const needed = times.filter(
    (t) => ranges[t] && ranges[t][0] < begin + 90 && ranges[t][1] > begin,
  );
  if (!needed.length || times.some((t) => !ranges[t]))
    return "Availability needs clarification.";
  const missing = needed.filter(
    (t) => !form.slots.includes(days[day] + " · " + t),
  );
  return missing.length
    ? "Confirm " +
        days[day] +
        " availability for " +
        missing.join(" and ") +
        "."
    : "Declared hours cover " +
        days[day] +
        " " +
        start +
        "–" +
        end +
        " PKT. Confirm restrictions, other work and term dates.";
}
