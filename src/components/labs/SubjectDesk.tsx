import {
  useEffect,
  useState,
  createContext,
  useContext,
  type ReactNode,
} from "react";
import { Link } from "react-router-dom";
import {
  Headphones,
  Code2,
  ArrowUpRight,
  Monitor,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { db } from "@/lib/db";
import {
  subjects,
  teachingRoles,
  parseSubjects,
} from "@/lib/labs/subjectAccess";
import type { LabKind } from "@/lib/labs/labScope";
type Result = {
  key: string;
  allowed: LabKind[];
  status: "checking" | "failed" | "ready";
};
const empty: Result = { key: "", allowed: [], status: "checking" };
const Access = createContext<Result>(empty);
export const useSubjects = () => useContext(Access);
export function useCheckSubjects(navigationOnly = false) {
  const { user } = useAuth();
  const [result, set] = useState<Result>(empty);
  const role = user?.role || "",
    id = user?.id || "",
    centre = user?.tenantId || "";
  const eligible =
    !!user &&
    !!id &&
    !!centre &&
    user.roles?.includes(user.role) &&
    (role === "student" || teachingRoles.includes(role));
  const key = JSON.stringify([id, centre, role, eligible]);
  useEffect(() => {
    if (!eligible) return;
    let current = true,
      sequence = 0;
    async function check() {
      const request = ++sequence;
      try {
        // Both dashboard discovery and direct entry use read-only checks.
        // The database verifies the JWT, current centre and exact role.
        const checks = await Promise.all(
          subjects.map((k) =>
            supabase.rpc(
              "uni_lab_allowed",
              { k, persona_filter: role, teaching: role !== "student" },
              { get: true },
            ),
          ),
        );
        if (checks.some((x) => x.error || typeof x.data !== "boolean"))
          throw Error();
        let allowed = subjects.filter((_, i) => checks[i].data === true);
        if (!navigationOnly && allowed.length) {
          const { data: auth, error: sessionError } =
            await supabase.auth.getSession();
          if (sessionError || auth.session?.user.id !== id) throw Error();
          const { data: profile, error } = await supabase
            .from("profiles")
            .select("user_id,tenant_id")
            .eq("user_id", id)
            .eq("tenant_id", centre)
            .single();
          if (error || !profile) throw Error();
          allowed = parseSubjects(
            {
              member: profile.user_id,
              centre: profile.tenant_id,
              role,
              ...Object.fromEntries(
                subjects.map((k, i) => [k, checks[i].data]),
              ),
            },
            id,
            centre,
            role,
          );
        }
        if (current && sequence === request)
          set({ key, allowed, status: "ready" });
      } catch {
        if (current && sequence === request)
          set({ key, allowed: [], status: "failed" });
      }
    }
    void check();
    window.addEventListener("focus", check);
    window.addEventListener("uni-labs-changed", check);
    const timer = window.setInterval(check, 60000);
    return () => {
      current = false;
      clearInterval(timer);
      window.removeEventListener("focus", check);
      window.removeEventListener("uni-labs-changed", check);
    };
  }, [key, id, centre, role, eligible, navigationOnly]);
  return result.key === key ? result : empty;
}
export function SubjectProvider({ children }: { children: ReactNode }) {
  const value = useCheckSubjects(true);
  return <Access.Provider value={value}>{children}</Access.Provider>;
}
const action =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border bg-card px-4 py-2 text-sm font-semibold hover:bg-accent focus-visible:ring-2";
export function AccessNotice({ status }: { status: Result["status"] }) {
  return (
    <section className="rounded-2xl border bg-card p-5" role="status">
      <h2 className="font-semibold">
        {status === "checking"
          ? "Checking your lab assignment…"
          : status === "failed"
            ? "Unable to verify lab access"
            : "Subject assignment required"}
      </h2>
      {status !== "checking" && (
        <>
          <p className="my-3 text-sm">
            {status === "failed"
              ? "Verify your sign-in and connection, then retry."
              : "Ask your centre director to assign this subject to your current role. Your classrooms and saved notes are separate."}
          </p>
          <button
            className={action}
            onClick={() => window.dispatchEvent(new Event("uni-labs-changed"))}
          >
            Check again
          </button>{" "}
          <Link className={action} to="/workspace">
            My workspace
          </Link>
        </>
      )}
    </section>
  );
}
const name = { language: "Language Lab", tech: "Tech Lab" };
export function SubjectCards({ role }: { role: string }) {
  const { allowed, status } = useSubjects();
  const teach = teachingRoles.includes(role);
  if (!teach && role !== "student") return null;
  return (
    <div className="mb-4 space-y-3">
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr))]">
        {allowed.map((k) => {
          const Icon = k === "language" ? Headphones : Code2;
          return (
            <Link
              key={k}
              className={
                "group rounded-2xl p-5 text-white focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 " +
                (k === "language"
                  ? "bg-gradient-to-br from-[#09564f] to-[#113941]"
                  : "bg-gradient-to-br from-[#17396b] to-[#10243c]")
              }
              to={teach ? "/labs/teach?subject=" + k : "/labs/" + k}
            >
              <div className="mb-5 flex items-center justify-between">
                <Icon aria-hidden />
                <ArrowUpRight aria-hidden />
              </div>
              <strong className="block text-lg group-hover:underline">
                {teach ? "Teach · " : ""}
                {name[k]}
              </strong>
              <span className="text-sm text-white/90">
                {k === "language"
                  ? "Listening, dictation and speaking"
                  : "Coding, exercises and feedback"}
              </span>
            </Link>
          );
        })}
        {teach && (
          <Link
            className="group rounded-2xl border bg-card p-5 hover:border-primary"
            to="/classroom-screen"
          >
            <div className="mb-5 flex items-center justify-between text-primary">
              <Monitor aria-hidden />
              <ArrowUpRight aria-hidden />
            </div>
            <strong className="block text-lg group-hover:underline">
              Classroom screen
            </strong>
            <span className="text-sm text-muted-foreground">
              Teach in the room and online
            </span>
          </Link>
        )}
      </div>
      {status === "failed" && (
        <button
          type="button"
          className={action}
          onClick={() => window.dispatchEvent(new Event("uni-labs-changed"))}
        >
          Retry lab access check
        </button>
      )}
      {["superadmin", "centre_director"].includes(role) && (
        <Assignments role={role} />
      )}
    </div>
  );
}
type Entry = {
  id: string;
  centre: string;
  role: string;
  name: string | null;
  tech: boolean;
  language: boolean;
};
function Assignments({ role }: { role: string }) {
  const [rows, list] = useState<Entry[]>([]),
    [busy, lock] = useState(false),
    [status, say] = useState(""),
    [term, search] = useState("");
  async function run(member?: Entry, k?: LabKind) {
    if (busy) return;
    if (
      member &&
      k &&
      !window.confirm(
        (member[k] ? "Remove " : "Grant ") +
          name[k] +
          " access for " +
          member.name +
          " · " +
          member.role +
          " · " +
          member.id.slice(-8) +
          "?",
      )
    )
      return;
    lock(true);
    say("Checking centre records…");
    try {
      if (member && k) {
        const result = await db.rpc("uni_lab_permissions", {
          p_action: "set",
          p_role: role,
          p_member: member.id,
          p_persona: member.role,
          p_kind: k,
          p_enabled: !member[k],
        });
        if (result.error || !result.data?.ok) throw Error();
        window.dispatchEvent(new Event("uni-labs-changed"));
      }
      const { data, error } = await db.rpc("uni_lab_permissions", {
        p_role: role,
        p_action: "roster",
      });
      if (
        error ||
        !Array.isArray(data) ||
        (member &&
          k &&
          !data.some(
            (r) =>
              r.id === member.id &&
              r.role === member.role &&
              r.centre === member.centre &&
              r[k] === !member[k],
          ))
      )
        throw Error();
      list(data);
      say(
        (member ? "Change verified. " : "") +
          data.length +
          " eligible role assignments",
      );
    } catch {
      list([]);
      say(
        "Access could not be confirmed. Verify MFA and reload the roster before retrying.",
      );
    } finally {
      lock(false);
    }
  }
  return (
    <details className="rounded-xl border bg-card p-4">
      <summary className="cursor-pointer py-2 font-semibold">
        <ShieldCheck className="mr-2 inline size-5" aria-hidden />
        Interactive lab access
      </summary>
      <p className="my-3 text-sm">
        Grant each subject separately. Teaching roles can run their own
        sessions. Managed cloud labs require separate approval.
      </p>
      <button className={action} disabled={busy} onClick={() => void run()}>
        Load roster
      </button>{" "}
      <span role="status" className="text-sm">
        {status}
      </span>
      {!!rows.length && (
        <>
          <input
            type="search"
            className="my-3 min-h-11 w-full rounded-lg border bg-background px-3"
            placeholder="Search name, role or ID"
            aria-label="Filter lab roster"
            value={term}
            onChange={(e) => search(e.target.value)}
          />
          <div className="max-h-96 overflow-auto">
            {rows
              .filter((r) =>
                [r.name, r.role, r.id, r.centre]
                  .join(" ")
                  .toLowerCase()
                  .includes(term.trim().toLowerCase()),
              )
              .map((r) => (
                <div
                  key={r.id + r.role}
                  className="flex flex-wrap items-center gap-2 border-t py-3"
                >
                  <div className="mr-auto">
                    <b>{r.name || "Unnamed account"}</b>
                    <p className="text-xs">
                      {r.role} · {r.id.slice(-8)} · centre {r.centre.slice(-8)}
                    </p>
                  </div>
                  {subjects.map((k) => (
                    <button
                      key={k}
                      disabled={busy}
                      aria-pressed={r[k]}
                      className={
                        action +
                        " aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                      }
                      onClick={() => void run(r, k)}
                    >
                      {r[k] ? "Remove" : "Grant"} {name[k]}
                    </button>
                  ))}
                </div>
              ))}
          </div>
        </>
      )}
    </details>
  );
}
export function LabBanner({
  kind,
  teacher,
  consoleView = false,
}: {
  kind: LabKind;
  teacher: boolean;
  consoleView?: boolean;
}) {
  const Icon = kind === "language" ? Headphones : Code2;
  return (
    <div
      className={
        "mb-5 flex flex-wrap items-center gap-4 rounded-2xl p-5 text-white sm:p-6 " +
        (kind === "language"
          ? "bg-gradient-to-br from-[#09564f] to-[#113941]"
          : "bg-gradient-to-br from-[#17396b] to-[#10243c]")
      }
    >
      <Icon
        aria-hidden
        className="size-10 shrink-0 rounded-xl bg-white/10 p-2"
      />
      <div className="min-w-0 flex-1 basis-52">
        <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-white/80">
          {name[kind]} · {consoleView ? "Instructor" : "Practice"}
        </p>
        <h2 className="text-xl font-semibold tracking-tight">
          {consoleView
            ? "Lead the room and remote learners"
            : kind === "language"
              ? "Listen, speak and review"
              : "Build, run and improve"}
        </h2>
        <p className="mt-2 max-w-prose text-sm leading-relaxed text-white/90">
          {consoleView ? "Open a session, share its code with your class and check who has joined before you begin."
            : kind==="language" ? "Check your audio, choose a language and try a listening or speaking task."
            : "Pick a track, run an exercise and use the feedback to try again."}
        </p>
      </div>
      <nav
        className="flex flex-wrap gap-2 text-foreground"
        aria-label="Lab tools"
      >
        {!consoleView && (
          <button type="button" className={action} onClick={()=>{
            const practice=document.getElementById("lab-practice");
            practice?.focus({preventScroll:true});
            practice?.scrollIntoView({block:"start"});
          }}>{kind==="language"?"Choose an activity":"Go to exercises"}</button>
        )}
        {teacher && (
          <Link
            className={action}
            to={consoleView ? "/labs/" + kind : "/labs/teach?subject=" + kind}
          >
            {consoleView ? "Preview exercises" : "Teach this subject"}
          </Link>
        )}
        <Link className={action} to="/classroom/studio">
          {teacher ? "Scheduled lessons" : "My classes"}
        </Link>
      </nav>
    </div>
  );
}
export function RoomLinks({ mode }: { mode: string }) {
  const { user } = useAuth();
  const { allowed } = useSubjects();
  if (
    !user ||
    !teachingRoles.includes(user.role) ||
    !user.roles.includes(user.role)
  )
    return null;
  const release = (
    {
      lecturer: "/lecturer/class-release",
      centre_director: "/director/class-release",
      programme_leader: "/programme/class-release",
    } as Record<string, string>
  )[user.role];
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-to-br from-[#113256] to-[#08554c] p-5 text-white sm:p-7">
        <p className="text-xs font-semibold uppercase tracking-widest text-white/80">
          Teaching screen ·{" "}
          {mode === "hybrid"
            ? "Hybrid"
            : mode === "online"
              ? "Online"
              : "In class"}
        </p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight">
          {mode === "hybrid"
            ? "One lesson, in the room and online"
            : mode === "online"
              ? "Teach your online class"
              : "Teach from the board"}
        </h2>
        <p className="my-3 max-w-2xl text-sm leading-relaxed">
          {mode === "in_class"
            ? "Choose the assigned lesson and prepare the touchscreen."
            : "Open your scheduled lesson and join its verified Teams meeting. Share the teaching window and keep the register private."}
        </p>
        <nav
          className="flex flex-wrap gap-2 text-foreground"
          aria-label="Classroom launch"
        >
          <Link className={action} to="/classroom/studio">
            Open scheduled lessons
          </Link>
          {user.role === "lecturer" && (
            <>
              <Link className={action} to="/lecturer/class-scheduler">
                Schedule class
              </Link>
              <Link className={action} to="/lecturer/whiteboards">
                Whiteboards
              </Link>
            </>
          )}
          <a className={action} href="#check-heading">
            Test devices
          </a>
        </nav>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <section className="rounded-2xl border bg-card p-4">
          <h3 className="font-semibold">Teach a subject</h3>
          <p className="my-2 text-sm text-muted-foreground">
            For an invited group, open the lesson first and use Check lesson
            labs. Start a separate session below.
          </p>
          <div className="flex flex-wrap gap-2">
            {allowed.map((k) => (
              <Link key={k} className={action} to={"/labs/teach?subject=" + k}>
                {name[k]}
              </Link>
            ))}
            {!allowed.length && (
              <span className="text-sm">No verified lab assignments</span>
            )}
          </div>
        </section>
        <section className="rounded-2xl border bg-card p-4">
          <h3 className="font-semibold">Recording and release</h3>
          <p className="my-2 text-sm text-muted-foreground">
            Confirm authorisation and tell participants first.{" "}
            {mode === "in_class"
              ? "Use approved OBS capture of the teaching window and tutor microphone."
              : "Start and stop recording inside Teams. Confirm the recording has arrived before review."}{" "}
            Release only to the intended class.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link className={action} to="/classroom/media">
              Media review
            </Link>
            {release && (
              <Link className={action} to={release}>
                Class release
              </Link>
            )}
            {user.role === "lecturer" && (
              <Link className={action} to="/lecturer/lesson-archive">
                Archive
              </Link>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
