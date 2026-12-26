import { useEffect, useRef, useState } from "react";
import { CalendarClock, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  DAY_NAMES,
  type LectureWithModule,
} from "@/hooks/useScheduledLectures";

type Slot = { weekday: number; start: string; room: string };
type Choice = Slot & {
  id: string;
  from?: string;
  operation?: "move" | "create" | "cancel";
};
function description(c: Choice) {
  const action =
    c.operation === "cancel"
      ? "Cancel remaining classes"
      : c.operation === "create"
        ? "Create weekly class"
        : "Move weekly class";
  return action + " · " + slotText(c) + (c.from ? " · from " + c.from : "");
}
type Item = {
  id: string;
  state: "pending" | "approved" | "declined" | "withdrawn" | "stale";
  proposed: Choice;
  eligible: boolean;
  created: string;
  applied_version: string | null;
  version: string;
};
type RecordView = {
  run: string;
  tenant: string;
  lecture: string;
  version: string;
  current: Slot & {
    from: string;
    until: string | null;
    minutes: number;
    active: boolean;
    draft?: boolean;
    module?: string;
    cohort?: string | null;
  };
  choices: Choice[];
  history: Item[];
  receipt?: { id: string; state: string };
};
type Command =
  | {
      action: "propose";
      id: string;
      version: string;
      choice: string;
      expected: Choice;
    }
  | { action: "approve" | "decline" | "withdraw"; id: string; reason: string };
type Props = {
  uid: string;
  tenant: string;
  role: "director" | "tutor";
  lectures: LectureWithModule[];
  refresh: () => void;
};
const uuid = (value: unknown) =>
  typeof value === "string" &&
  /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value);
const validSlot = (v: Slot) =>
  Number.isInteger(v?.weekday) &&
  v.weekday >= 1 &&
  v.weekday <= 7 &&
  /^([01]\d|2[0-3]):[0-5]\d$/.test(v.start) &&
  /^[\w-]{1,80}$/.test(v.room);
const slotText = (v: Slot) =>
  DAY_NAMES[v.weekday - 1] + " · " + v.start + " PKT · " + v.room;
const same = (a: Slot, b: Slot) =>
  a.weekday === b.weekday && a.start === b.start && a.room === b.room;
const validChoice = (c: Choice) =>
  validSlot(c) &&
  uuid(c.id) &&
  (c.operation === undefined ||
    (["move", "create", "cancel"].includes(c.operation) &&
      /^\d{4}-\d{2}-\d{2}$/.test(c.from ?? "")));
const labels = {
  approve: "Approve",
  decline: "Decline",
  withdraw: "Withdraw",
  propose: "Propose",
};
const confirmText = {
  approve: "Approve change",
  decline: "Decline change",
  withdraw: "Withdraw proposal",
  propose: "Send proposal",
};
const states = {
  propose: "pending",
  approve: "approved",
  decline: "declined",
  withdraw: "withdrawn",
};

function readTimetable(
  data: RecordView,
  tenant: string,
  run: string,
  lecture: string,
  command?: Command,
) {
  if (
    !data ||
    data.run !== run ||
    data.tenant !== tenant ||
    data.lecture !== lecture ||
    !uuid(run) ||
    !uuid(lecture) ||
    !Number.isFinite(Date.parse(data.version)) ||
    (data.current?.draft
      ? data.current.active || !data.current.module
      : !validSlot(data.current)) ||
    typeof data.current.active !== "boolean" ||
    !Number.isInteger(data.current.minutes) ||
    !Array.isArray(data.choices) ||
    !Array.isArray(data.history) ||
    data.choices.length > 32 ||
    data.history.length > 10 ||
    !data.choices.every(validChoice) ||
    new Set(data.choices.map((c) => c.id)).size !== data.choices.length ||
    data.history.filter((h) => h.state === "pending").length > 1 ||
    !data.history.every(
      (h) =>
        uuid(h.id) &&
        validChoice(h.proposed) &&
        typeof h.eligible === "boolean" &&
        Number.isFinite(Date.parse(h.created)) &&
        ["pending", "approved", "declined", "withdrawn", "stale"].includes(
          h.state,
        ),
    )
  )
    throw Error();
  if (command) {
    const entry = data.history.find((h) => h.id === command.id);
    if (
      !entry ||
      data.receipt?.id !== command.id ||
      entry.state !== states[command.action] ||
      entry.state !== data.receipt.state ||
      (command.action === "approve" &&
        (entry.applied_version !== data.version ||
          !same(entry.proposed, data.current) ||
          data.current.active !== (entry.proposed.operation !== "cancel"))) ||
      (command.action === "propose" &&
        (entry.proposed.id !== command.choice ||
          entry.version !== command.version))
    )
      throw Error();
  }
  return data;
}
export default function TimetableReview({
  uid,
  tenant,
  role,
  lectures,
  refresh,
}: Props) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [status, setStatus] = useState("");
  const [rows, setRows] = useState<{ run: string; lecture: string }[] | null>(
    null,
  );
  const [record, setRecord] = useState<RecordView | null>(null);
  const [choice, setChoice] = useState(""),
    [reason, setReason] = useState(""),
    [confirm, setConfirm] = useState<Command | null>(null);
  const generation = useRef(0),
    lock = useRef(false);
  useEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  const assigned = lectures.filter(
    (l) =>
      l.tenant_id === tenant &&
      l.is_active &&
      (role === "director" || l.lecturer_id === uid),
  );
  const current = assigned.find((l) => l.id === record?.lecture);
  const pending = record?.history.find((h) => h.state === "pending");
  async function run(
    task?: { run: string; lecture: string },
    command?: Command,
    silent = false,
  ) {
    if (lock.current) return;
    const token = ++generation.current;
    lock.current = !silent;
    if (!silent) {
      setBusy(true);
      setStatus("");
      setError("");
      setConfirm(null);
    }
    if (!task) {
      setRows(null);
      setRecord(null);
    }
    try {
      const { data, error } = await supabase.functions.invoke("academic-desk", {
        body: {
          org: "unipathway",
          uid,
          tenant,
          role,
          path: task ? "/" + task.run + "/timetable" : "",
          payload: command,
        },
      });
      if (token !== generation.current) return;
      if (error) throw Error();
      if (!task) {
        if (data?.role !== role || !Array.isArray(data.runs)) throw Error();
        const mapped = data.runs
          .filter(
            (r: { scheduleLecture?: string }) =>
              r.scheduleLecture !== undefined,
          )
          .map((r: { id: string; scheduleLecture: string }) => ({
            run: r.id,
            lecture: r.scheduleLecture,
          })) as { run: string; lecture: string }[];
        if (
          mapped.some((m) => !uuid(m.run) || !uuid(m.lecture)) ||
          new Set(mapped.map((m) => m.lecture)).size !== mapped.length
        )
          throw Error();
        setRows(mapped);
      } else {
        const checked = readTimetable(
          data,
          tenant,
          task.run,
          task.lecture,
          command,
        );
        if (
          silent &&
          JSON.stringify([
            record?.version,
            record?.history,
            record?.choices,
            record?.current,
          ]) ===
            JSON.stringify([
              checked.version,
              checked.history,
              checked.choices,
              checked.current,
            ])
        )
          return;
        setError("");
        setConfirm(null);
        setRecord(checked);
        setChoice("");
        setReason("");
        setStatus(
          command
            ? "Change " + states[command.action] + "."
            : silent
              ? "Timetable changed. Review the latest details before continuing."
              : "Latest UniPathway timetable checked.",
        );
        if (
          command?.action === "approve" ||
          (checked.current.active &&
            assigned.find((l) => l.id === checked.lecture)?.updated_at !==
              checked.version) ||
          (!checked.current.active &&
            assigned.some((l) => l.id === checked.lecture))
        )
          refresh();
      }
    } catch {
      if (token === generation.current) {
        setStatus("");
        setConfirm(null);
        setRecord(null);
        setError(
          command
            ? "Outcome unconfirmed. Reopen this class and check the decision history before trying again."
            : "Could not verify this timetable. Check your MFA session, centre access and Omniqora connection.",
        );
      }
    } finally {
      if (token === generation.current) {
        lock.current = false;
        setBusy(false);
      }
    }
  }
  // Refresh the open review only. No timer can send a decision or use saved credentials.
  useEffect(() => {
    if (!record || busy) return;
    const check = () => {
      if (document.visibilityState === "visible" && navigator.onLine)
        void run({ run: record.run, lecture: record.lecture }, undefined, true);
    };
    const timer = window.setInterval(check, 60000);
    window.addEventListener("online", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", check);
      document.removeEventListener("visibilitychange", check);
    };
  });
  const available =
    pending?.eligible === true &&
    pending.version === record?.version &&
    record?.choices.some(
      (c) => c.id === pending.proposed.id && same(c, pending.proposed),
    );
  const selected = record?.choices.find((c) => c.id === choice);
  const matches =
    record &&
    (record.current.draft
      ? !current
      : current
        ? current.updated_at === record.version
        : !record.current.active);
  const title = current?.module_title || record?.current.module;
  return (
    <section
      aria-label="Omniqora timetable review"
      className="mb-5 min-w-0 space-y-3 rounded-2xl border bg-card p-4 text-sm shadow-sm [overflow-wrap:anywhere]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <CalendarClock aria-hidden className="size-5 shrink-0" />
          Omniqora timetable review
        </h2>
        <Button
          className="min-h-11"
          variant="outline"
          disabled={busy}
          onClick={() => void run()}
        >
          <RefreshCw aria-hidden className="mr-2 size-4" />
          {rows ? "Refresh classes" : "Check linked classes"}
        </Button>
      </div>
      <p>
        {role === "tutor"
          ? "Propose a verified new class, a change or a cancellation. A centre director must approve it."
          : "Review new classes, changes and cancellations. Approval changes the saved timetable."}{" "}
        Teams invitations are managed separately.
      </p>
      {busy && <p role="status">Checking the saved timetable…</p>}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {status && <p role="status">{status}</p>}
      {rows?.length === 0 && (
        <p>No linked classes match your current timetable.</p>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        {rows?.map((row, index) => {
          const l = assigned.find((x) => x.id === row.lecture);
          return (
            <button
              key={row.run}
              disabled={busy}
              className="min-h-12 rounded-lg border p-3 text-left font-medium hover:bg-accent aria-pressed:border-primary aria-pressed:bg-primary/10"
              aria-pressed={row.run === record?.run}
              onClick={() => void run(row)}
            >
              {l
                ? l.module_title +
                  " · " +
                  DAY_NAMES[l.day_of_week - 1] +
                  " " +
                  l.start_time.slice(0, 5) +
                  " · " +
                  l.room
                : "Review linked class " +
                  (index + 1) +
                  " · " +
                  row.run.slice(0, 8)}
            </button>
          );
        })}
      </div>
      {record && title && !busy && (
        <div className="space-y-3 border-t pt-3">
          <h3 className="font-semibold">
            {title} · {record.current.minutes} minutes
          </h3>
          <p>
            {record.current.draft
              ? "New class awaiting scheduling"
              : record.current.active
                ? "Saved weekly class · " + slotText(record.current)
                : "Cancelled · " + slotText(record.current)}
            {record.current.cohort && " · " + record.current.cohort}
            <br />
            {record.current.from} to {record.current.until || "open end"}
          </p>
          <p className="text-xs text-muted-foreground">
            Checks for changes every minute while open and online.
          </p>
          {!matches && (
            <p role="alert">
              Your class list has changed. Refresh classes before making a
              decision.
            </p>
          )}
          {pending ? (
            <div className="rounded-lg border bg-background p-3">
              <p className="font-semibold">
                Proposed · {description(pending.proposed)}
              </p>
              {!available && (
                <p className="my-2">
                  Approval held. Recheck capacity, availability and the current
                  revision.
                </p>
              )}
              <label className="my-3 block">
                Reason for {role === "director" ? "decision" : "withdrawal"}{" "}
                (5–300 characters)
                <textarea
                  className="mt-1 w-full rounded-lg border bg-background p-3 text-base"
                  value={reason}
                  maxLength={300}
                  onChange={(e) => {
                    setReason(e.target.value);
                    setConfirm(null);
                  }}
                />
              </label>
              <div className="flex flex-wrap gap-2">
                {(role === "director"
                  ? (["approve", "decline"] as const)
                  : (["withdraw"] as const)
                ).map((action) => (
                  <Button
                    key={action}
                    variant={action === "approve" ? "default" : "outline"}
                    className="min-h-11 capitalize"
                    disabled={
                      !matches ||
                      reason.trim().length < 5 ||
                      (action === "approve" && !available)
                    }
                    onClick={() =>
                      setConfirm({
                        action,
                        id: pending.id,
                        reason: reason.trim(),
                      })
                    }
                  >
                    {labels[action]}
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            role === "tutor" &&
            (record.current.active || record.current.draft) &&
            (record.choices.length ? (
              <div className="flex flex-wrap items-end gap-2">
                <label className="min-w-0 flex-1 basis-64">
                  Available weekly options
                  <select
                    className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-2 text-base"
                    value={choice}
                    onChange={(e) => {
                      setChoice(e.target.value);
                      setConfirm(null);
                    }}
                  >
                    <option value="">Choose a slot</option>
                    {record.choices.map((c) => (
                      <option key={c.id} value={c.id}>
                        {description(c)}
                      </option>
                    ))}
                  </select>
                </label>
                <Button
                  className="min-h-11"
                  disabled={!matches || !selected}
                  onClick={() =>
                    setConfirm({
                      id: crypto.randomUUID(),
                      action: "propose",
                      version: record.version,
                      choice,
                      expected: selected!,
                    })
                  }
                >
                  Review proposal
                </Button>
              </div>
            ) : (
              <p>
                No verified alternatives cover this class. Contact the centre
                scheduler.
              </p>
            ))
          )}
          {confirm && (
            <div
              className="space-y-3 rounded-lg border p-3"
              role="group"
              aria-label="Confirm timetable action"
            >
              <p>
                {confirmText[confirm.action]} for {title} ·{" "}
                {description((pending?.proposed || selected)!)}
              </p>
              {(pending?.proposed || selected)?.operation === "cancel" && (
                <p className="font-semibold text-destructive">
                  Approval removes all remaining weeks from the active
                  timetable. Check any separate meetings and bookings.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  className="min-h-11"
                  disabled={!matches}
                  onClick={() =>
                    void run(
                      { run: record.run, lecture: record.lecture },
                      confirm,
                    )
                  }
                >
                  {confirmText[confirm.action]}
                </Button>
                <Button
                  className="min-h-11"
                  variant="outline"
                  onClick={() => setConfirm(null)}
                >
                  Go back
                </Button>
              </div>
            </div>
          )}
          <h3 className="font-semibold">Recent decisions and requests</h3>
          {!record.history.length && <p>No requests recorded.</p>}
          {record.history.map((h) => (
            <p key={h.id} className="border-t py-2">
              <strong className="capitalize">{h.state}</strong> ·{" "}
              {description(h.proposed)} ·{" "}
              {new Date(h.created).toLocaleDateString("en-GB", {
                timeZone: "Asia/Karachi",
              })}
            </p>
          ))}
        </div>
      )}
    </section>
  );
}
