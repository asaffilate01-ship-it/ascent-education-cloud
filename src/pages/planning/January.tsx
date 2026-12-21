import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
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
  accaPapers,
  feeGuideSearchParams,
  readFeeGuideSelection,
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
        e instanceof Error && ["PGRST202","42883"].includes(e.message)
          ? "The January request service is unavailable. You can still compare courses and fees. Contact admissions for help."
          : e instanceof Error && e.message === "23505"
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
        <span
          className="rounded-lg bg-muted px-2 py-1 text-sm font-semibold"
          data-stage={row.state}
        >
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
          href={
            "mailto:" +
            encodeURIComponent(row.email).replace("%40", "@") +
            "?subject=" +
            encodeURIComponent(
              "UniPathway · January " + row.kind.toLowerCase() + " request",
            )
          }
        >
          {row.email}
        </a>
      )}
      {next && (
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => {
            if (staff) {
              if (
                window.confirm(
                  (next === "Contacted"
                    ? "Confirm you have contacted the family of "
                    : next === "Closed"
                      ? "Close this request for "
                      : "Start reviewing the request for ") +
                    row.nickname +
                    "? This changes the status only. No email will be sent.",
                )
              )
                void run("update", { id: row.id, before: row.state, next });
            } else if (
              window.confirm("Withdraw this request for " + row.nickname + "?")
            )
              void run("withdraw", { id: row.id });
          }}
        >
          {staff
            ? next === "Reviewing"
              ? "Start review"
              : next === "Contacted"
                ? "Mark as contacted"
                : "Close request"
            : "Withdraw request"}
        </Button>
      )}
    </article>
  );
}
function Family({ member, signedIn }: { member?: Member; signedIn: boolean }) {
  const [params] = useSearchParams();
  const initial = readFeeGuideSelection(params);
  const [group, category] = useState<FeeProgramme>(initial.programme),
    [course, choose] = useState(initial.optionId),
    [mode, format] = useState<Mode>(
      params.get("mode") === "hybrid"
        ? "hybrid"
        : params.get("mode") === "online"
          ? "online"
          : "centre",
    ),
    [paper, setPaper] = useState(initial.paperCode),
    [kind, intent] = useState(
      params.get("request") === "Admissions" ? "Admissions" : "Trial",
    ),
    [preference, pick] = useState(""),
    [learner, select] = useState(""),
    [name, rename] = useState(""),
    [consent, agree] = useState(false);
  const { data, run, busy, status } = usePlanner(member);
  const option = feeOptions[group].find((x) => x.id === course)!;
  const child = data?.learners.find((l) => l.id === learner);
  const active =
    data?.items.filter((r) => Object.hasOwn(following, r.state)) ?? [];
  const duplicate = active.find(
    (r) => r.learner === learner && r.course === course && r.kind === kind,
  );
  const guide = feeGuideSearchParams(new URLSearchParams(), {
    programme: group,
    optionId: course,
    mode: mode === "hybrid" ? "centre" : mode,
    paperCode: paper,
  });
  const login = new URLSearchParams(guide);
  login.set("continue", "january");
  login.set("mode", mode);
  login.set("request", kind);
  const prefix = paper ? paper + " · " : "";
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
        <nav aria-label="Planner sections" className="jan-jump">
          <a href="#course-options">Courses &amp; fees</a>
          <a href="#family-request">Make a request</a>
          {data && (
            <a href="#family-history">My requests ({active.length} open)</a>
          )}
          <Link to="/january/tutor">Teach with us</Link>
        </nav>
        <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
          <section
            id="course-options"
            tabIndex={-1}
            className="jan-panel space-y-5"
          >
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <BookOpen size={22} /> Courses & fees
            </h2>
            <label>
              Programme
              <select
                value={group}
                onChange={(e) => {
                  const g = e.target.value as FeeProgramme;
                  setPaper("");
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
                  setPaper("");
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
            {group === "acca" && (
              <label>
                ACCA paper (optional)
                <select
                  value={paper}
                  onChange={(e) => {
                    setPaper(e.target.value);
                    reset();
                  }}
                >
                  <option value="">Discuss with admissions</option>
                  {accaPapers
                    .filter((p) => p.band === course)
                    .map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.code} · {p.label}
                      </option>
                    ))}
                </select>
              </label>
            )}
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
                        if (mode === m) return;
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
            <Link
              to={"/fees?" + guide.toString()}
              className="inline-flex min-h-11 items-center underline"
            >
              {mode === "hybrid"
                ? "Compare the in-class fee for this course"
                : "Full January fee guide"}
            </Link>
          </section>
          <aside
            id="family-request"
            tabIndex={-1}
            className="jan-panel space-y-4"
          >
            <h2 className="text-xl font-bold">Admissions &amp; trials</h2>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/50 px-4 py-2">
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">Your selection</p>
                <p className="font-semibold">{option.label} · {modes[mode]}</p>
                {paper && <p className="text-sm">ACCA · {paper}</p>}
                <p className="text-sm">{mode==="hybrid"?"Ask admissions to confirm the fee":formatPkr(option[mode])+" / "+option.unit+" (proposed)"}</p>
              </div>
              <a href="#course-options" className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">Change course or format</a>
            </div>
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
                  <p className="text-sm text-muted-foreground">
                    Your course and format will carry over when you sign in as a
                    parent or student. Choose a time again after signing in.
                  </p>
                  <Button asChild>
                    <Link to={"/login?" + login.toString()}>
                      Sign in to continue
                    </Link>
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
                  {child && duplicate && (
                    <div
                      role="status"
                      className="rounded-xl border bg-muted p-4"
                    >
                      <strong>
                        {child.name} already has an open{" "}
                        {kind === "Trial"
                          ? "trial request"
                          : "admissions enquiry"}{" "}
                        for this course.
                      </strong>
                      <p className="my-2">
                        {modes[duplicate.mode]} · {duplicate.preference} ·{" "}
                        {duplicate.state}
                      </p>
                      <a href="#family-history" className="underline">
                        Review or withdraw this request
                      </a>
                    </div>
                  )}
                  {child && !duplicate && (
                    <form
                      className="space-y-4"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (
                          !consent ||
                          !child ||
                          busy ||
                          preference.trim().length < 2
                        )
                          return;
                        if (
                          await run("request", {
                            learner,
                            kind,
                            course,
                            mode,
                            preference: prefix + preference.trim(),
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
                          maxLength={140 - prefix.length}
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
                        {child.name} · {prefix}
                        {option.label} · {modes[mode]}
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
                </>
              )
            )}
          </aside>
        </div>
        {data && (
          <section
            id="family-history"
            tabIndex={-1}
            className="jan-panel space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold">My requests</h2>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => void run()}
              >
                Refresh requests
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              Admissions will follow up by email. Withdrawing a request closes
              it for this learner only.
            </p>
            {!data.learners.length && <p>Add a learner to start a request.</p>}
            <div className="grid gap-4 md:grid-cols-2">
              {data.learners.map((l) => {
                const rows = data.items.filter((r) => r.learner === l.id);
                const pending = rows.filter((r) =>
                  Object.hasOwn(following, r.state),
                );
                const past = rows.filter(
                  (r) => !Object.hasOwn(following, r.state),
                );
                return (
                  <article
                    key={l.id}
                    className="min-w-0 rounded-2xl border p-4"
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-bold">
                        {l.name} · {pending.length} open
                      </h3>
                      <button
                        className="min-h-11 text-sm font-semibold underline"
                        disabled={busy}
                        onClick={() => {
                          if (learner !== l.id) {
                            select(l.id);
                            if (learner) reset();
                          }
                          document.getElementById("family-request")?.focus();
                        }}
                      >
                        Plan for {l.name}
                      </button>
                    </div>
                    {!rows.length && <p>No requests yet.</p>}
                    {pending.map((row) => (
                      <RecordLine key={row.id} {...{ row, run, busy }} />
                    ))}
                    {!!past.length && (
                      <details>
                        <summary className="cursor-pointer py-3 text-sm font-semibold">
                          Closed and withdrawn ({past.length})
                        </summary>
                        {past.map((row) => (
                          <RecordLine key={row.id} {...{ row, run, busy }} />
                        ))}
                      </details>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        )}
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
  const [query, search] = useState(""),
    [stage, filter] = useState(""),
    [kind, scope] = useState(""),
    [delivery, format] = useState("");
  const page = data?.items?.slice(0, 30) ?? [];
  const matching = page.filter(
    (row) =>
      (!stage || stage === row.state) &&
      (!kind || kind === row.kind) &&
      (!delivery || delivery === row.mode) &&
      [
        row.nickname,
        row.email,
        row.preference,
        courses.find((c) => c.id === row.course)?.label,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const reset = () => {
    search("");
    filter("");
    scope("");
    format("");
  };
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
        <nav aria-label="Related work" className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link
              to={
                owner
                  ? "/landlord"
                  : user.role === "centre_director"
                    ? "/director/admissions"
                    : "/admissions"
              }
            >
              {owner ? "Platform overview" : "Admissions pipeline"}
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/january">Family planner</Link>
          </Button>
          {!owner && <Button variant="outline" asChild><Link to="/case-files?view=tasks">Assigned follow-ups</Link></Button>}
          {user.role === "centre_director" && (
            <Button asChild>
              <Link to="/office/recruitment">Review tutor matches</Link>
            </Button>
          )}
          <Button disabled={busy} variant="outline" onClick={() => void run()}>
            Refresh
          </Button>
        </nav>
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
              <div className="space-y-4 pb-4">
                <h2 className="font-bold text-xl">
                  Family requests · Page {offset / 30 + 1}
                </h2>
                <label>
                  Search this page
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                    placeholder="Learner, email, course or preference"
                    maxLength={140}
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-3">
                  <label>
                    Status
                    <select
                      value={stage}
                      onChange={(e) => filter(e.target.value)}
                    >
                      <option value="">All statuses</option>
                      {[...Object.keys(following), "Closed", "Withdrawn"].map(
                        (x) => (
                          <option key={x}>{x}</option>
                        ),
                      )}
                    </select>
                  </label>
                  <label>
                    Request type
                    <select
                      value={kind}
                      onChange={(e) => scope(e.target.value)}
                    >
                      <option value="">All types</option>
                      <option>Trial</option>
                      <option>Admissions</option>
                    </select>
                  </label>
                  <label>
                    Format
                    <select
                      value={delivery}
                      onChange={(e) => format(e.target.value)}
                    >
                      <option value="">All formats</option>
                      {Object.entries(modes).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p role="status">
                    {matching.length} of {page.length} shown on this page
                  </p>
                  <Button variant="outline" onClick={reset}>
                    Clear filters
                  </Button>
                </div>
                {!matching.length && (
                  <p>
                    {page.length
                      ? "No matches on this page. Change filters or check another page."
                      : "No requests on this page."}
                  </p>
                )}
              </div>
              {matching.map((row) => (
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
