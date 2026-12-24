import { useState } from "react";
import StaffTaskBoard from "@/components/StaffTaskBoard";

const exams = [
  [
    "Provider scope",
    "Confirm the legal entity, venue, approved exam list, delivery mode, fees and current written requirements with the provider.",
  ],
  [
    "Venue inspection",
    "Map seat spacing, accessible entry, evacuation, secure storage, candidate check-in and incident reporting.",
  ],
  [
    "Systems rehearsal",
    "Test supported workstations, power and internet failover, software checks and recovery using synthetic candidates only.",
  ],
  [
    "Staff readiness",
    "Record independent invigilator training, conflicts, identity checks, accommodations and escalation responsibilities.",
  ],
  [
    "Decision review",
    "Confirm written permission for this site and exam, licence dates, restrictions and renewal owner before accepting bookings.",
  ],
];
const employer = [
  [
    "Business identity",
    "Verify registration, address, authorised signatory, ownership and recruiter authority against independent evidence.",
  ],
  [
    "Safety review",
    "Review site risks, insurance, age suitability, safeguarding contact, supervision and complaints route.",
  ],
  [
    "Learning agreement",
    "Confirm programme fit, duties, hours, compensation, named supervisor, outcomes and assessment responsibilities.",
  ],
  [
    "Learner consent",
    "Check consent, any required guardian clearance, information sharing limits and withdrawal process before referral.",
  ],
  [
    "Placement monitoring",
    "Plan attendance checks, supervisor reviews, learner feedback, incident escalation and signed completion evidence.",
  ],
];
export default function ReviewTasks({
  organisations,
}: {
  organisations?: { id: string; name: string }[];
}) {
  const [open, show] = useState(false),
    [org, select] = useState(""),
    [route, choose] = useState(""),
    [stage, pick] = useState("");
  const steps = organisations ? employer : exams;
  const routes = organisations
    ? ["Apprenticeship", "Internship", "Work experience"]
    : ["AAT", "ACCA", "Other exam provider"];
  const ready =
    route && (!organisations || organisations.some((o) => o.id === org));
  const selected = steps.find(([name]) => name === stage);
  const field = "block min-h-11 w-full rounded-lg border bg-background px-2";
  const title = [route, stage, org].filter(Boolean).join(" · ");
  return (
    <section className="my-4 min-w-0 space-y-3 rounded-xl border bg-card p-4 text-sm">
      <button
        aria-expanded={open}
        onClick={() => show(!open)}
        className="min-h-11 text-left text-base font-bold text-primary underline underline-offset-4"
      >
        {organisations
          ? "Prepare employer and placement checks"
          : "Prepare a test centre application"}
      </button>
      {open && (
        <>
          <p>
            Assign a review and record the outcome using a restricted evidence
            reference only. Keep identity documents and personal data out of
            task text. Completing tasks grants no approval.
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            {organisations && (
              <label>
                Registered organisation
                <select
                  className={field}
                  value={org}
                  onChange={(e) => select(e.target.value)}
                >
                  <option value="">Choose employer</option>
                  {organisations.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              {organisations ? "Placement type" : "Exam provider"}
              <select
                className={field}
                value={route}
                onChange={(e) => choose(e.target.value)}
              >
                <option value="">Choose route</option>
                {routes.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
          </div>
          {!organisations && route && route !== routes[2] && (
            <a
              className="inline-flex min-h-11 items-center underline"
              href={
                route === "AAT"
                  ? "https://www.aat.org.uk/deliver/qualifications"
                  : "https://www.accaglobal.com/gb/en/learning-provider/computer-based-exam-cbe-centres/computer-based-exam-cbe-licence-fee.html"
              }
              target="_blank"
              rel="noreferrer"
            >
              {route} provider information ↗
            </a>
          )}
          {ready && (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {steps.map(([name, detail], i) => (
                <button
                  key={name}
                  className="rounded-xl border p-3 text-left hover:bg-accent aria-pressed:border-primary aria-pressed:bg-primary/5"
                  aria-pressed={stage === name}
                  onClick={() => pick(name)}
                >
                  <strong>
                    {i + 1}. {name}
                  </strong>
                  <span className="mt-1 block text-muted-foreground">
                    {detail}
                  </span>
                </button>
              ))}
            </div>
          )}
          {ready && selected && (
            <StaffTaskBoard
              key={title}
              workstream={{
                title,
                detail:
                  selected[1] +
                  " Record only a secure evidence reference and next review date.",
              }}
            />
          )}
        </>
      )}
    </section>
  );
}
