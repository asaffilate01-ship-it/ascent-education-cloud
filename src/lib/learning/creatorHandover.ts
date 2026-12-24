import { db } from "@/lib/db";
export type Handover = {
  id: string;
  module: string;
  revision: number;
  title: string;
};
function valid(h: Handover, module: string) {
  return (
    h?.module === module &&
    typeof h.title === "string" &&
    !!h.title.trim() &&
    h.title.length <= 150 &&
    typeof h.id === "string" &&
    !!h.id &&
    Number.isInteger(h.revision) &&
    h.revision > 0
  );
}
export async function reviewedList(module: string) {
  const { data, error } = await db.rpc("uni_reviewed_creator_material", {
    p_module: module,
  });
  if (
    error ||
    !Array.isArray(data) ||
    !data.every((h) => valid(h, module)) ||
    new Set(data.map((h) => h.id)).size !== data.length
  )
    throw Error(
      "Cannot confirm the handover list. Check your module assignment and session.",
    );
  return data as Handover[];
}
export async function reviewedText(module: string, selection: Handover) {
  const { data, error } = await db.rpc("uni_reviewed_creator_material", {
    p_module: module,
    p_draft: selection.id,
    p_revision: selection.revision,
  });
  const row = data?.[0];
  if (
    error ||
    !Array.isArray(data) ||
    data.length !== 1 ||
    !valid(row, module) ||
    row.id !== selection.id ||
    row.revision !== selection.revision ||
    row.title !== selection.title ||
    typeof row.body !== "string" ||
    !row.body.trim() ||
    row.body.length > 50000
  )
    throw Error(
      "This material is no longer confirmed for your module. Reload the reviewed list.",
    );
  return { title: row.title as string, body: row.body as string };
}
