import { useState } from "react";
import { academyCatalogue } from "./academyCatalogue";
type Unit = { title: string; description: string };
const site: string = "pk";
const de = site === "de";
export default function AcademyPicker({
  apply,
}: {
  apply: (title: string, body: string) => void;
}) {
  const [code, select] = useState("");
  const [units, set] = useState<Unit[]>([]);
  const [loading, busy] = useState(false);
  const [issue, error] = useState(false);
  const [index, pick] = useState("");
  const chosen = index !== "" ? units[Number(index)] : undefined;
  const course = academyCatalogue.find((row) => row.code === code);
  function load(value: string) {
    select(value);
    set([]);
    pick("");
    error(false);
  }
  return (
    <details className="my-3 rounded-xl border bg-card p-4 md:col-span-2">
      <summary className="cursor-pointer font-semibold">
        {de
          ? "Luftfahrt und Tourismus · Unterrichtsmaterial"
          : "Aviation and travel · Teaching materials"}
      </summary>
      <p className="my-3 text-sm">
        {de
          ? "Englische Vorlage prüfen und vor der Freigabe anpassen."
          : "Choose a lesson, workshop or practice paper. Review the text before saving. This replaces the activity title and instructions."}
      </p>
      <label>
        {de ? "Kurs" : "Course"}
        <select
          disabled={loading}
          className="mb-3 block min-h-11 w-full rounded-lg border bg-background px-2"
          value={code}
          onChange={(e) => void load(e.target.value)}
        >
          <option value="">{de ? "Kurs wählen" : "Choose a course"}</option>
          {academyCatalogue.map((row) => (
            <option key={row.code} value={row.code}>
              {row.code} · {row.title}
            </option>
          ))}
        </select>
      </label>
      {loading && (
        <p role="status">
          {de ? "Material wird geladen…" : "Loading materials…"}
        </p>
      )}
      {issue && <p role="alert">Select a valid staff pack for this course.</p>}
      {code && !units.length && (
        <label className="mt-2 block">
          Load a staff course pack for {code}
          <input
            type="file"
            className="block w-full"
            accept=".json"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              busy(true);
              try {
                if (file.size > 300000) throw Error();
                const pack = JSON.parse(await file.text());
                if (
                  pack.code !== code ||
                  !Array.isArray(pack.units) ||
                  !pack.units.length ||
                  pack.units.length > 100
                )
                  throw Error();
                const rows = pack.units.map((v: unknown) => {
                  if (
                    !Array.isArray(v) ||
                    v.length !== 2 ||
                    typeof v[0] !== "string" ||
                    typeof v[1] !== "string" ||
                    !v[0].trim() ||
                    !v[1].trim() ||
                    v[0].length > 145 ||
                    v[1].length > 9000
                  )
                    throw Error();
                  return { title: v[0], description: v[1] };
                });
                set(rows);
                error(false);
              } catch {
                error(true);
              } finally {
                busy(false);
              }
            }}
          />
        </label>
      )}
      {!!units.length && (
        <label>
          {de ? "Einheit" : "Teaching unit"}
          <select
            className="block min-h-11 w-full rounded-lg border bg-background px-2"
            value={index}
            onChange={(e) => pick(e.target.value)}
          >
            <option value="">
              {de ? "Einheit wählen" : "Choose an activity"}
            </option>
            {units.map((u, i) => (
              <option key={i} value={i}>
                {u.title}
              </option>
            ))}
          </select>
        </label>
      )}
      {course && chosen && (
        <>
          <p className="my-4 max-h-64 overflow-auto whitespace-pre-wrap break-words text-sm">
            {chosen.description}
          </p>
          <button
            type="button"
            className="min-h-11 rounded-lg bg-primary px-4 text-primary-foreground"
            onClick={() =>
              apply(
                code + " · " + chosen.title,
                course.title + "\n\n" + chosen.description,
              )
            }
          >
            {de ? "Vorlage übernehmen" : "Use in draft"}
          </button>
        </>
      )}
    </details>
  );
}
