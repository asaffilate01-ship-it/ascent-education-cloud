import { useState } from "react";
import { Link } from "react-router-dom";

export function programmeTotals(
  learners: number,
  group: number,
  weeks: number,
  frequency: number,
  minutes: number,
) {
  if (
    ![learners, group, weeks, frequency, minutes].every(
      (n) => Number.isSafeInteger(n) && n > 0,
    ) ||
    learners > 500 ||
    group > 30 ||
    weeks > 52 ||
    frequency > 7 ||
    minutes > 180
  )
    return null;
  const groups = Math.ceil(learners / group),
    lessons = weeks * frequency;
  return {
    groups,
    lessons,
    teachingHours: (groups * lessons * minutes) / 60,
    learnerHours: (lessons * minutes) / 60,
  };
}

export default function SchoolProgramme() {
  const [subject, choose] = useState("Mathematics");
  const [goal, target] = useState("Close topic gaps");
  const [payer, fund] = useState("School budget");
  const [size, setSize] = useState("24");
  const [limit, setLimit] = useState("8");
  const [weeks, period] = useState("6");
  const [frequency, pace] = useState("2");
  const [duration, length] = useState("45");
  const [note, report] = useState("");
  const totals = programmeTotals(+size, +limit, +weeks, +frequency, +duration);
  const brief = totals
    ? [
        "School intervention enquiry",
        subject + " · " + goal,
        size + " learners in " + totals.groups + " groups of up to " + limit,
        frequency +
          " lessons per week for " +
          weeks +
          " weeks, " +
          duration +
          " minutes per lesson.",
        totals.teachingHours +
          " total teaching hours. Proposed funding via " +
          payer +
          ".",
        "At entry, agree the target and record a baseline task. At midpoint, check attendance and review a marked task. At exit, repeat an equivalent task and agree next steps.",
        "Please confirm tutor capacity, safeguarding contacts, data sharing, fee, funding eligibility and cancellation terms before an agreement.",
      ].join("\n")
    : "";
  const field =
    "mt-1 block min-h-11 w-full min-w-0 rounded-lg border bg-background px-3 text-base font-normal text-foreground";
  function select(
    label: string,
    items: string[],
    value: string,
    change: (v: string) => void,
  ) {
    return (
      <label className="min-w-0 text-sm font-semibold">
        {label}
        <select
          className={field}
          value={value}
          onChange={(e) => change(e.target.value)}
        >
          {items.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <details
      className="my-6 min-w-0 rounded-2xl border bg-card p-5 text-foreground sm:p-7"
      onChange={() => report("")}
    >
      <summary className="min-h-11 cursor-pointer text-xl font-bold">
        Plan a school intervention
      </summary>
      <p className="mb-5 max-w-2xl text-sm leading-6">
        Estimate teaching hours and take a programme brief to your school. Use
        pupil counts only. Funding and places need separate approval.
      </p>
      <div className="grid min-w-0 gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          {select(
            "Subject",
            [
              "Mathematics",
              "English",
              "Science",
              "Computing",
              "Study skills",
              "Digital safety",
            ],
            subject,
            choose,
          )}
          {select(
            "Programme aim",
            [
              "Close topic gaps",
              "Exam preparation",
              "Confidence and engagement",
              "Online safety awareness",
            ],
            goal,
            target,
          )}
          <label className="min-w-0 text-sm font-semibold">
            Learners (1–500)
            <input
              className={field}
              type="number"
              min="1"
              max="500"
              inputMode="numeric"
              value={size}
              onChange={(e) => setSize(e.target.value)}
            />
          </label>
          {select(
            "Maximum per group",
            ["4", "6", "8", "10", "12", "15"],
            limit,
            setLimit,
          )}
          {select("Weeks", ["2", "4", "6", "8", "12"], weeks, period)}
          {select("Lessons per week", ["1", "2", "3"], frequency, pace)}
          {select(
            "Minutes per lesson",
            ["30", "45", "60", "90"],
            duration,
            length,
          )}
          {select(
            "Proposed funding",
            ["School budget", "Sponsor", "Funding review"],
            payer,
            fund,
          )}
        </div>
        <section className="min-w-0 rounded-xl bg-primary p-5 text-primary-foreground">
          {!totals ? (
            <p role="alert">Enter a whole number from 1 to 500.</p>
          ) : (
            <>
              <div aria-live="polite">
                <p className="text-3xl font-bold tabular-nums">
                  {totals.teachingHours} hours
                </p>
                <p>Total teaching time</p>
                <p className="mt-4 border-t border-current pt-4">
                  {totals.groups} groups · {totals.lessons} lessons per learner
                </p>
                <p>{totals.learnerHours} hours per learner</p>
              </div>
              <p className="my-4 text-sm leading-6">
                Compare a baseline task with a final task. Review attendance and
                marked work halfway through.
              </p>
              <button
                type="button"
                className="min-h-11 rounded-lg bg-background px-4 py-2 font-semibold text-foreground"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(brief);
                    report("Brief copied. Paste it into your school enquiry.");
                  } catch {
                    report("Select the brief below and copy it manually.");
                  }
                }}
              >
                Copy programme brief
              </button>
              <p role="status" className="mt-2 text-sm">
                {note}
              </p>
              <details>
                <summary className="min-h-11 cursor-pointer py-3 underline">
                  Read the brief
                </summary>
                <p className="whitespace-pre-line text-sm leading-6">{brief}</p>
              </details>
              <Link
                className="inline-flex min-h-11 items-center font-semibold underline"
                to={"/contact"}
              >
                Discuss this programme
              </Link>
            </>
          )}
        </section>
      </div>
    </details>
  );
}
