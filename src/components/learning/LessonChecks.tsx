import { useEffect, useRef, useState, type RefObject } from "react";
import { CircleHelp, Clock3 } from "lucide-react";
import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Lesson } from "@/lib/structuredLessons";

type Check = {
  id: string;
  at: number;
  question: string;
  options: string[];
  choice?: number;
  correct?: boolean;
  explanation?: string;
  answer?: number;
  responses?: number;
  correct_count?: number;
};
const fields = "block min-h-11 w-full rounded-lg border bg-background px-3";
function validCheck(row: Check) {
  return (
    row &&
    typeof row.id === "string" &&
    row.id.length > 0 &&
    Number.isInteger(row.at) &&
    row.at >= 0 &&
    row.at <= 28800 &&
    typeof row.question === "string" &&
    Array.isArray(row.options) &&
    row.options.length === 2 &&
    row.options.every((x) => typeof x === "string")
  );
}
const stamp = (s: number) =>
  Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
export default function LessonChecks({
  lesson,
  video,
  teacher = false,
}: {
  lesson: Lesson;
  video?: RefObject<HTMLVideoElement>;
  teacher?: boolean;
}) {
  const [available, allow] = useState(false);
  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        const { data, error } = await db.rpc("uni_lesson_checks", {
          p_lesson: lesson.id,
          p_revision: lesson.revision,
          p_role: teacher ? "lecturer" : "student",
          p_action: "list",
          p_data: {},
        });
        if (
          current &&
          !error &&
          Array.isArray(data) &&
          data.length <= 20 &&
          data.every(validCheck) &&
          (teacher || data.length > 0)
        )
          allow(true);
      } catch {
        /* Optional practice must never interrupt a lesson. */
      }
    })();
    return () => {
      current = false;
    };
  }, [lesson.id, lesson.revision, teacher]);
  const [items, setItems] = useState<Check[]>(),
    [busy, lock] = useState(false),
    [message, tell] = useState("");
  const [active, setActive] = useState(""),
    [auto, enable] = useState(true);
  const card = useRef<HTMLElement>(null),
    shown = useRef(new Set<string>()),
    pending = useRef(false);
  const base = {
    p_lesson: lesson.id,
    p_revision: lesson.revision,
    p_role: teacher ? "lecturer" : "student",
  };
  async function act(
    action: string = "list",
    values: Record<string, unknown> = {},
  ) {
    if (pending.current) return false;
    pending.current = true;
    lock(true);
    tell("");
    try {
      const r = await db.rpc("uni_lesson_checks", {
        ...base,
        p_action: action,
        p_data: values,
      });
      if (r.error) throw Error();
      if (action === "answer") {
        const a = r.data;
        if (
          a?.id !== values.id ||
          ![0, 1].includes(a.choice) ||
          typeof a.correct !== "boolean" ||
          typeof a.explanation !== "string"
        )
          throw Error();
        setItems((old) =>
          old?.map((i) =>
            i.id === a.id
              ? {
                  ...i,
                  choice: a.choice,
                  correct: a.correct,
                  explanation: a.explanation,
                }
              : i,
          ),
        );
        tell("First response recorded. Practice does not change your grade.");
      } else {
        if (action === "add" && !r.data?.id) throw Error();
        const list =
          action === "add"
            ? await db.rpc("uni_lesson_checks", {
                ...base,
                p_action: "list",
                p_data: {},
              })
            : r;
        if (
          list.error ||
          !Array.isArray(list.data) ||
          !list.data.every(validCheck) ||
          list.data.length > 20 ||
          (action === "add" &&
            !list.data.some((i: Check) => i.id === r.data.id))
        )
          throw Error();
        setItems(list.data);
        if (action === "add") tell("Check added to this published revision.");
      }
      return true;
    } catch {
      tell(
        "Check not confirmed. Verify your connection, lesson version and access. Refresh before retrying.",
      );
      return false;
    } finally {
      lock(false);
      pending.current = false;
    }
  }
  useEffect(() => {
    const player = video?.current;
    if (!player || teacher || !items || !auto) return;
    const watch = () => {
      const next = items.find(
        (i) =>
          i.choice === undefined &&
          !shown.current.has(i.id) &&
          player.currentTime >= i.at &&
          player.currentTime < i.at + 2,
      );
      if (!next) return;
      shown.current.add(next.id);
      player.pause();
      setActive(next.id);
      card.current?.focus({ preventScroll: true });
      card.current?.scrollIntoView?.({ block: "nearest" });
    };
    player.addEventListener("timeupdate", watch);
    player.addEventListener("play", watch);
    return () => {
      player.removeEventListener("timeupdate", watch);
      player.removeEventListener("play", watch);
    };
  }, [video, teacher, items, auto]);
  if (!available) return null;
  return (
    <section
      ref={card}
      tabIndex={-1}
      className="min-w-0 space-y-3 rounded-xl border bg-muted/30 p-4 text-sm"
      aria-label="Lesson practice"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-bold">
          <CircleHelp className="size-5 text-primary" />
          Knowledge checks
        </h3>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => void act()}
        >
          {items
            ? "Refresh checks"
            : teacher
              ? "Manage checks"
              : "Start practice"}
        </Button>
      </div>
      {items && (
        <>
          {!teacher && (
            <p>
              {items.filter((i) => i.choice !== undefined).length} of{" "}
              {items.length} answered · First answer saved separately from
              grades.
            </p>
          )}
          {!teacher && lesson.video_url && (
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                checked={auto}
                onChange={(e) => enable(e.target.checked)}
              />
              Pause at new questions
            </label>
          )}
          {!items.length && <p>No practice questions on this version.</p>}
          {[...items]
            .sort((a, b) => Number(b.id === active) - Number(a.id === active))
            .map((i) => (
              <article
                className={
                  "space-y-2 rounded-lg border bg-card p-3 " +
                  (i.id === active ? "border-primary" : "")
                }
                key={i.id}
              >
                {lesson.video_url && (
                  <button
                    type="button"
                    className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary"
                    disabled={teacher}
                    onClick={() => {
                      const p = video?.current;
                      if (p) {
                        p.pause();
                        p.currentTime = i.at;
                        setActive(i.id);
                      }
                    }}
                  >
                    <Clock3 className="size-4" />
                    {stamp(i.at)}
                  </button>
                )}
                <h4 className="font-semibold [overflow-wrap:anywhere]">
                  {i.question}
                </h4>
                {i.options.map((s, n) => (
                  <button
                    key={n}
                    type="button"
                    className="block min-h-11 w-full whitespace-normal rounded-lg border p-3 text-left [overflow-wrap:anywhere] enabled:hover:bg-muted aria-pressed:bg-primary/10"
                    aria-pressed={(teacher ? i.answer : i.choice) === n}
                    disabled={teacher || i.choice !== undefined || busy}
                    onClick={() => void act("answer", { id: i.id, choice: n })}
                  >
                    {(teacher ? i.answer : i.choice) === n
                      ? teacher
                        ? "Key · "
                        : "Your answer · "
                      : ""}
                    {s}
                  </button>
                ))}
                {teacher ? (
                  <p>
                    {i.responses} responses · {i.correct_count} correct
                  </p>
                ) : (
                  i.choice !== undefined && (
                    <p className="font-semibold">
                      {i.correct ? "Correct" : "Review this idea"}
                    </p>
                  )
                )}
                {(teacher || i.choice !== undefined) && (
                  <p className="break-words">{i.explanation}</p>
                )}
                {active === i.id && video && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setActive("");
                      void video.current
                        ?.play()
                        .catch(() => tell("Use the player to resume."));
                    }}
                  >
                    Resume video
                  </Button>
                )}
              </article>
            ))}
          {teacher && items.length < 20 && (
            <form
              className="space-y-3 border-t pt-4"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = e.currentTarget,
                  d = new FormData(f);
                if (
                  !window.confirm(
                    "Add this practice check to the published revision? Check the answer, explanation and timing before making it visible to learners.",
                  )
                )
                  return;
                if (
                  await act("add", {
                    question: d.get("question"),
                    options: [d.get("first"), d.get("second")],
                    answer: Number(d.get("answer")),
                    at: Number(d.get("at")),
                    explanation: d.get("explanation"),
                  })
                )
                  f.reset();
              }}
            >
              <p>
                For enrolled learners on this published revision. Add one check
                per second. A new lesson revision starts with no checks.
              </p>
              <label className="block">
                {lesson.video_url ? "Pause at second" : "Order number"}
                <Input
                  required
                  type="number"
                  min={0}
                  max={28800}
                  name="at"
                  defaultValue={
                    items.length ? Math.max(...items.map((i) => i.at)) + 1 : 0
                  }
                />
              </label>
              <label className="block">
                Question
                <Input name="question" minLength={4} maxLength={500} required />
              </label>
              <div className="grid gap-2 sm:grid-cols-2">
                <label>
                  Option A<Input name="first" required maxLength={200} />
                </label>
                <label>
                  Option B<Input name="second" required maxLength={200} />
                </label>
              </div>
              <label className="block">
                Correct option
                <select className={fields} name="answer">
                  <option value="0">A</option>
                  <option value="1">B</option>
                </select>
              </label>
              <label className="block">
                Feedback after answering
                <textarea
                  className={fields}
                  name="explanation"
                  required
                  minLength={3}
                  maxLength={800}
                />
              </label>
              <Button type="submit" disabled={busy}>
                Add check for learners
              </Button>
            </form>
          )}
        </>
      )}
      <p role="status">{busy ? "Checking…" : message}</p>
    </section>
  );
}
