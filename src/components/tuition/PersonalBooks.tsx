import { useState } from "react";
import { db } from "@/lib/db";
import TaskNotebook, { type PrivateBook } from "./TaskNotebook";
const button =
  "min-h-11 rounded-xl border bg-background px-4 py-2 text-sm font-semibold hover:bg-accent disabled:opacity-60";
export default function PersonalBooks({
  role,
  lessonTitle,
}: {
  lessonTitle?: string;
  role: "student" | "lecturer";
}) {
  const [expanded, show] = useState(false),
    [loading, lock] = useState(false),
    [titles, list] = useState<string[]>([]),
    [name, setName] = useState(""),
    [status, say] = useState(""),
    [book, open] = useState<PrivateBook | null>(null);
  async function load(title?: string) {
    if (loading) return;
    show(true);
    lock(true);
    say("Opening notebooks…");
    try {
      const { data, error } = await db.rpc("uni_personal_book", {
        p_role: role,
        p_action: title ? "read" : "list",
        p_title: title ?? null,
      });
      if (error || !data) throw Error();
      if (title) {
        if (
          !Number.isInteger(data.revision) ||
          (data.pages !== null &&
            (!Array.isArray(data.pages) || !data.pages.length))
        )
          throw Error();
        open({ role, title, pages: data.pages, revision: data.revision });
        setName("");
      } else {
        if (!Array.isArray(data.titles)) throw Error();
        list(data.titles);
      }
      say("");
    } catch {
      say("Could not open notebooks. Verify your session and retry.");
    } finally {
      lock(false);
    }
  }
  return (
    <section
      aria-label="Personal notebooks"
      className="mb-4 min-w-0 rounded-2xl border bg-card p-2 sm:p-3"
    >
      {book ? (
        <TaskNotebook
          task=""
          personal={book}
          onClose={() => {
            open(null);
            void load();
          }}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {lessonTitle && <button type="button" className={button} disabled={loading} onClick={() => void load(lessonTitle)}>Open {lessonTitle} notebook</button>}
            <button
              type="button"
              className={button}
              disabled={loading}
              aria-expanded={expanded}
              onClick={() => (expanded ? show(false) : void load())}
            >
              {expanded ? "Hide notebooks" : "My notebooks"}
            </button>
            <span className="text-sm text-muted-foreground">
              {role === "student"
                ? "Private study notes"
                : "Private teaching notes"}{" "}
              · Stylus or keyboard
            </span>
          </div>
          {expanded && (
            <div className="mt-3 space-y-3">
              <p className="text-sm">
                Use one book per subject or class. Save the first page to keep
                it. Only you can see these notes. Use a learning activity to
                share work for review.
              </p>
              <form
                className="flex flex-wrap gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (name.trim()) void load(name.trim());
                }}
              >
                <input
                  aria-label="Notebook title"
                  dir="auto"
                  maxLength={80}
                  className="min-h-11 min-w-0 flex-1 rounded-xl border bg-background px-3"
                  placeholder={
                    role === "student"
                      ? "e.g. IELTS writing"
                      : "e.g. Maths · Year 10"
                  }
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <button
                  className={button}
                  disabled={
                    loading ||
                    !name.trim() ||
                    (!titles.includes(name.trim()) && titles.length >= 100)
                  }
                >
                  Open or create
                </button>
              </form>
              <p role="status" className="text-sm">
                {status ||
                  (titles.length
                    ? titles.length + " / 100 books · recently saved first"
                    : "No saved notebooks yet.")}
              </p>
              {status && !loading && (
                <button
                  type="button"
                  className={button}
                  onClick={() => void load()}
                >
                  Retry
                </button>
              )}
              <div className="grid max-h-64 gap-2 overflow-auto sm:grid-cols-2 lg:grid-cols-3">
                {titles.map((title) => (
                  <button
                    dir="auto"
                    disabled={loading}
                    type="button"
                    key={title}
                    className={button + " text-start [overflow-wrap:anywhere]"}
                    onClick={() => void load(title)}
                  >
                    {title}
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
