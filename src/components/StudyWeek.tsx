import { useState } from "react";

type Topic = { id: string; title: string };
type Props = {
  topics: Topic[];
  openTask?: (id: string) => void;
  disabled?: boolean;
};

function localDate(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

export function studyDates(start: string) {
  const day = new Date(start + "T12:00:00");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || localDate(day) !== start) return [];
  return [0, 2, 5].map((offset) => {
    const date = new Date(day);
    date.setDate(day.getDate() + offset);
    return localDate(date);
  });
}

// Floating local times follow the learner's calendar. Never export learning records.
export function reminders(dates: string[], time: string, now: Date) {
  if (
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
    dates.length !== 3 ||
    studyDates(dates[0]).join() !== dates.join()
  )
    throw Error("Invalid study week");
  const stamp = now.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Study Week//Revision//EN",
    ...dates.flatMap((day) => {
      const start = day.replace(/-/g, "") + "T" + time.replace(":", "") + "00";
      return [
        "BEGIN:VEVENT",
        "UID:" + crypto.randomUUID() + "@study.invalid",
        "DTSTAMP:" + stamp,
        "DTSTART:" + start,
        "DURATION:PT25M",
        "SUMMARY:Independent study",
        "END:VEVENT",
      ];
    }),
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

export default function StudyWeek({ topics, openTask, disabled }: Props) {
  const today = localDate(new Date());
  const [start, setStart] = useState(""),
    [time, setTime] = useState("17:00");
  const [message, notify] = useState("");
  const days = studyDates(start);
  const valid =
    days.length === 3 &&
    start >= today &&
    days[2].length === 10 &&
    !!time &&
    new Date(start + "T" + time) > new Date();
  if (!topics.length) return null;
  function download() {
    try {
      const url = URL.createObjectURL(
        new Blob([reminders(days, time, new Date())], {
          type: "text/calendar;charset=utf-8",
        }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "independent-study.ics";
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      notify(
        "Import the file once in your calendar. Changes here do not update existing reminders.",
      );
    } catch {
      notify("Calendar file unavailable. Add the three dates manually.");
    }
  }
  return (
    <details className="my-5 min-w-0 rounded-2xl border border-primary/25 bg-card p-4 sm:p-5">
      <summary className="min-h-11 cursor-pointer font-bold">
        Plan three short revision sessions
      </summary>
      <p className="text-sm leading-6">
        Set aside 25 minutes each time. These are personal study reminders in
        your device’s local time. They do not reserve lessons or submit work.
      </p>
      <div className="my-4 grid min-w-0 gap-3 sm:grid-cols-2">
        <label className="min-w-0 text-sm font-semibold">
          First study date
          <input
            className="mt-1 block min-h-11 w-full min-w-0 rounded-lg border bg-background p-2"
            type="date"
            min={today}
            max="9999-12-26"
            value={start}
            onChange={(e) => {
              setStart(e.target.value);
              notify("");
            }}
          />
        </label>
        <label className="min-w-0 text-sm font-semibold">
          Start time
          <input
            type="time"
            className="mt-1 block min-h-11 w-full min-w-0 rounded-lg border bg-background p-2"
            value={time}
            onChange={(e) => {
              setTime(e.target.value);
              notify("");
            }}
          />
        </label>
      </div>
      <ol className="divide-y">
        {[
          "Try without notes. Mark where you get stuck.",
          "Use an example, then solve a similar problem unaided.",
          "Test yourself and note one question for your tutor.",
        ].map((step, i) => {
          const topic = topics[i % topics.length];
          return (
            <li
              className="py-3 text-sm leading-6 [overflow-wrap:anywhere]"
              key={step}
            >
              <strong>
                {days[i]
                  ? new Date(days[i] + "T12:00:00").toLocaleDateString(
                      "en-GB",
                      { weekday: "short", day: "numeric", month: "short" },
                    )
                  : "Day " + [1, 3, 6][i]}{" "}
                · {topic.title}
              </strong>
              <p>{step}</p>
              {openTask && (
                <button
                  type="button"
                  disabled={disabled}
                  className="min-h-11 font-semibold text-primary underline"
                  onClick={() => openTask(topic.id)}
                >
                  Open activity {i + 1}
                </button>
              )}
            </li>
          );
        })}
      </ol>
      <p className="text-sm" role="status">
        {message ||
          (start && !valid
            ? "Choose a future date and time."
            : "Only the times and “Independent study” appear in the calendar.")}
      </p>
      <button
        type="button"
        disabled={!valid || disabled}
        onClick={download}
        className="mt-3 min-h-11 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50"
      >
        Download calendar reminders
      </button>
    </details>
  );
}
