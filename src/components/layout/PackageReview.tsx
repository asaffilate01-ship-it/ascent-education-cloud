import { MicrosoftReview } from "./MicrosoftReview";
import { useRef, useState } from "react";
import { inspect } from "./inspectPackage";
export function PackageReview({ school, de }: { school: string; de: boolean }) {
  const t = (a: string, b: string) => (de ? b : a);
  const [result, setResult] = useState<Awaited<ReturnType<typeof inspect>>>();
  const [current, move] = useState(0);
  const [status, say] = useState("");
  const request = useRef(0);
  const slide = result?.slides[current];
  const button =
    "min-h-11 rounded-lg border bg-background px-4 font-semibold disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-primary";
  return (
    <details className="min-w-0 rounded-xl border bg-muted/30 p-4">
      <summary className="cursor-pointer font-semibold">
        {t(
          "Review a SCORM ZIP on this device",
          "SCORM-ZIP auf diesem Gerät prüfen",
        )}
      </summary>
      <MicrosoftReview key={school} school={school} de={de} />
      <p className="my-3">
        {t(
          "Check the manifest and preview local studio slide text. No scripts run, no upload or course changes. This does not verify compliance or usage rights.",
          "Manifest und Folientexte lokaler Studio-Pakete prüfen. Keine Skriptausführung, kein Upload und keine Kursänderung. Konformität und Nutzungsrechte separat prüfen.",
        )}
      </p>
      <label className="block">
        {t("Choose a ZIP up to 32 MiB", "ZIP bis 32 MiB auswählen")}
        <input
          className="mt-2 block min-h-11 max-w-full"
          type="file"
          accept=".zip"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            const id = ++request.current;
            setResult(undefined);
            move(0);
            say(t("Reading…", "Lesen…"));
            try {
              const report = await inspect(file, school);
              if (id === request.current) {
                setResult(report);
                say("");
              }
            } catch {
              if (id === request.current)
                say(
                  t(
                    "Cannot read this package. Check the destination, format and root manifest.",
                    "Paket nicht lesbar. Ziel, Format und Manifest im Stammverzeichnis prüfen.",
                  ),
                );
            }
          }}
        />
      </label>
      <div role="status">
        {status}
        {result && (
          <p>
            SCORM {result.version} · {result.launches}{" "}
            {t("launch resources", "Startressourcen")} · {result.title}
            {result.aatLessons > 0 && (
              <span className="mt-2 block font-medium">
                {t("AAT file matched", "AAT-Datei geprüft")} · {result.aatLessons} × 90 min.
                {" "}{t("Private review only. Academic approval pending.",
                  "Nur zur internen Prüfung. Fachliche Freigabe steht aus.")}
              </span>
            )}
          </p>
        )}
      </div>
      {result && slide && (
        <article className="mt-3 break-words [overflow-wrap:anywhere] space-y-3 rounded-xl bg-card p-4">
          <p>
            {t("Text preview", "Textvorschau")} · {current + 1} /{" "}
            {result.slides.length}
          </p>
          {result.slides.length > 1 && (
            <label className="block">
              {t("Go to lesson", "Zur Unterrichtseinheit")}
              <select
                className="mt-2 block min-h-11 w-full rounded-lg border bg-background p-2"
                value={slide.start}
                onChange={(e) => move(Number(e.target.value))}
              >
                {result.slides.map((x, i) =>
                  i === x.start ? (
                    <option value={i} key={i}>
                      {x.lesson}
                    </option>
                  ) : null,
                )}
              </select>
            </label>
          )}
          <div aria-live="polite" dir="auto">
            <p>{slide.lesson}</p>
            <h4 className="text-lg font-semibold">{slide.title}</h4>
            <p className="whitespace-pre-wrap">{slide.body}</p>
            <p className="mt-2 text-muted-foreground">{slide.support}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={button}
              disabled={!current}
              onClick={() => move(current - 1)}
            >
              {t("Previous slide", "Vorherige Folie")}
            </button>
            <button
              type="button"
              className={button}
              disabled={current + 1 >= result.slides.length}
              onClick={() => move(current + 1)}
            >
              {t("Next slide", "Nächste Folie")}
            </button>
            <button
              type="button"
              className={button}
              onClick={() => setResult(undefined)}
            >
              {t("Clear preview", "Vorschau löschen")}
            </button>
          </div>
        </article>
      )}
    </details>
  );
}
