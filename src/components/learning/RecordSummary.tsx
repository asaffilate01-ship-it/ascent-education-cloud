import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import type { Evidence } from "@/lib/learning/moduleHistory";
import { summariseRecord } from "@/lib/learning/recordSummary";
import { activeRoleVerified } from "@/lib/roleMembership";

export default function RecordSummary({
  events,
  moduleId,
  learner,
}: {
  events: Evidence[];
  moduleId: string;
  learner: string;
}) {
  const { user } = useAuth();
  const [from, start] = useState(""),
    [until, end] = useState("");
  if (!user || !activeRoleVerified(user)) return null;
  const student = user.role === "student" && user.id === learner,
    lecturer = user.role === "lecturer";
  const lead = ["centre_director", "programme_leader"].includes(user.role);
  if (!student && !lecturer && !lead) return null;
  const counts = summariseRecord(events, from, until);
  const query = "?module=" + encodeURIComponent(moduleId);
  const link =
    "inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4";
  return (
    <section
      className="space-y-3 rounded-xl border bg-muted/20 p-3"
      aria-label="Activity summary"
    >
      <h3 className="font-bold">Activity summary</h3>
      <div className="flex flex-wrap gap-2">
        <label className="min-w-0 max-w-full flex-1 basis-48">
          From
          <input
            type="date"
            className="block w-full min-w-0 min-h-11 max-w-full rounded-lg border bg-background px-2"
            value={from}
            onChange={(e) => start(e.target.value)}
          />
        </label>
        <label className="min-w-0 max-w-full flex-1 basis-48">
          Through
          <input
            type="date"
            className="block w-full min-w-0 min-h-11 max-w-full rounded-lg border bg-background px-2"
            value={until}
            onChange={(e) => end(e.target.value)}
          />
        </label>
        {(from || until) && (
          <button
            type="button"
            className={link}
            onClick={() => {
              start("");
              end("");
            }}
          >
            All dates
          </button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Dates use Pakistan time and filter the summary only. The record below
        retains the full visible history.
      </p>
      {!counts ? (
        <p role="alert">
          Check the date range and record dates before using this summary.
        </p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {Object.entries(counts).map(([label, n]) => (
              <div key={label} className="rounded-lg border bg-card p-3">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-xl font-semibold">{n}</dd>
              </div>
            ))}
          </dl>
          {counts.Absent > 0 && (
            <p>
              {student
                ? "Check recorded absences with your tutor and agree what to catch up on."
                : "Check the absence records and any pending corrections before arranging support."}
            </p>
          )}
          {counts["Earlier revisions"] > 0 && (
            <p>
              Earlier lesson records are separate from completion of the current
              version.
            </p>
          )}
        </>
      )}
      <nav
        className="flex flex-wrap gap-x-4"
        aria-label="Follow up module activity"
      >
        {student && (
          <>
            <Link className={link} to={"/student/learning-plan" + query}>
              My learning plan
            </Link>
            <Link className={link} to="/student/attendance">
              Check attendance
            </Link>
            <Link className={link} to={"/student/grades" + query}>
              Released feedback
            </Link>
          </>
        )}
        {lecturer && (
          <>
            <Link className={link} to={"/lecturer/learning-plans" + query}>
              Plan catch-up work
            </Link>
            <Link className={link} to={"/lecturer/attendance" + query}>
              Open register
            </Link>
          </>
        )}
        {lead && (
          <Link className={link} to="/director/attendance-corrections">
            Review corrections
          </Link>
        )}
        {lead && (
          <Link
            className={link}
            to="/case-files"
            state={{
              caseRecord: {
                kind: "student",
                record: learner,
                title: "Learner support review",
              },
            }}
          >
            Open learner case
          </Link>
        )}
      </nav>
    </section>
  );
}
