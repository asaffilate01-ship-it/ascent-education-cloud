// A syllabus number is only a routing check. It cannot establish academic approval.
export function destinationIssue(title: string, label: string, code = "") {
  const normalized = title.normalize("NFKC");
  if (!/\b(?:Cambridge|IGCSE|O[- ]Level)\b/i.test(normalized)) return "";
  const numbers = [...normalized.matchAll(/(?:^|[^0-9])([0-9]{4})(?![0-9])/g)]
    .map(m=>m[1]).filter(n=>!/^20[0-9]{2}$/.test(n));
  const destination = (label + " " + code).normalize("NFKC").split(/[^0-9]+/);
  if (numbers.length && !numbers.some(n=>destination.includes(n)))
    return "Check the syllabus number. The selected module does not identify " + numbers.join(" or ") + ". Choose the matching module before copying.";
  return "";
}

export type ClassCheck = { ordinal: number; title: string; draft: string | null };

export function reconcileClassChecks(rows: ClassCheck[], count: number, copied: number) {
  const receipts = rows.flatMap(r=>r.draft?[r.draft]:[]);
  if (rows.length!==count || rows.some((r,i)=>r.ordinal!==i+1) ||
      new Set(receipts).size!==receipts.length || receipts.length!==copied)
    throw Error("Refresh inbox");
  return rows.map(({ordinal,title,draft})=>({ordinal,title,copied:!!draft}));
}
