import FibrePlanner from "./FibrePlanner";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "@/lib/db";
const paths: Record<string, string[][]> = {
  student: [
    ["My notebook", "/student/learning-plan"],
    ["Join class", "/student/classroom"],
    ["Recordings", "/student/lesson-archive"],
    ["Materials", "/student/materials"],
    ["Technology", "/labs/tech"],
    ["Languages", "/labs/language"],
    ["Trading practice", "/student/trading-lab"],
    ["Coursework", "/student/assignments"],
    ["Results", "/student/grades"],
    ["Appeals", "/student/appeals"],
  ],
  lecturer: [
    ["Review notebooks", "/lecturer/learning-plans"],
    ["Prepare screen", "/classroom-screen"],
    ["Schedule", "/lecturer/class-scheduler"],
    ["Teach", "/lecturer/classroom"],
    ["Whiteboards", "/lecturer/whiteboards"],
    ["Run a lab", "/labs/teach"],
    ["Release lessons", "/lecturer/class-release"],
    ["Marking", "/lecturer/marking"],
  ],
  parent_guardian: [
    ["Shared progress", "/parent/learning"],
    ["Attendance", "/parent/attendance"],
    ["Schedule", "/parent/schedule"],
  ],
  centre_director: [
    ["Register devices", "/director/classroom-devices"],
    ["Facilities", "/security/facilities"],
    ["Microsoft setup", "/director/microsoft-education"],
    ["Cloud labs", "/director/cloud-lab-operations"],
    ["Tuition", "/director/tuition-progress"],
    ["Readiness", "/director/readiness"],
  ],
  superadmin: [
    ["Centre security", "/security/centre"],
    ["Facilities", "/security/facilities"],
    ["Teaching display", "/classroom-screen"],
    ["Tuition catalogue", "/director/tuition-academy"],
  ],
  iqa_officer: [
    ["Review assessments", "/qa/assessment-approval"],
    ["Compliance", "/compliance"],
  ],
  assessor: [["Assessment queue", "/assessor/queue"]],
};
const control =
  "inline-flex min-h-11 max-w-full items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm font-semibold hover:bg-accent disabled:opacity-50";
type Device = {
  id: string;
  tag: string;
  label: string;
  ready: boolean;
  loan: string | null;
  due: string | null;
  returned: string | null;
  borrower: string | null;
};
type View = {
  links: {
    link: string;
    observed_at: string;
    loss: number;
    latency_ms: number | null;
  }[];
  devices: Device[];
};
function Operations() {
  const [view, setView] = useState<View | null>(null),
    [busy, lock] = useState(false),
    [status, set] = useState(""),
    [filter, search] = useState("");
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => tick(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  async function act(action: string, d?: Device, form?: FormData) {
    if (busy) return;
    lock(true);
    set("Checking centre records…");
    try {
      if (d) {
        const result = await db.rpc("uni_campus", {
          p_action: action,
          p_asset: d.id,
          p_loan: d.loan,
          p_student: form?.get("learner") || null,
          p_due: form
            ? new Date(
                Date.now() + 3600000 * Number(form.get("hours")),
              ).toISOString()
            : null,
        });
        if (result.error || !result.data?.ok) throw Error();
      }
      const { data, error } = await db.rpc("uni_campus", { p_action: "view" });
      if (
        error ||
        !data ||
        !Array.isArray(data.devices) ||
        !Array.isArray(data.links)
      )
        throw Error();
      setView(data);
      tick(Date.now());
      set(
        (d ? "Recorded. " : "") +
          "Checked " +
          new Date().toLocaleTimeString() +
          " • refresh for latest readings",
      );
    } catch {
      setView(null);
      set(
        "Records unavailable or action unconfirmed. Refresh before retrying. Verify centre access and service setup.",
      );
    } finally {
      lock(false);
    }
  }
  return (
    <div className="mt-3 space-y-3 border-t pt-3">
      <button
        type="button"
        className={control}
        disabled={busy}
        onClick={() => act("view")}
      >
        {view ? "Refresh" : "Check connections and loans"}
      </button>{" "}
      <span role="status" className="text-sm">
        {status}
      </span>
      {view && (
        <>
          <h3 className="font-semibold">Carrier readings</h3>
          <p className="text-sm">
            These checks show probe response time and packet loss. Test upload
            and download separately before starting simultaneous classes.
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            {["StormFiber", "PTCL Flash Fiber", "LTE"].map((name) => {
              const sample = view.links.find((l) => l.link === name),
                age = sample ? now - Date.parse(sample.observed_at) : Infinity;
              return (
                <div
                  className="rounded-xl border bg-background p-3 text-sm"
                  key={name}
                >
                  <strong>{name}</strong>
                  <p>
                    {!sample
                      ? "No reading"
                      : !(age >= -30000 && age < 180000)
                        ? "Stale reading"
                        : sample.loss === 100
                          ? "No probe reply"
                          : (sample.latency_ms ?? "—") +
                            " ms · " +
                            sample.loss +
                            "% loss"}
                  </p>
                  {sample && (
                    <time>{new Date(sample.observed_at).toLocaleString()}</time>
                  )}
                </div>
              );
            })}
          </div>
          <FibrePlanner />
          <h3 className="font-semibold">Loan pool</h3>
          <p className="text-sm">
            {view.devices.filter((d) => d.ready && !d.loan).length} ready ·{" "}
            {view.devices.filter((d) => d.loan && !d.returned).length} issued ·{" "}
            {view.devices.filter((d) => d.returned).length} awaiting reset ·{" "}
            {
              view.devices.filter(
                (d) => d.due && !d.returned && Date.parse(d.due) < now,
              ).length
            }{" "}
            overdue
          </p>
          <p className="text-sm">
            Register loan computers and tablets with a LOAN- tag in Classroom
            devices. Verify the learner’s centre ID before issuing. Clear
            returned devices only after profile reset and accessory checks.
          </p>
          <label className="text-sm">
            Find asset{" "}
            <input
              className={control}
              value={filter}
              onChange={(e) => search(e.target.value)}
              placeholder="Tag or label"
            />
          </label>
          {!view.devices.length && <p>No loan devices registered.</p>}
          {view.devices
            .filter((d) =>
              (d.tag + " " + d.label)
                .toLowerCase()
                .includes(filter.trim().toLowerCase()),
            )
            .map((d) => (
              <div className="space-y-2 rounded-lg border p-3" key={d.id}>
                <strong>
                  {d.tag} · {d.label}
                </strong>
                {d.loan ? (
                  <div className="flex flex-wrap items-center gap-3">
                    {d.borrower} ·{" "}
                    {d.returned
                      ? "Awaiting reset"
                      : (Date.parse(d.due!) < now ? "Overdue " : "Due ") +
                        new Date(d.due!).toLocaleString()}
                    <button
                      type="button"
                      className={control}
                      disabled={busy}
                      onClick={() => {
                        if (
                          confirm(
                            d.returned
                              ? "Confirm profile wiped, sessions revoked and accessories checked?"
                              : "Confirm physical return?",
                          )
                        )
                          void act(d.returned ? "clear" : "return", d);
                      }}
                    >
                      {d.returned ? "Confirm reset" : "Record return"}
                    </button>
                  </div>
                ) : !d.ready ? (
                  <p>Inspection needed</p>
                ) : (
                  <form
                    className="flex flex-wrap gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (
                        confirm("Issue " + d.tag + " to the verified learner?")
                      )
                        void act("issue", d, new FormData(e.currentTarget));
                    }}
                  >
                    <input
                      required
                      className={control}
                      aria-label="Learner account UUID"
                      placeholder="Learner account UUID"
                      name="learner"
                      pattern="[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}"
                    />
                    <select
                      className={control}
                      name="hours"
                      aria-label="Loan duration"
                    >
                      {[1, 2, 3, 4, 6, 8].map((h) => (
                        <option key={h} value={h}>
                          {h} h
                        </option>
                      ))}
                    </select>
                    <button className={control} disabled={busy}>
                      Issue device
                    </button>
                  </form>
                )}
              </div>
            ))}
        </>
      )}
    </div>
  );
}
export default function CampusDesk({ role }: { role: string }) {
  const links = paths[role];
  if (!links) return null;
  return (
    <section
      aria-label="Campus shortcuts"
      className="mb-5 min-w-0 rounded-2xl border bg-card p-3 sm:p-4"
    >
      <h2 className="mb-3 font-bold">
        {role === "student"
          ? "Study and practise"
          : role === "lecturer"
            ? "Teach and review"
            : "Campus services"}
      </h2>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {links.map(([title, path]) => (
          <Link key={path} to={path} className={control}>
            {title}
          </Link>
        ))}
      </div>
      {role === "centre_director" && <Operations />}
    </section>
  );
}
