import { PackageReview } from "./PackageReview";
import { useRef, useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
const institution: string = "unipathway";
const german = institution === "traindirekt";
const t = (en: string, de: string) => (german ? de : en);
const field =
  "block min-h-11 w-full min-w-0 rounded-lg border bg-background px-3 text-base";
const button =
  "min-h-11 rounded-lg border bg-background px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-primary";
type Edition = {
  id: string;
  title: string;
  count: number;
  revision: number;
  version: string;
  copied: number;
};
const sections = [
  ["objective", "Objective", "Lernziel"],
  ["explanation", "Explanation", "Erklärung"],
  ["workedExample", "Worked example", "Beispiel"],
  ["activity", "Activity", "Übung"],
  ["lab", "Lab", "Labor"],
  ["quiz", "Practice question", "Wissensfrage"],
  ["homework", "Homework", "Hausaufgabe"],
  ["revision", "Revision", "Wiederholung"],
  ["reading", "Reading", "Lektüre"],
] as const;
type Lesson = Record<(typeof sections)[number][0], string> & {
  title: string;
  slides: { title: string; body: string; support: string }[];
};
type Detail = {
  id: string;
  ordinal: number;
  revision: number;
  lesson: Lesson;
  draft: string | null;
  at: string | null;
};
type Props = {
  target: string;
  label: string;
  role: string;
  changed: () => void;
  disabled?: boolean;
};
type Service = {
  rpc: (
    name: string,
    args: { p: Record<string, unknown> },
  ) => Promise<{ data: unknown; error: unknown }>;
};
const id = (s: unknown) =>
  typeof s === "string" &&
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(s);
function verified(x: Detail, d: Edition, n: number) {
  const l = x?.lesson;
  return (
    x?.id === d.id &&
    x.ordinal === n &&
    x.revision === d.revision &&
    typeof l?.title === "string" &&
    sections.every(([k]) => typeof l[k] === "string") &&
    Array.isArray(l.slides) &&
    l.slides.length === 6 &&
    l.slides.every(
      (s) =>
        s && [s.title, s.body, s.support].every((v) => typeof v === "string"),
    ) &&
    ((x.draft === null && x.at === null) ||
      (id(x.draft) && !!x.at && Number.isFinite(Date.parse(x.at))))
  );
}
export default function CreatorInbox(props: Props) {
  return <Review key={JSON.stringify([props.role, props.target])} {...props} />;
}
function Review({ target, label, role, changed, disabled }: Props) {
  const [open, show] = useState(false),
    [busy, setBusy] = useState(false),
    [notice, say] = useState("");
  const [rows, list] = useState<Edition[]>(),
    [course, select] = useState<Edition>(),
    [page, setPage] = useState<Detail>();
  const [confirmed, confirm] = useState(false),
    [slide, move] = useState(0),
    live = useRef(true),
    locked = useRef(false);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  async function call<T>(action: string, extra: Record<string, unknown> = {}) {
    const result = await (supabase as unknown as Service).rpc(
      "oq_review_course",
      { p: { institution, role, target, action, ...extra } },
    );
    if (!live.current || result.error || !result.data) throw Error();
    return result.data as T;
  }
  async function run(task: () => Promise<void>) {
    if (locked.current || disabled) return;
    locked.current = true;
    setBusy(true);
    say("");
    try {
      await task();
    } catch {
      if (live.current) {
        setPage(undefined);
        select(undefined);
        list(undefined);
        confirm(false);
        say(
          t(
            "Cannot confirm this record. Refresh and check your access, destination and latest version before retrying.",
            "Nicht bestätigt. Bitte Zugriff, Ziel und aktuelle Version prüfen und neu laden.",
          ),
        );
      }
    } finally {
      locked.current = false;
      if (live.current) setBusy(false);
    }
  }
  function load() {
    show(true);
    void run(async () => {
      list(undefined);
      select(undefined);
      setPage(undefined);
      confirm(false);
      const r = await call<Edition[]>("list");
      if (
        !Array.isArray(r) ||
        !r.every(
          (v) =>
            id(v?.id) &&
            typeof v.title === "string" &&
            typeof v.version === "string" &&
            Number.isInteger(v.revision) &&
            v.revision > 0 &&
            Number.isInteger(v.count) &&
            v.count >= 1 &&
            v.count <= 120 &&
            Number.isInteger(v.copied) &&
            v.copied >= 0 &&
            v.copied <= v.count,
        )
      )
        throw Error();
      list(r);
    });
  }
  function read(d: Edition, n: number) {
    void run(async () => {
      setPage(undefined);
      select(d);
      confirm(false);
      move(0);
      const x = await call<Detail>("read", {
        event: d.id,
        revision: d.revision,
        ordinal: n,
      });
      if (!verified(x, d, n)) throw Error();
      setPage(x);
    });
  }
  function copy() {
    if (!course || !page || page.draft || !confirmed) return;
    void run(async () => {
      const args = {
        event: course.id,
        revision: course.revision,
        ordinal: page.ordinal,
      };
      const r = await call<Omit<Detail, "lesson"> & { target: string }>(
        "copy",
        { ...args, confirmed: true },
      );
      if (
        !id(r.draft) ||
        r.target !== target ||
        r.ordinal !== args.ordinal ||
        r.id !== args.event ||
        r.revision !== args.revision
      )
        throw Error();
      const x = await call<Detail>("read", args);
      if (
        !verified(x, course, args.ordinal) ||
        r.draft !== x.draft ||
        r.at !== x.at
      )
        throw Error();
      setPage(x);
      confirm(false);
      list((old) =>
        old?.map((d) =>
          d.id === course.id
            ? { ...d, copied: Math.min(d.count, d.copied + 1) }
            : d,
        ),
      );
      say(
        t(
          "Private draft confirmed. Independent review is still required.",
          "Entwurf bestätigt. Die unabhängige Prüfung steht noch aus.",
        ),
      );
      changed();
    });
  }
  const current = page?.lesson.slides[slide];
  return (
    <section
      className="my-4 min-w-0 space-y-3 rounded-2xl border bg-card p-4 text-sm [overflow-wrap:anywhere]"
      aria-label={t("Course creator", "Kurseditor")}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-lg font-bold">
            {t("Course creator", "Kurseditor")}
          </h3>
          <p className="text-muted-foreground">
            {t("Private drafts for", "Private Entwürfe für")} {label}
          </p>
        </div>
        <button
          type="button"
          className={button}
          aria-expanded={open}
          disabled={busy || disabled}
          onClick={() => (open ? show(false) : load())}
        >
          {open
            ? t("Close", "Schließen")
            : t("Review incoming classes", "Unterricht prüfen")}
        </button>
      </div>
      {open && (
        <>
          <p>
            {t(
              "Review the material and its permitted use before copying a class. This creates a private draft only.",
              "Material und Nutzungsrechte vor dem Kopieren prüfen. Es entsteht nur ein privater Entwurf.",
            )}
          </p>
          <button
            type="button"
            className={button}
            disabled={busy || disabled}
            onClick={load}
          >
            {t("Refresh inbox", "Eingang aktualisieren")}
          </button>
          <p role="status">
            {busy
              ? t("Checking access and version…", "Zugriff und Version prüfen…")
              : notice}
          </p>
          {rows && !disabled && !busy && <PackageReview school="UniPathway" de={german} />}
          {rows?.length === 0 && (
            <p>
              {t(
                "No courses received. Ask your content lead to check the destination and review status.",
                "Keine Kurse eingegangen. Bitte Ziel und Prüfstatus kontrollieren.",
              )}
            </p>
          )}
          <fieldset className="min-w-0 space-y-4" disabled={busy || disabled}>
            <div className="grid gap-2 sm:grid-cols-2">
              {rows?.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  aria-pressed={course?.id === d.id}
                  className={
                    button +
                    " min-w-0 text-left aria-pressed:border-primary aria-pressed:bg-primary/5"
                  }
                  onClick={() => read(d, 1)}
                >
                  <strong className="block">{d.title}</strong>
                  {d.version} · v{d.revision} · {d.copied}/{d.count}{" "}
                  {t("copied", "kopiert")}
                </button>
              ))}
            </div>
            {course && page && current && (
              <>
                <label className="block">
                  {t("Class", "Unterrichtseinheit")}
                  <select
                    className={field}
                    value={page.ordinal}
                    onChange={(e) => read(course, Number(e.target.value))}
                  >
                    {Array.from({ length: course.count }, (_, i) => (
                      <option value={i + 1} key={i}>
                        {i + 1} / {course.count}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button type="button" className={button} disabled={page.ordinal <= 1} onClick={() => read(course, page.ordinal - 1)}>
                    {t("Previous class", "Vorherige Unterrichtseinheit")}
                  </button>
                  <button type="button" className={button} disabled={page.ordinal >= course.count} onClick={() => read(course, page.ordinal + 1)}>
                    {t("Next class", "Nächste Unterrichtseinheit")}
                  </button>
                </div>
                <h4 aria-live="polite" className="text-lg font-bold" dir="auto">
                  {page.lesson.title}
                </h4>
                <p dir="auto">{page.lesson.objective}</p>
                <article
                  className="space-y-3 rounded-xl border bg-muted/30 p-4"
                  aria-live="polite"
                >
                  <span className="font-semibold">
                    {t("Slide", "Folie")} {slide + 1} / 6
                  </span>
                  <h5 className="font-bold" dir="auto">
                    {current.title}
                  </h5>
                  <p className="whitespace-pre-wrap" dir="auto">
                    {current.body}
                  </p>
                  <p className="text-muted-foreground" dir="auto">
                    {current.support}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className={button}
                      disabled={slide === 0}
                      onClick={() => move(slide - 1)}
                    >
                      {t("Previous slide", "Zurück")}
                    </button>
                    <button
                      type="button"
                      className={button}
                      disabled={slide === 5}
                      onClick={() => move(slide + 1)}
                    >
                      {t("Next slide", "Weiter")}
                    </button>
                  </div>
                </article>
                {sections.slice(1).map(([k, en, de]) => (
                  <details
                    key={page.id + page.ordinal + k}
                    className="border-b"
                  >
                    <summary className="cursor-pointer py-3 font-semibold">
                      {t(en, de)}
                    </summary>
                    <p className="whitespace-pre-wrap pb-3" dir="auto">
                      {page.lesson[k]}
                    </p>
                  </details>
                ))}
                {page.draft ? (
                  <p className="rounded-lg border p-3">
                    {t("Draft reference", "Entwurfsnummer")} {page.draft} ·{" "}
                    {new Date(page.at!).toLocaleString(
                      german ? "de-DE" : "en-GB",
                    )}
                  </p>
                ) : (
                  <>
                    <label className="flex min-h-11 items-center gap-2">
                      <input
                        type="checkbox"
                        checked={confirmed}
                        onChange={(e) => confirm(e.target.checked)}
                      />
                      {t(
                        "I reviewed this class and the destination",
                        "Ich habe Lerninhalt und Ziel geprüft",
                      )}{" "}
                      · {label}
                    </label>
                    <button
                      type="button"
                      className={
                        button +
                        " bg-primary text-primary-foreground hover:bg-primary/90"
                      }
                      disabled={!confirmed}
                      onClick={copy}
                    >
                      {t(
                        "Copy to private draft",
                        "Als privaten Entwurf speichern",
                      )}
                    </button>
                  </>
                )}
              </>
            )}
          </fieldset>
        </>
      )}
    </section>
  );
}
