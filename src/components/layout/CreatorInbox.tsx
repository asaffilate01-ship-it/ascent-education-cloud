import {destinationIssue, reconcileClassChecks, type ClassCheck} from "@/lib/learning/creatorCheck";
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
  identityHold?: boolean;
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
  code?: string;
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
function textFits(value:unknown, limit:number, min=1) {
  return typeof value==="string" && value.trim().length>=min && Array.from(value).length<=limit;
}
function verified(x: Detail, d: Edition, n: number) {
  const l = x?.lesson;
  return (
    x?.id === d.id &&
    x.ordinal === n &&
    x.revision === d.revision &&
    textFits(l?.title,150,2) &&
    sections.every(([k]) => textFits(l[k],3000)) &&
    Array.isArray(l.slides) &&
    l.slides.length >= 3 && l.slides.length <= 30 &&
    l.slides.every(
      (s) =>
        s && [s.title, s.body, s.support].every((v) => textFits(v,400)),
    ) &&
    ((x.draft === null && x.at === null) ||
      (id(x.draft) && !!x.at && Number.isFinite(Date.parse(x.at))))
  );
}
export default function CreatorInbox(props: Props) {
  return <Review key={JSON.stringify([props.role, props.target])} {...props} />;
}
function Review({ target, label, code, role, changed, disabled }: Props) {
  const [open, show] = useState(false),
    [busy, setBusy] = useState(false),
    [notice, say] = useState("");
  const [rows, list] = useState<Edition[]>(),
    [course, select] = useState<Edition>(),
    [page, setPage] = useState<Detail>();
  const [slideTotal,setSlideTotal]=useState(0);
  const [overview, setOverview] = useState<ReturnType<typeof reconcileClassChecks>>();
  const [progress, setProgress] = useState(0);
  const dedicated = code === "UP-SCH-TUITION-0478";
  const incoming0478 = course?.title === "Cambridge IGCSE Computer Science 0478";
  const identityHold = course?.identityHold === true || (incoming0478 && course?.identityHold !== false);
  const mismatch = course && (destinationIssue(course.title,label,code) ||
    (incoming0478 !== dedicated ? "Choose the dedicated 0478 module only for the matching Cambridge Computer Science edition." : "") ||
    (identityHold ? "Course identity review pending. You can inspect every class, but copying is on hold until an independent release is verified." : ""));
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
        setOverview(undefined);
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
      if (live.current) setProgress(0);
      locked.current = false;
      if (live.current) setBusy(false);
    }
  }
  function validateRows(r: Edition[]) {
      if (
        !Array.isArray(r) ||
        new Set(r.map(v=>v?.id)).size!==r.length ||
        !r.every(
          (v) =>
            id(v?.id) &&
            textFits(v.title,300) &&
            typeof v.version === "string" &&
            Number.isInteger(v.revision) &&
            v.revision > 0 &&
            Number.isInteger(v.count) &&
            v.count >= 1 &&
            v.count <= 120 &&
            (v.identityHold === undefined || typeof v.identityHold === "boolean") &&
            Number.isInteger(v.copied) &&
            v.copied >= 0 &&
            v.copied <= v.count,
        )
      )
        throw Error();
  }
  function older() {
    if (!rows?.length || !more) return
    const previous = rows
    void run(async () => {
      const next = await call<Edition[]>("list",{before:previous[previous.length-1].id})
      validateRows(next)
      const joined = [...previous,...next]
      if (new Set(joined.map(row=>row.id)).size!==joined.length) {
        setMore(false)
        say(t("No additional page available. Check receiver version.","Keine weitere Seite verfügbar. Empfangsversion prüfen."))
        return
      }
      setMore(next.length===100)
      list(joined)
    })
  }
  const [more, setMore] = useState(false)
  const [query, setQuery] = useState("")
  function load() {
    show(true);
    void run(async () => {
      setOverview(undefined);
      list(undefined);
      select(undefined);
      setPage(undefined);
      confirm(false);
      const r = await call<Edition[]>("list");
      validateRows(r);
      setQuery("")
      setMore(r.length===100)
      list(r);
    });
  }
  function read(d: Edition, n: number) {
    void run(async () => {
      setPage(undefined);
      if (course?.id !== d.id) setOverview(undefined);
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
  function checkEdition(d: Edition) {
    void run(async () => {
      confirm(false);
      setOverview(undefined);
      const checks: ClassCheck[] = [];
      let totalSlides=0;
      let currentPage: Detail | undefined;
      for (let ordinal=1; ordinal<=d.count; ordinal++) {
        if (!live.current) return;
        setProgress(ordinal);
        const detail = await call<Detail>("read",{event:d.id,revision:d.revision,ordinal});
        if (!verified(detail,d,ordinal)) throw Error();
        if (page?.ordinal===ordinal) currentPage=detail;
        totalSlides+=detail.lesson.slides.length;
        checks.push({ordinal,title:detail.lesson.title,draft:detail.draft});
      }
      const checked=reconcileClassChecks(checks,d.count,d.copied);
      setPage(currentPage);
      setSlideTotal(totalSlides);
      setOverview(checked);
      say("Class structure and local copies checked. Academic approval and the central release are separate.");
    });
  }
  function copy() {
    if (!course || !page || page.draft || mismatch || !confirmed) return;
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
      setOverview(undefined);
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
              ? progress && course ? `Checking class ${progress} of ${course.count}` : t("Checking access and version…", "Zugriff und Version prüfen…")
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
              {rows && rows.length>10 && <input type="search" className="min-h-11 rounded border bg-background px-3" aria-label={t("Search loaded drafts","Geladene Entwürfe suchen")} placeholder={t("Search loaded drafts","Geladene Entwürfe suchen")} value={query} onChange={e=>setQuery(e.target.value)}/>}
              {rows && more && <button type="button" className={button} onClick={older}>{t("Load older drafts","Ältere Entwürfe laden")}</button>}
              {rows?.filter(d=>(d.title+" "+d.version).toLowerCase().includes(query.trim().toLowerCase())).map((d) => (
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
                  {d.identityHold && <span className="block text-sm font-semibold">Identity hold · review only</span>}
                  {d.version} · v{d.revision} · {d.copied}/{d.count}{" "}
                  {t("copied", "kopiert")}
                </button>
              ))}
            </div>
            {course && page && current && (
              <>
                <div className="min-w-0 space-y-2 rounded-xl border bg-secondary/40 p-3">
                  <h4 className="font-semibold">Edition review</h4>
                  <p>{course.title} · {course.version} · revision {course.revision}</p>
                  <p>Destination · {label} {code}</p>
                  {mismatch && <p role="alert" className="font-semibold text-destructive">{mismatch}</p>}
                  <button type="button" className={button} onClick={()=>checkEdition(course)}>Check all classes</button>
                  {overview && <>
                    <p className="font-semibold">{overview.length} {overview.length===1?"class":"classes"} · {slideTotal} slides · {overview.filter(x=>!x.copied).length} without a local copy</p>
                    <ol aria-label="Edition classes" className="max-h-64 space-y-1 overflow-auto">
                      {overview.map(row=><li key={row.ordinal}>
                        <button type="button" className="flex min-h-11 w-full flex-wrap items-center justify-between gap-2 rounded-lg border bg-background p-2 text-left hover:bg-accent aria-current:border-primary" aria-current={page.ordinal===row.ordinal?"step":undefined} onClick={()=>read(course,row.ordinal)}>
                          <span className="min-w-0">{row.ordinal}. {row.title}</span>
                          <span className="text-xs font-semibold">{row.copied?"Private copy":"No copy"}</span>
                        </button>
                      </li>)}
                    </ol>
                  </>}
                </div>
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
                    {t("Slide", "Folie")} {slide + 1} / {page.lesson.slides.length}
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
                      disabled={slide >= page.lesson.slides.length - 1}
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
                        disabled={!!mismatch}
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
                      disabled={!!mismatch || !confirmed}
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
