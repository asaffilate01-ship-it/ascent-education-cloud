import VoiceNotes from './VoiceNotes';
import { useId, useEffect, useRef, useState, type PointerEvent } from "react";
import { db } from "@/lib/db";
import { useLearningDraftPending } from "@/contexts/LearningDraftContext";
export function tracePoints(previous: string, point: string, mode: string) {
  if (mode === "free") return previous + " " + point;
  const start = previous.split(" ", 1)[0];
  if (mode === "line") return start + " " + point;
  const [x, y] = start.split(","),
    [endX, endY] = point.split(",");
  return [start, endX + "," + y, point, x + "," + endY, start].join(" ");
}
const palette = {
  navy: "#133358",
  green: "#007562",
  red: "#ae2346",
  highlight: "#ffc400",
  eraser: "#fff",
};
type Tool = keyof typeof palette;
type Stroke = { color: Tool; points: string; width?: number };
type Page = { paper: string; text: string; ink: Stroke[] };
export type PrivateBook = {
  role: "student" | "lecturer";
  title: string;
  pages: Page[] | null;
  revision: number;
};
const blank = (): Page => ({ paper: "Ruled", text: "", ink: [] });
const style =
  "min-h-11 rounded-lg border bg-background px-3 py-2 text-sm font-semibold hover:bg-accent disabled:opacity-50 aria-pressed:bg-primary aria-pressed:text-primary-foreground";
function Sheet({ page }: { page: Page }) {
  // Restore the underlying paper at the exact page coordinates of each
  // erasure. This also replays existing saves and leaves later ink intact.
  const paperId = "paper-" + useId().replace(/:/g, "");
  const paperPaint = "url(#" + paperId + ")";
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 800 600"
      className="block w-full bg-white"
    >
      <defs>
        <pattern
          id={paperId}
          patternUnits="userSpaceOnUse"
          width="800"
          height="600"
        >
          <rect width="800" height="600" fill="white" />
          {page.paper !== "Plain" &&
            Array.from({ length: 26 }, (_, i) => (
              <path
                key={i}
                d={
                  "M0 " +
                  (i + 1) * 30 +
                  "h800" +
                  (page.paper === "Grid" ? " M" + (i + 1) * 30 + " 0v600" : "")
                }
                stroke="#d6e1e8"
              />
            ))}
        </pattern>
      </defs>
      <rect width="800" height="600" fill={paperPaint} />
      {page.ink.map(({ color, points, width }, i) => (
        <polyline
          key={i}
          points={points}
          fill="none"
          stroke={color === "eraser" ? paperPaint : palette[color]}
          opacity={color === "highlight" ? 0.35 : 1}
          strokeWidth={
            color === "eraser"
              ? 24
              : color === "highlight"
                ? 17
                : width === 1.5 || width === 6
                  ? width
                  : 3
          }
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}
type PlanContext = {
  goal: string;
  skill: string;
  activity: string;
  progress?: string;
  feedback?: string | null;
  date?: string;
};
function PlanSummary({ plan }: { plan: PlanContext }) {
  return (
    <div className="space-y-2 whitespace-pre-wrap rounded-xl border bg-background p-3 text-sm [overflow-wrap:anywhere]">
      <strong>{plan.skill}</strong>
      {plan.date && <p>{plan.date}</p>}
      <p dir="auto">
        <b>Goal · </b>
        {plan.goal}
      </p>
      <p dir="auto">
        <b>Activity · </b>
        {plan.activity}
      </p>
      {plan.progress && (
        <p>
          <b>Progress · </b>
          {plan.progress}
        </p>
      )}
      {plan.feedback && (
        <p dir="auto">
          <b>Tutor feedback · </b>
          {plan.feedback}
        </p>
      )}
    </div>
  );
}
export default function TaskNotebook({
  personal,
  onClose,
  task,
  attempt,
  onSubmitted,
  canSubmit = false,
  plan,
}: {
  personal?: PrivateBook;
  onClose?: () => void;
  task: string;
  attempt?: string;
  onSubmitted?: () => void;
  canSubmit?: boolean;
  plan?: PlanContext;
}) {
  const [mode, setMode] = useState("free");
  const [split,setSplit]=useState(false);
  const [zoom, setZoom] = useState(100);
  const [pan, setPan] = useState(false);
  const [open, setOpen] = useState(!!personal),
    [pages, setPages] = useState<Page[]>(
      personal?.pages ?? (personal ? [blank()] : []),
    ),
    [index, select] = useState(0),
    [revision, setRevision] = useState(personal?.revision ?? 0),
    [tool, setTool] = useState<Tool>("navy"),
    [undo, setUndo] = useState<Stroke[][]>([]),
    [redo, setRedo] = useState<Stroke[][]>([]),
    [width, setWidth] = useState(3),
    [pen, setPen] = useState(false),
    [help, setHelp] = useState(false);
  const [pressure,setPressure]=useState(false);
  const [strokeErase, setStrokeErase] = useState(false);
  const [includePlan, setIncludePlan] = useState(false);
  const [status, message] = useState(""),
    [dirty, change] = useState(false),
    [busy, lock] = useState(false);
  useLearningDraftPending(dirty);
  const editNumber = useRef(0),
    autoSaving = useRef(false),
    failedAuto = useRef(false);
  const [pulse, refresh] = useState(0);
  const active = useRef<number | null>(null),
    page = pages[index];
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    if (!dirty || busy || attempt || failedAuto.current) return;
    const timer = window.setTimeout(() => {
      if (active.current !== null) {
        refresh((n) => n + 1);
        return;
      }
      if (autoSaving.current) return;
      autoSaving.current = true;
      const generation = editNumber.current;
      message("Saving draft…");
      void (async () => {
        try {
          const { data, error } = personal
            ? await db.rpc("uni_personal_book", {
                p_role: personal.role,
                p_title: personal.title,
                p_action: "save",
                p_revision: revision,
                p_pages: pages,
              })
            : await db.rpc("uni_notebook", {
                p_task: task,
                p_action: "save",
                p_revision: revision,
                p_pages: pages,
              });
          if (error || data?.revision !== revision + 1) throw Error();
          setRevision(data.revision);
          if (generation === editNumber.current) {
            change(false);
            message(
              (personal
                ? "Saved privately • revision "
                : "Saved in your learning plan • revision ") + data.revision,
            );
          }
        } catch {
          failedAuto.current = true;
          message(
            "Autosave not confirmed. Keep this page open and save manually or print a copy.",
          );
        } finally {
          autoSaving.current = false;
          refresh((n) => n + 1);
        }
      })();
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [dirty, busy, attempt, task, pages, revision, pulse, personal]);
  async function run(action: "read" | "save" | "submit") {
    if (busy || autoSaving.current) return;
    lock(true);
    message(personal ? "Saving privately…" : "Checking your learning plan…");
    try {
      if (personal && action !== "save") return;
      const { data, error } = personal
        ? await db.rpc("uni_personal_book", {
            p_role: personal.role,
            p_title: personal.title,
            p_action: action,
            p_revision: revision,
            p_pages: pages,
          })
        : await db.rpc("uni_notebook", {
            p_task: task,
            p_action: attempt ? "snapshot" : action,
            p_attempt: attempt ?? null,
            p_revision: revision,
            p_pages: action === "save" ? pages : null,
            p_help: help,
          });
      if (error || !data) {
        message(
          error?.code === "40001"
            ? "Another session saved a newer copy. Print this version before reopening."
            : "Could not confirm this action. Check access and connectivity. Keep this page open or print a copy.",
        );
        return;
      }
      if (action === "read") {
        if (data.pages && !Array.isArray(data.pages)) throw Error();
        setPages(data.pages ?? [blank()]);
        select(0);
        setOpen(true);
        setRedo([]);
        setUndo([]);
        setHelp(false);
        setIncludePlan(false);
      } else if (action === "submit") {
        if (!data.attempt) throw Error();
        message("Sent for tutor review");
        onSubmitted?.();
        return;
      }
      if (action === "save" && data.revision !== revision + 1) throw Error();
      failedAuto.current = false;
      setRevision(data.revision);
      change(false);
      message(
        attempt
          ? "Submitted copy • revision " + data.revision
          : data.revision
            ? (personal
                ? "Saved privately • revision "
                : "Saved in your learning plan • revision ") + data.revision
            : "New private draft",
      );
    } catch {
      message(
        "No confirmation received. Recheck your notebook before retrying.",
      );
    } finally {
      lock(false);
    }
  }
  function edit(patch: Partial<Page>) {
    editNumber.current++;
    change(true);
    message("Unsaved changes • save before switching activities");
    setPages((old) =>
      old.map((v, i) => (i === index ? { ...v, ...patch } : v)),
    );
  }
  function draw(e: PointerEvent<HTMLDivElement>, start = false) {
    if (pan || attempt || busy || (pen && e.pointerType !== "pen")) return;
    if (start && (active.current !== null || e.button !== 0 || e.isPrimary === false)) return;
    if (!start && e.pointerId !== active.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const coord = (n: number, max: number) =>
      Math.max(0, Math.min(max, Math.round(n * max)));
    const point =
      coord((e.clientX - r.left) / r.width, 800) +
      "," +
      coord((e.clientY - r.top) / r.height, 600);
    if (start && strokeErase && tool === "eraser") {
      const [x, y] = point.split(",").map(Number);
      for (let j = page.ink.length - 1; j >= 0; j--) {
        const line = page.ink[j];
        if (line.color === "eraser") continue;
        const coords = line.points
          .split(" ")
          .map((pair) => pair.split(",").map(Number));
        if (
          coords.some(([a, b], k) => {
            const [c, d] = coords[Math.max(0, k - 1)];
            const dx = a - c,
              dy = b - d;
            const t = Math.max(
              0,
              Math.min(
                1,
                ((x - c) * dx + (y - d) * dy) / (dx * dx + dy * dy || 1),
              ),
            );
            return Math.hypot(c + t * dx - x, d + t * dy - y) < 13;
          })
        ) {
          setRedo([]);
          setUndo([...undo.slice(-59), page.ink]);
          edit({ ink: page.ink.filter((_, n) => n !== j) });
          break;
        }
      }
      return;
    }
    if (start) {

      if (page.ink.length >= 1500) {
        message("This page is full. Add another page to continue drawing.");
        return;
      }
      active.current = e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);
      setRedo([]);
      setUndo([...undo.slice(-59), page.ink]);
      edit({
        ink: [...page.ink, { color: tool, width: pressure && e.pointerType==='pen' && e.pressure>0 && tool!=='eraser' ? (e.pressure<0.33?1.5:e.pressure<0.67?3:6) : width, points: point + " " + point }],
      });
    } else if (e.pointerId === active.current) {
      const samples = mode==='free' ? e.nativeEvent.getCoalescedEvents?.() : undefined;
      const points = samples?.slice(-32).map(sample=>coord((sample.clientX-r.left)/r.width,800)+','+coord((sample.clientY-r.top)/r.height,600)) ?? [];
      if (points.at(-1)!==point) points.push(point);
      const segment=points.filter((p,i)=>p!==points[i-1]).join(' ');
      setPages((old) =>
        old.map((p, i) =>
          i !== index
            ? p
            : {
                ...p,
                ink: p.ink.map((s, j) =>
                  j === p.ink.length - 1 && s.points.length + segment.length < 59998
                    ? {
                        ...s,
                        points: tracePoints(
                          s.points,
                          segment,
                          s.color === "eraser" ? "free" : mode,
                        ),
                      }
                    : s,
                ),
              },
        ),
      );
    }
  }
  function arrange(next: number, remove = false) {
    if (active.current !== null || busy || attempt) return;
    if (
      remove &&
      !confirm(
        "Delete this page from the draft? Submitted copies stay unchanged.",
      )
    )
      return;
    const reordered = [...pages];
    const [moved] = reordered.splice(index, 1);
    if (!remove) reordered.splice(next, 0, moved);
    if (!reordered.length) reordered.push(blank());
    select(Math.min(next, reordered.length - 1));
    setPages(reordered);
    setRedo([]);
    setUndo([]);
    editNumber.current++;
    change(true);
    message("Draft changed • waiting to save");
  }
  function printPages(single = false) {
    const w = window.open("", "_blank");
    if (!w) {
      message("Allow a print window to print your work.");
      return;
    }
    w.opener = null;
    w.document.title = "UniPathway practice";
    const sheet = document.createElement("style");
    sheet.textContent =
      "article{break-after:page;white-space:pre-wrap;overflow-wrap:anywhere;font:16px system-ui}article:last-child{break-after:auto}svg{width:100%}";
    w.document.head.append(sheet);
    if (print.current) {
      const copy = print.current.cloneNode(true) as HTMLElement;
      if (single)
        copy.querySelectorAll("article").forEach((a, i) => {
          if (i !== index) a.remove();
        });
      w.document.body.append(copy);
    }

    w.focus();
    w.print();
  }
  const print = useRef<HTMLDivElement>(null);
  if (!open)
    return (
      <div className="my-2">
        <button
          type="button"
          className={style}
          disabled={busy}
          onClick={() => run("read")}
        >
          {attempt ? "View submitted pages" : "Open my notebook"}
        </button>{" "}
        <span role="status" className="text-sm">
          {status}
        </span>
      </div>
    );
  return (
    <div className="my-3 min-w-0 space-y-3 rounded-xl border bg-muted/30 p-2 sm:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <strong className="mr-auto min-w-0 [overflow-wrap:anywhere]">
          {personal
            ? "Private · " + personal.title
            : attempt
              ? "Submitted notebook"
              : "My notebook"}{" "}
          · {index + 1} / {pages.length}
        </strong>
        <button className={style} type="button" aria-pressed={split} onClick={()=>setSplit(!split)}>
          {split?"Stack notes":"Show notes beside paper"}
        </button>
        {pages.length > 1 && (
          <button
            type="button"
            className={style}
            onClick={() => printPages(true)}
          >
            Print this page
          </button>
        )}
        <button type="button" className={style} onClick={() => printPages()}>
          Print / PDF
        </button>
        <button
          type="button"
          className={style}
          disabled={busy}
          onClick={() => {
            if (
              !autoSaving.current &&
              (!dirty || confirm("Discard unsaved changes?"))
            ) {
              change(false);
              setOpen(false);
              onClose?.();
              setPages([]);
            }
          }}
        >
          Close
        </button>
      </div>
      {plan && (
        <details className="rounded-lg border bg-card p-2 text-sm">
          <summary className="cursor-pointer py-2 font-semibold">
            Learning plan and feedback
          </summary>
          <PlanSummary plan={plan} />
          <label className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              checked={includePlan}
              onChange={(e) => setIncludePlan(e.target.checked)}
            />
            Include this summary in print
          </label>
        </details>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Go to page"
          className={style}
          value={index}
          onChange={(e) => {
            setRedo([]);
            setUndo([]);
            select(Number(e.target.value));
          }}
        >
          {pages.map((p, i) => (
            <option key={i} value={i}>
              Page {i + 1}
              {p.text.trim() ? " · " + p.text.trim().slice(0, 24) : ""}
            </option>
          ))}
        </select>
        <select
          aria-label="Page zoom"
          className={style}
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
        >
          {[100, 125, 150, 200].map((v) => (
            <option key={v} value={v}>
              {v}%
            </option>
          ))}
        </select>
        {!attempt && (
          <button
            type="button"
            className={style}
            aria-pressed={pan}
            onClick={() => setPan(!pan)}
          >
            {pan ? "Resume drawing" : "Pan / scroll"}
          </button>
        )}
      </div>
      <fieldset disabled={busy} className="min-w-0 space-y-3">
        {!attempt && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Drawing mode"
              value={mode}
              className={style}
              onChange={(e) => {
                setPan(false);
                setMode(e.target.value);
              }}
            >
              <option value="free">Freehand</option>
              <option value="line">Straight line</option>
              <option value="box">Rectangle</option>
            </select>
            {(Object.keys(palette) as Tool[]).map((t) => (
              <button
                type="button"
                className={style + " capitalize"}
                key={t}
                aria-pressed={tool === t}
                onClick={() => {
                  setPan(false);
                  setTool(t);
                }}
              >
                {t}
              </button>
            ))}
            <button
              type="button"
              className={style}
              disabled={!undo.length}
              onClick={() => {
                setRedo([...redo, page.ink]);
                edit({ ink: undo[undo.length - 1] });
                setUndo(undo.slice(0, -1));
              }}
            >
              Undo
            </button>
            <button
              type="button"
              className={style}
              disabled={!redo.length}
              onClick={() => {
                setUndo([...undo, page.ink]);
                edit({ ink: redo[redo.length - 1] });
                setRedo(redo.slice(0, -1));
              }}
            >
              Redo
            </button>
            <select
              className={style}
              aria-label="Pen width"
              value={width}
              onChange={(e) => setWidth(Number(e.target.value))}
            >
              <option value={1.5}>Fine</option>
              <option value={3}>Medium</option>
              <option value={6}>Bold</option>
            </select>
            <select
              className={style}
              aria-label="Paper"
              value={page.paper}
              onChange={(e) => edit({ paper: e.target.value })}
            >
              {["Grid", "Ruled", "Plain"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <label className="inline-flex min-h-11 items-center gap-2 p-2 text-sm">
              <input type="checkbox" checked={pressure} onChange={e=>setPressure(e.target.checked)}/> Set width from initial pen pressure
            </label>
            {tool === "eraser" && (
              <label className="p-2 text-sm">
                <input
                  type="checkbox"
                  checked={strokeErase}
                  onChange={(e) => setStrokeErase(e.target.checked)}
                />{" "}
                Erase whole stroke on tap
              </label>
            )}
            <label className="p-2 text-sm">
              <input
                type="checkbox"
                checked={pen}
                onChange={(e) => setPen(e.target.checked)}
              />{" "}
              Stylus only
            </label>
          </div>
        )}
        <div className={split?"grid min-w-0 items-start gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,18rem),1fr))]":"grid min-w-0 grid-cols-1 gap-3"}>
        <div
          className="max-h-[68dvh] w-full overflow-auto rounded-lg border"
          tabIndex={0}
          role="region"
          aria-label="Notebook paper"
        >
          <div
            style={{ width: zoom + "%" }}
            className={
              attempt || pan ? "" : "touch-none select-none cursor-crosshair"
            }
            onPointerDown={(e) => draw(e, true)}
            onPointerMove={(e) => draw(e)}
            onPointerUp={e=>{
              if (active.current !== e.pointerId) return;
              draw(e);
              active.current=null;
            }}
            onPointerCancel={e=>{if(active.current===e.pointerId) active.current=null}}
            onLostPointerCapture={(e) => {
              if (e.pointerId === active.current) active.current = null;
            }}
          >
            <Sheet page={page} />
          </div>
        </div>
        <label className="block text-sm font-medium">
          Typed working
          <textarea
            className="mt-1 block w-full rounded-lg border bg-background p-3 text-base"
            rows={split?12:4}
            dir="auto"
            maxLength={8000}
            readOnly={!!attempt}
            value={page.text}
            onChange={(e) => edit({ text: e.target.value })}
          />
        </label>
        </div>
        {!attempt && (
          <details className="text-sm">
            <summary className="cursor-pointer py-3 font-semibold">
              Organise pages
            </summary>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={style}
                disabled={pages.length >= 20}
                onClick={() => {
                  const copy = pages.slice();
                  copy.splice(index + 1, 0, { ...page, ink: page.ink.slice() });
                  setPages(copy);
                  select(index + 1);
                  setRedo([]);
                  setUndo([]);
                  editNumber.current++;
                  change(true);
                  message("Page copied • waiting to save");
                }}
              >
                Duplicate page
              </button>
              <button
                type="button"
                className={style}
                disabled={index === 0}
                onClick={() => arrange(index - 1)}
              >
                Move earlier
              </button>
              <button
                type="button"
                className={style}
                disabled={index === pages.length - 1}
                onClick={() => arrange(index + 1)}
              >
                Move later
              </button>
              <button
                type="button"
                className={style}
                onClick={() => arrange(index, true)}
              >
                Delete page
              </button>
            </div>
          </details>
        )}
        {personal&&!attempt&&<VoiceNotes key={JSON.stringify([personal.role,personal.title])} role={personal.role} book={personal.title} saved={revision>0} pageText={page.text}
          append={text=>edit({text:[page.text,text].filter(Boolean).join('\n\n')})}/>}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={style}
            disabled={!index}
            onClick={() => {
              setRedo([]);
              setUndo([]);
              select(index - 1);
            }}
          >
            Previous
          </button>
          <button
            type="button"
            className={style}
            disabled={index === pages.length - 1}
            onClick={() => {
              setRedo([]);
              setUndo([]);
              select(index + 1);
            }}
          >
            Next
          </button>
          {!attempt && (
            <>
              <button
                type="button"
                className={style}
                disabled={pages.length >= 20}
                onClick={() => {
                  setRedo([]);
                  setUndo([]);
                  select(pages.length);
                  setPages([...pages, blank()]);
                  editNumber.current++;
                  change(true);
                  message("New page • save your draft");
                }}
              >
                Add page
              </button>
              <button
                type="button"
                className={style}
                disabled={!dirty}
                onClick={() => run("save")}
              >
                Save draft
              </button>
            </>
          )}
        </div>
        {!personal && !attempt && canSubmit && (
          <div className="flex flex-wrap items-center gap-3">
            <label>
              <input
                type="checkbox"
                checked={help}
                onChange={(e) => setHelp(e.target.checked)}
              />{" "}
              Request help
            </label>
            <button
              type="button"
              className={style}
              disabled={
                dirty ||
                !revision ||
                !pages.some((p) => p.ink.length || p.text.trim())
              }
              onClick={() => {
                if (confirm("Send all saved pages to your tutor for review?"))
                  void run("submit");
              }}
            >
              Send saved notebook
            </button>
          </div>
        )}
      </fieldset>
      <p className="text-sm font-medium" role="status">
        {status}
      </p>
      <div hidden>
        <div ref={print}>
          {includePlan && plan && <PlanSummary plan={plan} />}
          {pages.map((p, i) => (
            <article key={i}>
              <h3>
                UniPathway · {personal?.title ?? "Practice"} · {i + 1} /{" "}
                {pages.length}
              </h3>

              <Sheet page={p} />
              <p dir="auto">{p.text}</p>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
