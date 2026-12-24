import { it, vi, expect } from "vitest";
import { reviewedList, reviewedText } from "@/lib/learning/creatorHandover";
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db", () => ({ db: { rpc } }));
it("pins teaching text to the independently reviewed module and revision", async () => {
  const source = {
    id: "draft",
    revision: 3,
    module: "m",
    title: "Safe teaching",
  };
  rpc.mockResolvedValueOnce({ data: [source] });
  const [item] = await reviewedList("m");
  for (const data of [
    [],
    [{ ...source, module: "other", body: "x" }],
    [{ ...source, revision: 4, body: "x" }],
    [{ ...source, id: "other", body: "x" }],
  ]) {
    rpc.mockResolvedValueOnce({ data });
    await expect(reviewedText("m", item)).rejects.toThrow();
  }
  rpc.mockResolvedValueOnce({
    data: [{ ...source, body: "Instructor preview", extra: "not copied" }],
  });
  expect(await reviewedText("m", item)).toEqual({
    title: source.title,
    body: "Instructor preview",
  });
  expect(rpc).toHaveBeenLastCalledWith("uni_reviewed_creator_material", {
    p_module: "m",
    p_draft: "draft",
    p_revision: 3,
  });
});
