import { useEffect, useState } from "react";
import { useLearningDraftPending } from "@/contexts/LearningDraftContext";
import { db } from "@/lib/db";
type Props = {
  kind: "practice" | "assignment";
  target: string;
  teacher: boolean;
};
type Entry = { id: string; mine: boolean; body: string; sent: string };
type Member = { id: string; name: string };
const control =
  "min-h-11 max-w-full rounded-lg border bg-background px-3 py-2 text-sm font-semibold hover:bg-accent disabled:opacity-50 aria-pressed:bg-primary aria-pressed:text-primary-foreground";
function Messages({
  kind,
  target,
  teacher,
  learner,
  personal,
}: { learner: string | null; personal: boolean } & Props) {
  const [entries, show] = useState<Entry[] | null>(null),
    [text, write] = useState(""),
    [busy, lock] = useState(false),
    [status, set] = useState(""),
    [request, key] = useState(""),
    [uncertain, hold] = useState(false);
  const pending = Boolean(text.trim() || uncertain);
  useLearningDraftPending(pending);
  useEffect(() => {
    if (!pending) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pending]);
  const other = teacher ? "Student" : "Tutor";
  async function run(send: boolean) {
    if (busy || (send && !text.trim())) return;
    lock(true);
    set("Checking access…");
    const id = send ? request || crypto.randomUUID() : null;
    if (id) key(id);
    try {
      const { data, error } = await db.rpc("uni_learning_thread", {
        p_kind: kind,
        p_target: target,
        p_teacher: teacher,
        p_learner: learner,
        p_personal: personal,
        p_id: id,
        p_body: send ? text.trim() : null,
      });
      if (error || !Array.isArray(data?.items) || (send && data.receipt !== id))
        throw Error();
      show(data.items);
      if (
        send ||
        (request && data.items.some((item: Entry) => item.id === request))
      ) {
        write("");
        key("");
        hold(false);
        set(personal ? "Private note saved." : "Comment posted.");
      } else
        set(data.items.length === 100 ? "Showing the latest 100 entries." : "");
    } catch {
      show(null);
      if (send) hold(true);
      set(
        send
          ? "No confirmation. Refresh or retry this same entry."
          : "Unable to load. Check your signed-in session and access.",
      );
    } finally {
      lock(false);
    }
  }
  return (
    <div className="my-2 space-y-2">
      <p className="text-sm">
        {personal
          ? "Only you can see these notes in this workspace. They stay out of notebook printouts."
          : "Shared between this learner and their assigned tutor. Comments do not submit work or change a grade."}
      </p>
      <button
        type="button"
        className={control}
        disabled={busy}
        onClick={() => run(false)}
      >
        {entries || uncertain
          ? "Refresh"
          : personal
            ? "Load my notes"
            : "Load discussion"}
      </button>
      <span className="ml-2 text-sm" role="status">
        {status}
      </span>
      {entries && (
        <>
          <ol
            className="max-h-72 space-y-2 overflow-y-auto"
            aria-label={personal ? "My private notes" : "Shared discussion"}
          >
            {entries.map((item) => (
              <li key={item.id} className="rounded-lg border bg-background p-3">
                <strong className="text-sm">{item.mine ? "You" : other}</strong>{" "}
                <time
                  className="text-xs text-muted-foreground"
                  dateTime={item.sent}
                >
                  {new Date(item.sent).toLocaleString()}
                </time>
                <p
                  dir="auto"
                  className="whitespace-pre-wrap [overflow-wrap:anywhere]"
                >
                  {item.body}
                </p>
              </li>
            ))}
          </ol>
          {!entries.length && (
            <p className="text-sm">
              {personal ? "No private notes yet." : "No shared comments yet."}
            </p>
          )}
        </>
      )}
      {(entries || uncertain || text) && (
        <>
          <label className="block text-sm font-medium">
            {personal
              ? "Private note"
              : "Comment for your " + other.toLowerCase()}
            <textarea
              dir="auto"
              className="mt-1 block w-full rounded-lg border bg-background p-3 text-base"
              rows={3}
              maxLength={3000}
              value={text}
              disabled={busy || uncertain}
              onChange={(e) => {
                write(e.target.value);
                key("");
              }}
            />
          </label>
          <button
            type="button"
            className={control}
            disabled={busy || !text.trim()}
            onClick={() => run(true)}
          >
            {uncertain
              ? "Retry same entry"
              : personal
                ? "Save private note"
                : "Post comment"}
          </button>
        </>
      )}
    </div>
  );
}
function Conversation(props: Props & { learner: string | null }) {
  const [personal, choose] = useState(false);
  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={!personal}
          className={control}
          onClick={() => choose(false)}
        >
          Shared comments
        </button>
        <button
          type="button"
          aria-pressed={personal}
          className={control}
          onClick={() => choose(true)}
        >
          {props.teacher ? "Private tutor notes" : "My private notes"}
        </button>
      </div>
      <div hidden={personal}>
        <Messages {...props} personal={false} />
      </div>
      <div hidden={!personal}>
        <Messages {...props} personal />
      </div>
    </div>
  );
}
export default function LearningThread(props: Props) {
  const roster = props.teacher && props.kind === "assignment";
  const [people, list] = useState<Member[]>([]),
    [recipient, select] = useState(""),
    [status, set] = useState(""),
    [busy, lock] = useState(false);
  async function load() {
    lock(true);
    set("Checking active learners…");
    select("");
    list([]);
    try {
      const { data, error } = await db.rpc("uni_learning_thread", {
        p_kind: props.kind,
        p_target: props.target,
        p_teacher: true,
      });
      if (error || !Array.isArray(data?.roster)) throw Error();
      list(data.roster);
      set(data.roster.length ? "" : "No eligible learners.");
    } catch {
      set(
        "Unable to load learners. Check your session and teaching assignment.",
      );
    } finally {
      lock(false);
    }
  }
  return (
    <details className="my-3 min-w-0 rounded-xl border bg-muted/20 p-3 print:hidden">
      <summary className="min-h-11 cursor-pointer py-2 font-semibold">
        {props.kind === "assignment" ? "Assignment" : "Practice"} notes and
        comments
      </summary>
      {roster && (
        <>
          <button
            type="button"
            className={control}
            disabled={busy}
            onClick={load}
          >
            Load assigned learners
          </button>{" "}
          <span role="status">{status}</span>
          {!!people.length && (
            <label className="mt-3 block">
              Learner for this conversation
              <select
                value={recipient}
                className={control}
                onChange={(e) => select(e.target.value)}
              >
                <option value="">Select one learner</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {p.id.slice(-8)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      )}
      {(!roster || recipient) && (
        <Conversation {...props} key={recipient} learner={recipient || null} />
      )}
    </details>
  );
}
