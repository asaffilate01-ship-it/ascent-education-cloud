import { useRef, useState } from "react";

type Entry = { org: string; exam: string; classes: number; scope: string; hashes: Record<string, string> };
const edition = "8aba923ba2630e4fffc90eeab216d7e6e8265c2b748319e185cc0b414a8024f7";
const formats = { scorm12: "SCORM 1.2", scorm2004: "SCORM 2004", xapi: "xAPI", cmi5: "cmi5" };
async function fingerprint(bytes: ArrayBuffer) {
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, "0")).join("");
}
export async function matchMicrosoft(school: string, catalogue: Blob, candidate: Blob) {
  if (school !== "UniPathway" || catalogue.size > 500000 || candidate.size > 33554432) throw Error();
  const index = await catalogue.arrayBuffer();
  if (![edition, "7d8da0c186b84128048f9c8f02b41aca463b9a59db85b0de89f613e68e89acb6"].includes(await fingerprint(index))) throw Error();
  const rows: Entry[] = JSON.parse(new TextDecoder().decode(index));
  const target = await fingerprint(await candidate.arrayBuffer());
  for (const row of rows) {
    if (row.org !== "unipathway") continue;
    for (const [key, label] of Object.entries(formats)) {
      if (row.hashes[key] === target)
        return [row.exam, label, row.classes + " × 90 min", row.scope].join(" · ");
    }
  }
  throw Error();
}

export function MicrosoftReview({ school, de }: { school: string; de: boolean }) {
  const t = (en: string, german: string) => de ? german : en;
  const [catalogue, setCatalogue] = useState<File>();
  const [message, setMessage] = useState("");
  const serial = useRef(0);
  return (
    <fieldset className="my-4 min-w-0 rounded-lg border bg-background p-4">
      <legend className="px-1 font-semibold">{t("Microsoft course check", "Microsoft-Kursprüfung")}</legend>
      <p className="text-sm">{t("Compare a learner ZIP with the review catalogue locally. No upload, launch or approval.", "Lernpaket lokal mit dem Prüfkatalog vergleichen. Kein Upload, Start oder Freigabe.")}</p>
      <label className="mt-3 block">{t("1. Review catalogue", "1. Prüfkatalog")} (catalogue.json)
        <input type="file" accept=".json" className="block min-h-11 w-full" onChange={e => {
          ++serial.current;
          setCatalogue(e.target.files?.[0]);
          setMessage("");
        }} />
      </label>
      <label className="block">{t("2. Learner package", "2. Lernpaket")} (SCORM, xAPI, cmi5)
        <input type="file" accept=".zip" className="block min-h-11 w-full" disabled={!catalogue} onChange={async e => {
          const n = ++serial.current;
          const file = e.target.files?.[0];
          e.target.value = "";
          setMessage("");
          if (!catalogue || !file) return;
          try {
            const match = await matchMicrosoft(school, catalogue, file);
            if (n === serial.current) setMessage(t("File matched for review", "Datei zur Prüfung bestätigt") + " · " + match);
          } catch {
            if (n === serial.current) setMessage(t("No match. Check the school, edition and file.", "Keine Übereinstimmung. Schule, Version und Datei prüfen."));
          }
        }} />
      </label>
      <output className="block break-words" aria-live="polite">{message}</output>
    </fieldset>
  );
}
