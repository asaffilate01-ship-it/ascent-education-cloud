import { useState } from "react";
import type { TutorForm } from "../../../supabase/functions/_shared/tutor-form";
import { teachingStarts, tutorWindow } from "@/lib/tutorWindow";
export default function TutorWindowCheck({ form }: { form: TutorForm }) {
  const [date, setDate] = useState(""),
    [start, setStart] = useState(""),
    [load, setLoad] = useState("");
  const control =
    "mt-1 block w-full min-w-0 min-h-11 rounded-lg border bg-background p-2 text-base";
  return (
    <details className="min-w-0 rounded-xl border bg-card p-3">
      <summary className="min-h-11 cursor-pointer py-2 font-semibold">
        Check a proposed weekly class
      </summary>
      <p>
        Compare a 90-minute class with the applicant’s own answers in Pakistan
        time. This check saves nothing and grants no teaching permission.
      </p>
      <div className="my-3 grid gap-3 sm:grid-cols-2">
        <label className="min-w-0">
          First class date
          <input
            className={control}
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label className="min-w-0">
          Start time (PKT)
          <input
            type="time"
            list="weekly-starts"
            value={start}
            className={control}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>
        <datalist id="weekly-starts">
          {teachingStarts.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
        <label className="min-w-0 sm:col-span-2">
          Existing weekly teaching minutes
          <input
            className={control}
            inputMode="numeric"
            type="text"
            placeholder="Enter 0 if none"
            maxLength={4}
            value={load}
            onChange={(e) => setLoad(e.target.value)}
          />
        </label>
      </div>
      <p role="status" className="rounded-lg bg-muted p-3 font-medium">
        {date && start && load
          ? tutorWindow(
              form,
              date,
              start,
              /^\d+$/.test(load) ? Number(load) : NaN,
            )
          : "Enter the proposed date, start time and current teaching load."}
      </p>
    </details>
  );
}
