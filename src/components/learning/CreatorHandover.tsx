import { useState, useEffect, useRef } from "react";
import {
  reviewedList,
  reviewedText,
  type Handover,
} from "@/lib/learning/creatorHandover";
import { Button } from "@/components/ui/button";
type Props = {
  moduleId: string;
  prepare: (ref: Handover, body: string) => void;
};
export default function CreatorHandover({ moduleId, prepare }: Props) {
  const [rows, set] = useState<Handover[]>(),
    [busy, lock] = useState(false),
    [notice, say] = useState("");
  const live = useRef(false);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  async function read(item?: Handover) {
    if (busy) return;
    lock(true);
    say("");
    try {
      if (item) {
        const data = await reviewedText(moduleId, item);
        if (live.current) prepare(item, data.body);
      } else {
        const list = await reviewedList(moduleId);
        if (live.current) set(list);
      }
    } catch (e) {
      if (live.current) {
        set(undefined);
        say(e instanceof Error ? e.message : "Could not verify handover.");
      }
    } finally {
      if (live.current) lock(false);
    }
  }
  return (
    <section className="space-y-2 rounded-xl border bg-card p-4 text-sm">
      <h2 className="font-semibold">Reviewed teaching material</h2>
      <p>
        Preview a class checked by another staff member. Review its fit,
        accessibility and rights before saving a separate lesson draft.
      </p>
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={() => void read()}
      >
        Check available handovers
      </Button>
      <p role="status">
        {busy
          ? "Checking your teaching assignment…"
          : notice ||
            (rows?.length === 0
              ? "No current reviewed classes for this module."
              : "")}
      </p>
      {rows?.map((r) => (
        <button
          type="button"
          key={r.id}
          disabled={busy}
          className="block min-h-11 w-full rounded-lg border p-3 text-left hover:bg-muted [overflow-wrap:anywhere]"
          onClick={() => void read(r)}
        >
          Preview · {r.title} · v{r.revision}
        </button>
      ))}
    </section>
  );
}
