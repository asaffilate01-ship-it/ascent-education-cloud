import { useState, useRef } from "react";
import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
type Note = { id: string; body: string; created: string };
export default function CandidateNotes({
  candidate,
  tenant,
}: {
  candidate: string;
  tenant: string;
}) {
  const [notes, set] = useState<Note[]>(),
    [body, edit] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState(false);
  const lock = useRef(false);
  async function read(save = false) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    fail(false);
    try {
      const { data, error } = await db.rpc("january_tutor_notes", {
        p_id: candidate,
        p_body: save ? body.trim() : null,
      });
      if (
        error ||
        data?.tenant !== tenant ||
        data.candidate !== candidate ||
        !Array.isArray(data.notes)
      )
        throw Error();
      set(data.notes);
      if (save) edit("");
    } catch {
      set(undefined);
      fail(true);
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  return (
    <section className="space-y-3 rounded-xl border p-4">
      <h3 className="font-bold">Private recruitment notes</h3>
      {error && (
        <p role="alert">Could not verify notes. Reload before resubmitting.</p>
      )}
      {!notes ? (
        <Button disabled={busy} variant="outline" onClick={() => void read()}>
          Load notes
        </Button>
      ) : (
        <>
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              void read(true);
            }}
          >
            <label>
              Interview or matching observations
              <textarea
                className="mt-2 block w-full rounded-lg border bg-background p-3"
                rows={3}
                maxLength={1500}
                required
                value={body}
                disabled={busy}
                onChange={(e) => edit(e.target.value)}
              />
            </label>
            <p className="text-sm">
              Visible to authorised HR staff and centre directors. Keep notes
              job-related and omit identity documents.
            </p>
            <Button disabled={busy || !body.trim()}>Save note</Button>
          </form>
          <div aria-live="polite">
            {notes.length ? "Latest notes (up to 50)" : "No notes yet."}
            {notes.map((n) => (
              <article
                key={n.id}
                className="mt-2 whitespace-pre-wrap border-t pt-2"
              >
                <time className="block text-sm">
                  {new Date(n.created).toLocaleString("en-GB")}
                </time>
                {n.body}
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
