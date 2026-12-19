import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  GraduationCap,
  Laptop,
  School,
  BookOpen,
  UsersRound,
} from "lucide-react";
import PublicNav from "@/components/PublicNav";
import PublicFooter from "@/components/PublicFooter";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { db } from "@/lib/db";
import {
  feeOptions,
  feeProgrammes,
  formatPkr,
  type FeeProgramme,
} from "@/lib/januaryFees";
import "./planning.css";

const modes = { centre: "Jhelum", online: "Online", hybrid: "Hybrid" };
type Mode = keyof typeof modes;
const formats = [School, Laptop, UsersRound];
const tracks: Record<string, string> = {
  pk9: "class-9",
  pk10: "class-10",
  pk11: "class-11",
  pk12: "class-12",
  intl9: "o-levels",
  intl10: "igcse",
  intl11: "as-levels",
  intl12: "a-levels",
};
const courses = Object.values(feeOptions).flat();
const date = (s: string) =>
  new Date(s).toLocaleString("en-GB", {
    timeZone: "Asia/Karachi",
    dateStyle: "medium",
    timeStyle: "short",
  });
type Slot = { id: string; available: number; starts: string };
type RequestRow = {
  id: string;
  kind: string;
  nickname: string;
  learner: string;
  course: string;
  mode: Mode;
  preference: string;
  state: string;
  email: string | null;
  submitted: string;
};
type Result = {
  items: RequestRow[];
  learners: { id: string; name: string }[];
  requests: number;
  candidates: number;
};
type Member = NonNullable<ReturnType<typeof useAuth>["user"]>;
function usePlanner(user?: Member) {
  const [data, set] = useState<Result>(),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [notice, say] = useState(""),
    [offset, page] = useState(0);
  const lock = useRef(false);
  async function run(
    action = "list",
    payload: Record<string, unknown> = {},
    start = offset,
  ) {
    if (!user || lock.current) return false;
    lock.current = true;
    wait(true);
    fail("");
    say("");
    try {
      const { data: d, error: e } = await db.rpc("january_planner", {
        p_role: user.role,
        p_action: action,
        p: { ...payload, offset: start },
      });
      if (
        e ||
        !d ||
        (user.role === "superadmin"
          ? ![d.requests, d.candidates].every(Number.isSafeInteger)
          : d.account !== user.id ||
            d.tenant !== user.tenantId ||
            !Array.isArray(d.items) ||
            (isFamily(user) && !Array.isArray(d.learners)))
      )
        throw Error(e?.code);
      set(d);
      page(start);
      say(
        (
          {
            request: "Request sent for review. No place has been reserved.",
            withdraw: "Request withdrawn.",
            add: "Learner added. Select their name before sending a request.",
            update: "Status updated.",
          } as Record<string, string>
        )[action] || "",
      );
      return true;
    } catch (e) {
      set(undefined);
      fail(
        e instanceof Error && e.message === "23505"
          ? "That nickname or open course request already exists. Reload your list before trying again."
          : "We could not verify the list or save. Check your connection and account, then reload before retrying.",
      );
      return false;
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  useEffect(() => {
    if (user) void run();
  }, [user?.id, user?.tenantId, user?.role]);
  const status = (
    <>
      {busy && <p role="status">Checking records…</p>}
      {error && (
        <div role="alert">
          {error}{" "}
          <Button variant="outline" onClick={() => void run()}>
            Reload list
          </Button>
        </div>
      )}
      {notice && (
        <p role="status" className="font-semibold">
          {notice}
        </p>
      )}
    </>
  );
  return { data, run, busy, status, offset };
}
const isFamily = (u: Member) => ["student", "parent_guardian"].includes(u.role);
function Times({
  track,
  mode,
  pick,
}: {
  track?: string;
  mode: Mode;
  pick: (s: string) => void;
}) {
  const [rows, set] = useState<Slot[] | null>(),
    [refresh, reload] = useState(0);
  useEffect(() => {
    if (!track || mode === "hybrid") return;
    let current = true;
    set(undefined);
    async function read() {
      try {
        const { error, data } = await db.rpc("school_trial_times", {
          p_track: track,
          p_delivery: mode,
        });
        if (
          error ||
          !Array.isArray(data) ||
          data.some(
            (s) =>
              !s ||
              !Number.isInteger(s.available) ||
              s.available < 0 ||
              s.available > 20 ||
              !Number.isFinite(Date.parse(s.starts)),
          )
        )
          throw Error();
        if (current) set(data.filter((s) => Date.parse(s.starts) > Date.now()));
      } catch {
        if (current) set(null);
      }
    }
    void read();
    return () => {
      current = false;
    };
  }, [track, mode, refresh]);
  return (
    <section className="space-y-3 border-t pt-5">
      <h3 className="flex items-center gap-2 font-bold">
        <CalendarDays size={20} />
        Trial timetable · PKT
      </h3>
      <div aria-live="polite">
        {!track || mode === "hybrid" ? (
          "Admissions will confirm times and capacity for this option."
        ) : rows === null ? (
          "Timetable unavailable. Capacity is unknown."
        ) : !rows ? (
          "Checking published times…"
        ) : !rows.length ? (
          "No upcoming times published. You can suggest a time."
        ) : (
          <ul className="max-h-64 space-y-2 overflow-auto">
            {rows.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted p-3"
              >
                <span>
                  {date(s.starts)} ·{" "}
                  {s.available ? s.available + " places shown" : "Full"}
                </span>
                <Button
                  variant="outline"
                  disabled={!s.available}
                  onClick={() => pick(date(s.starts) + " PKT")}
                >
                  Use as preference
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {track && mode !== "hybrid" && rows !== undefined && (
        <button
          className="min-h-11 text-sm underline"
          onClick={() => reload((x) => x + 1)}
        >
          Refresh times
        </button>
      )}
    </section>
  );
}
const following: Record<string, string> = {
  Requested: "Reviewing",
  Reviewing: "Contacted",
  Contacted: "Closed",
};
function RecordLine({
  row,
  staff = false,
  run,
  busy,
}: { row: RequestRow; staff?: boolean } & Pick<
  ReturnType<typeof usePlanner>,
  "run" | "busy"
>) {
  const next = following[row.state];
  return (
    <article className="space-y-2 border-t py-4">
      <div className="flex flex-wrap justify-between gap-2">
        <strong>
          {row.nickname} ·{" "}
          {courses.find((c) => c.id === row.course)?.label || row.course}
        </strong>
        <span className="rounded-lg bg-muted px-2 py-1 text-sm">
          {row.state}
        </span>
      </div>
      <p>
        {row.kind} · {modes[row.mode]} · {row.preference}
      </p>
      <p className="text-sm text-muted-foreground">
        Requested {date(row.submitted)} PKT
      </p>
      {staff && row.email && (
        <a
          className="block py-2 underline"
          href={"mailto:" + encodeURIComponent(row.email).replace("%40", "@")}
        >
          {row.email}
        </a>
      )}
      {next && (
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => {
            if (staff)
              void run("update", { id: row.id, before: row.state, next });
            else if (
              window.confirm("Withdraw this request for " + row.nickname + "?")
            )
              void run("withdraw", { id: row.id });
          }}
        >
          {staff ? "Mark " + next : "Withdraw request"}
        </Button>
      )}
    </article>
  );
}
function Family({ member, signedIn }: { member?: Member; signedIn: boolean }) {
  const [group, category] = useState<FeeProgramme>("tuition"),
    [course, choose] = useState("pk9"),
    [mode, format] = useState<Mode>("centre"),
    [kind, intent] = useState("Trial"),
    [preference, pick] = useState(""),
    [learner, select] = useState(""),
    [name, rename] = useState(""),
    [consent, agree] = useState(false);
  const { data, run, busy, status } = usePlanner(member);
  const option = feeOptions[group].find((x) => x.id === course)!;
  const child = data?.learners.find((l) => l.id === learner);
  function reset() {
    pick("");
    agree(false);
  }
  return (
    <>
      <PublicNav />
      <main
        id="main-content"
        className="jan mx-auto max-w-6xl space-y-6 px-4 py-6 md:px-8 md:py-10"
      >
        <header className="jan-cover relative overflow-hidden rounded-3xl bg-[#102f55] p-6 text-white sm:p-10">
          <div className="relative z-10 max-w-xl">
            <p className="mb-3 flex items-center gap-2 text-sm font-bold tracking-widest text-[#a7ead8]">
              <GraduationCap /> JANUARY 2027
            </p>
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Plan your learning
            </h1>
            <p className="mt-3 max-w-md leading-relaxed">
              Compare proposed fees and request a trial for each learner.
              Admissions will confirm timing and cost before enrolment.
            </p>
          </div>
          <svg
            aria-hidden="true"
            viewBox="0 0 300 180"
            className="absolute right-10 top-1/2 hidden w-72 -translate-y-1/2 lg:block"
          >
            <circle cx="160" cy="91" r="85" fill="#184365" />
            <g fill="none" stroke="#70d5b9" strokeWidth="2">
              <ellipse
                cx="160"
                cy="90"
                rx="144"
                ry="48"
                transform="rotate(-22 160 90)"
              />
              <circle cx="46" cy="142" r="6" fill="#f6cf79" />
            </g>
            <path fill="#91e4cb" d="M91 81l69 21 70-21v36l-70 23-69-23z" />
            <path fill="#f9f7e9" d="M49 66l111-35 111 35-111 35z" />
            <path
              d="M159 65l82 25v45"
              fill="none"
              stroke="#edb65a"
              strokeWidth="5"
            />
            <circle cx="241" cy="137" r="6" fill="#edb65a" />
          </svg>
        </header>
        <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
          <section className="jan-panel space-y-5">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <BookOpen size={22} /> Courses & fees
            </h2>
            <label>
              Programme
              <select
                value={group}
                onChange={(e) => {
                  const g = e.target.value as FeeProgramme;
                  category(g);
                  choose(feeOptions[g][0].id);
                  reset();
                }}
              >
                {feeProgrammes.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Course or level
              <select
                value={course}
                onChange={(e) => {
                  choose(e.target.value);
                  reset();
                }}
              >
                {feeOptions[group].map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <fieldset>
              <legend className="mb-2 font-bold">Study format</legend>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(modes) as Mode[]).map((m, i) => {
                  const Icon = formats[i];
                  return (
                    <button
                      type="button"
                      key={m}
                      aria-pressed={mode === m}
                      className="jan-mode"
                      onClick={() => {
                        format(m);
                        reset();
                      }}
                    >
                      <Icon size={23} />
                      <b>{modes[m]}</b>
                      <span>
                        {m === "hybrid" ? "Ask us" : formatPkr(option[m])}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <div className="rounded-xl bg-muted p-4">
              <b>
                {mode === "hybrid"
                  ? "Hybrid fees need confirmation"
                  : formatPkr(option[mode]) + " / " + option.unit}
              </b>
              <p className="mt-1 text-sm">
                {mode === "centre"
                  ? "Attend in person at the Jhelum centre."
                  : mode === "online"
                    ? "Join remotely from Pakistan."
                    : "Combine Jhelum classes with online learning, subject to course approval."}{" "}
                {option.availability}
              </p>
            </div>
            <Times
              key={course + mode}
              mode={mode}
              track={tracks[course]}
              pick={(s) => {
                intent("Trial");
                pick(s);
                agree(false);
              }}
            />
            <a href="/fees" className="inline-block underline">
              Full January fee guide
            </a>
          </section>
          <aside className="jan-panel space-y-4">
            <h2 className="text-xl font-bold">Admissions &amp; trials</h2>
            <label>
              What would you like to do?
              <select
                value={kind}
                onChange={(e) => {
                  intent(e.target.value);
                  reset();
                }}
              >
                <option value="Trial">Request a trial</option>
                <option value="Admissions">Ask about admission</option>
              </select>
            </label>
            {!child && preference && (
              <p role="status">Preferred time · {preference}</p>
            )}
            <p className="text-sm">
              A request won’t hold a seat or take payment.
            </p>
            {status}
            {!member ? (
              signedIn ? (
                <p>
                  Switch to your verified parent or student role to manage
                  requests.
                </p>
              ) : (
                <div className="space-y-4">
                  <p>
                    Sign in to keep each learner’s choices and follow-up
                    separate.
                  </p>
                  <Button asChild>
                    <Link to="/login">Sign in</Link>
                  </Button>{" "}
                  <Link className="underline" to="/register">
                    Create an account
                  </Link>
                </div>
              )
            ) : (
              data && (
                <>
                  {(!data.learners.length ||
                    member.role === "parent_guardian") && (
                    <form
                      className="space-y-2"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (await run("add", { name: name.trim() })) {
                          rename("");
                          select("");
                          if (learner) reset();
                        }
                      }}
                    >
                      <label>
                        Learner nickname
                        <input
                          required
                          maxLength={36}
                          pattern=".*\S.*"
                          value={name}
                          onChange={(e) => rename(e.target.value)}
                          placeholder="e.g. Ali"
                        />
                      </label>
                      <p className="text-sm">
                        Use a nickname only. This creates a planning profile
                        with no access to school records.
                      </p>
                      <Button variant="outline" disabled={busy || !name.trim()}>
                        Add learner
                      </Button>
                    </form>
                  )}
                  {!!data.learners.length && (
                    <label>
                      Planning for
                      <select
                        value={learner}
                        onChange={(e) => {
                          select(e.target.value);
                          if (learner) reset();
                        }}
                      >
                        <option value="">Choose a learner</option>
                        {data.learners.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {child && (
                    <form
                      className="space-y-4"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (
                          await run("request", {
                            learner,
                            kind,
                            course,
                            mode,
                            preference,
                            consent,
                          })
                        )
                          reset();
                      }}
                    >
                      <label>
                        {kind === "Trial"
                          ? "Preferred day and time (PKT)"
                          : "Question for admissions (omit personal details)"}
                        <input
                          required
                          minLength={2}
                          maxLength={140}
                          placeholder={
                            kind === "Trial"
                              ? "e.g. Monday after 4 pm"
                              : "e.g. Which entry qualifications do I need?"
                          }
                          value={preference}
                          onChange={(e) => {
                            pick(e.target.value);
                            agree(false);
                          }}
                        />
                      </label>
                      <p className="font-bold">
                        {child.name} · {option.label} · {modes[mode]}
                      </p>
                      <label className="flex gap-3 text-sm">
                        <input
                          required
                          type="checkbox"
                          checked={consent}
                          onChange={(e) => agree(e.target.checked)}
                        />
                        <span>
                          I’m authorised to make this request. Admissions may
                          store these details and contact me at my account email
                          about it.
                        </span>
                      </label>
                      <Link
                        to="/privacy"
                        target="_blank"
                        rel="noreferrer"
                        className="block text-sm underline"
                      >
                        Privacy notice (new tab)
                      </Link>
                      <Button
                        disabled={
                          busy || !consent || preference.trim().length < 2
                        }
                        className="w-full"
                      >
                        {kind === "Trial"
                          ? "Send trial request"
                          : "Send admissions enquiry"}
                      </Button>
                    </form>
                  )}
                  {child && (
                    <section>
                      <h3 className="mb-3 font-bold">
                        Requests for {child.name}
                      </h3>
                      {!data.items.some((r) => r.learner === learner) && (
                        <p>No requests yet.</p>
                      )}
                      {data.items
                        .filter((r) => r.learner === learner)
                        .map((row) => (
                          <RecordLine key={row.id} {...{ row, run, busy }} />
                        ))}
                    </section>
                  )}
                </>
              )
            )}
          </aside>
        </div>
        <section className="jan-panel flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-bold">Interested in teaching?</h2>
            <p>Apply for Jhelum, online or hybrid teaching.</p>
          </div>
          <Button variant="outline" asChild>
            <Link to="/january/tutor">Start a tutor application</Link>
          </Button>
        </section>
      </main>
      <PublicFooter />
    </>
  );
}
function Team({ user }: { user: Member }) {
  const { data, busy, status, run, offset } = usePlanner(user);
  const owner = user.role === "superadmin";
  return (
    <DashboardLayout
      title={
        owner ? "January planning overview" : "Admissions and trial requests"
      }
    >
      <div className="jan mx-auto max-w-3xl space-y-4">
        <p>
          January 2027 · Planning only. Availability, fees and payments require
          separate approval.
        </p>
        {user.role === "centre_director" && (
          <Button asChild>
            <Link to="/office/recruitment">Review tutor matches</Link>
          </Button>
        )}
        {status}
        {data &&
          (owner ? (
            <div className="jan-panel space-y-3">
              <p>{data.requests} family requests awaiting review</p>
              <p>{data.candidates} new tutor applications across all intakes</p>
              <Link className="underline" to="/landlord/readiness">
                Review launch readiness
              </Link>
            </div>
          ) : (
            <div className="jan-panel">
              {!data.items.length && <p>No requests on this page.</p>}
              {data.items.slice(0, 30).map((row) => (
                <RecordLine staff key={row.id} {...{ row, busy, run }} />
              ))}
              <div className="flex gap-3">
                <Button
                  disabled={busy || !offset}
                  onClick={() => void run("list", {}, offset - 30)}
                >
                  Previous
                </Button>
                <Button
                  disabled={busy || data.items.length < 31}
                  onClick={() => void run("list", {}, offset + 30)}
                >
                  Next
                </Button>
              </div>
            </div>
          ))}
      </div>
    </DashboardLayout>
  );
}
export default function January({ staff = false }: { staff?: boolean }) {
  const { user, loading } = useAuth();
  if (loading) return <p role="status">Checking account…</p>;
  const verified =
    user &&
    user.roles?.includes(user.role) &&
    (user.tenantId || user.role === "superadmin")
      ? user
      : undefined;
  const key = JSON.stringify([
    user?.id,
    user?.tenantId,
    user?.role,
    verified?.roles,
  ]);
  if (staff)
    return verified &&
      ["centre_director", "admissions_admin", "superadmin"].includes(
        verified.role,
      ) ? (
      <Team key={key} user={verified} />
    ) : (
      <p role="alert">Verified staff access required.</p>
    );
  return (
    <Family
      key={key}
      member={verified && isFamily(verified) ? verified : undefined}
      signedIn={!!user}
    />
  );
}
