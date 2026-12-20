import { useEffect, useRef, useState, type PointerEvent } from "react";
import { db } from "@/lib/db";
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
const blank = (): Page => ({ paper: "Ruled", text: "", ink: [] });
const style =
  "min-h-11 rounded-lg border bg-background px-3 py-2 text-sm font-semibold hover:bg-accent disabled:opacity-50 aria-pressed:bg-primary aria-pressed:text-primary-foreground";
function Sheet({ page }: { page: Page }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 800 600"
      className="block w-full bg-white"
    >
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
      {page.ink.map(({ color, points, width }, i) => (
        <polyline
          key={i}
          points={points}
          fill="none"
          stroke={palette[color]}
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
export default function TaskNotebook({
  task,
  attempt,
  onSubmitted,
  canSubmit = false,
}: {
  task: string;
  attempt?: string;
  onSubmitted?: () => void;
  canSubmit?: boolean;
}) {
  const [open, setOpen] = useState(false),
    [pages, setPages] = useState<Page[]>([]),
    [index, select] = useState(0),
    [revision, setRevision] = useState(0),
    [tool, setTool] = useState<Tool>("navy"),
    [redo, setRedo] = useState<Stroke[]>([]),
    [width, setWidth] = useState(3),
    [pen, setPen] = useState(false),
    [help, setHelp] = useState(false);
  const [status, message] = useState(""),
    [dirty, change] = useState(false),
    [busy, lock] = useState(false);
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
          const { data, error } = await db.rpc("uni_notebook", {
            p_task: task,
            p_action: "save",
            p_revision: revision,
            p_pages: pages,
          });
          if (error || data?.revision !== revision + 1) throw Error();
          setRevision(data.revision);
          if (generation === editNumber.current) {
            change(false);
            message("Saved in your learning plan • revision " + data.revision);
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
  }, [dirty, busy, attempt, task, pages, revision, pulse]);
  async function run(action: "read" | "save" | "submit") {
    if (busy || autoSaving.current) return;
    lock(true);
    message("Checking your learning plan…");
    try {
      const { data, error } = await db.rpc("uni_notebook", {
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
            : "Could not confirm this action. Check access and connectivity. Your typed practice form is still available.",
        );
        return;
      }
      if (action === "read") {
        if (data.pages && !Array.isArray(data.pages)) throw Error();
        setPages(data.pages ?? [blank()]);
        select(0);
        setOpen(true);
        setRedo([]);
        setHelp(false);
      } else if (action === "submit") {
        if (!data.attempt) throw Error();
        message("Sent for tutor review");
        onSubmitted?.();
        return;
      }
      failedAuto.current = false;
      setRevision(data.revision);
      change(false);
      message(
        attempt
          ? "Submitted copy • revision " + data.revision
          : data.revision
            ? "Saved in your learning plan • revision " + data.revision
            : "New private draft",
      );
    } catch {
      message("No confirmation received. Recheck your plan before retrying.");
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
    if (attempt || busy || (pen && e.pointerType !== "pen")) return;
    const r = e.currentTarget.getBoundingClientRect();
    const coord = (n: number, max: number) =>
      Math.max(0, Math.min(max, Math.round(n * max)));
    const point =
      coord((e.clientX - r.left) / r.width, 800) +
      "," +
      coord((e.clientY - r.top) / r.height, 600);
    if (start) {
      if (active.current !== null) return;
      if (page.ink.length >= 1500) {
        message("This page is full. Add another page to continue drawing.");
        return;
      }
      active.current = e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);
      setRedo([]);
      edit({
        ink: [...page.ink, { color: tool, width, points: point + " " + point }],
      });
    } else if (e.pointerId === active.current) {
      setPages((old) =>
        old.map((p, i) =>
          i !== index
            ? p
            : {
                ...p,
                ink: p.ink.map((s, j) =>
                  j === p.ink.length - 1 && s.points.length < 59990
                    ? { ...s, points: s.points + " " + point }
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
    editNumber.current++;
    change(true);
    message("Draft changed • waiting to save");
  }
  function printPages() {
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
    if (print.current) w.document.body.append(print.current.cloneNode(true));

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
        <strong className="mr-auto">
          {attempt ? "Submitted notebook" : "My notebook"} · {index + 1} /{" "}
          {pages.length}
        </strong>
        <button type="button" className={style} onClick={printPages}>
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
              setPages([]);
            }
          }}
        >
          Close
        </button>
      </div>
      <fieldset disabled={busy} className="min-w-0 space-y-3">
        {!attempt && (
          <div className="flex flex-wrap items-center gap-2">
            {(Object.keys(palette) as Tool[]).map((t) => (
              <button
                type="button"
                className={style + " capitalize"}
                key={t}
                aria-pressed={tool === t}
                onClick={() => setTool(t)}
              >
                {t}
              </button>
            ))}
            <button
              type="button"
              className={style}
              disabled={!page.ink.length}
              onClick={() => {
                setRedo([...redo, page.ink[page.ink.length - 1]]);
                edit({ ink: page.ink.slice(0, -1) });
              }}
            >
              Undo
            </button>
            <button
              type="button"
              className={style}
              disabled={!redo.length}
              onClick={() => {
                edit({ ink: [...page.ink, redo[redo.length - 1]] });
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
        <div
          className={attempt ? "" : "touch-none select-none cursor-crosshair"}
          onPointerDown={(e) => draw(e, true)}
          onPointerMove={(e) => draw(e)}
          onLostPointerCapture={(e) => {
            if (e.pointerId === active.current) active.current = null;
          }}
        >
          <Sheet page={page} />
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
        <label className="block text-sm font-medium">
          Typed working
          <textarea
            className="mt-1 block w-full rounded-lg border bg-background p-3 text-base"
            rows={4}
            dir="auto"
            maxLength={8000}
            readOnly={!!attempt}
            value={page.text}
            onChange={(e) => edit({ text: e.target.value })}
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={style}
            disabled={!index}
            onClick={() => {
              setRedo([]);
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
        {!attempt && canSubmit && (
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
          {pages.map((p, i) => (
            <article key={i}>
              <h3>
                UniPathway · Practice · {i + 1} / {pages.length}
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
