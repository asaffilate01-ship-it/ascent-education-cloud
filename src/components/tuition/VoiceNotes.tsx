import LanguageCheck from "./LanguageCheck";
import { useEffect, useRef, useState } from "react";
import { Mic, Square, Languages } from "lucide-react";
import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
import {
  languages,
  transcribeLocally,
  translateLocally,
} from "@/lib/learning/deviceLanguage";

type Clip = { id: string; created_at: string };
const formats = ["audio/webm", "audio/mp4", "audio/ogg"];
const encode = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const file = new FileReader();
    file.onerror = () => reject(Error("Recording unavailable."));
    file.onload = () => resolve(String(file.result).split(",")[1]);
    file.readAsDataURL(blob);
  });
type Props = {
  book: string;
  role: string;
  saved: boolean;
  pageText: string;
  append: (text: string) => void;
};
export default function VoiceNotes({
  book,
  role,
  saved,
  pageText,
  append,
}: Props) {
  const [storage, ready] = useState(false);
  const [open, setOpen] = useState(false),
    [clips, setClips] = useState<Clip[]>([]),
    [busy, lock] = useState(false);
  const [blob, audio] = useState<Blob>(),
    [url, source] = useState(""),
    [draft, setDraft] = useState(""),
    [recording, record] = useState(false);
  const [message, tell] = useState(""),
    [seconds, tick] = useState(0),
    [from, language] = useState("en-GB"),
    [to, target] = useState("ur-PK");
  const [translation, translated] = useState(""),
    [unsaved, mark] = useState(false);
  useEffect(() => {
    ready(false);
    if (!open || !saved) return;
    let active = true;
    void (async () => {
      try {
        const { data, error } = await db.rpc("uni_book_audio", {
          p_action: "list",
          p_role: role,
          p_book: book,
        });
        if (
          active &&
          !error &&
          Array.isArray(data) &&
          data.every((c) => c?.id && Number.isFinite(Date.parse(c.created_at)))
        ) {
          setClips(data);
          ready(true);
        }
      } catch {
        /* Local recording is available without private storage. */
      }
    })();
    return () => {
      active = false;
    };
  }, [open, saved, role, book]);
  const mic = useRef<MediaRecorder>(),
    abort = useRef<AbortController>(),
    mounted = useRef(false),
    key = useRef("");
  useEffect(() => {
    mounted.current = true;
    const stop = () => {
      if (document.hidden && mic.current?.state === "recording")
        mic.current.stop();
    };
    document.addEventListener("visibilitychange", stop);
    return () => {
      mounted.current = false;
      abort.current?.abort();
      document.removeEventListener("visibilitychange", stop);
      if (mic.current?.state === "recording") mic.current.stop();
      mic.current?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);
  useEffect(() => {
    if (!blob) {
      source("");
      return;
    }
    const link = URL.createObjectURL(blob);
    source(link);
    return () => URL.revokeObjectURL(link);
  }, [blob]);
  useEffect(() => {
    if (!recording) return;
    const interval = setInterval(() => tick((x) => x + 1), 1000);
    const timeout = setTimeout(() => {
      if (mic.current?.state === "recording") mic.current.stop();
    }, 60000);
    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [recording]);
  async function run(work: () => Promise<void>) {
    if (busy) return;
    lock(true);
    tell("");
    try {
      await work();
    } catch (e) {
      tell(
        e instanceof Error && e.name === "Error"
          ? e.message
          : "Action unavailable. Check device permissions and try again.",
      );
    } finally {
      lock(false);
    }
  }
  async function request(action: string, params: Record<string, string> = {}) {
    const { data, error } = await db.rpc("uni_book_audio", {
      p_action: action,
      p_role: role,
      p_book: book,
      ...params,
    });
    if (error || !data)
      throw Error(
        "Private storage could not confirm this action. Check your saved book, connection and clip limit. Refresh the list before retrying.",
      );
    return data;
  }
  async function list() {
    const rows = await request("list");
    if (
      !Array.isArray(rows) ||
      rows.some((c) => !c?.id || !Number.isFinite(Date.parse(c.created_at)))
    )
      throw Error("Check saved clips again.");
    setClips(rows);
  }
  async function start() {
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    )
      throw Error("Use a browser with microphone recording.");
    const mimeType = formats.find((x) => MediaRecorder.isTypeSupported(x));
    if (!mimeType) throw Error("Recording format unavailable.");
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: false,
    });
    const stop = () => stream.getTracks().forEach((t) => t.stop());
    if (!mounted.current || document.hidden) {
      stop();
      return;
    }
    try {
      const r = new MediaRecorder(stream, {
        mimeType,
        audioBitsPerSecond: 48000,
      });
      mic.current = r;
      const chunks: Blob[] = [];
      let failed = false;
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      r.onerror = () => {
        failed = true;
        stop();
        record(false);
        tell("Recording stopped unexpectedly. Please try again.");
      };
      r.onstop = () => {
        stop();
        if (!mounted.current || failed) return;
        record(false);
        const b = new Blob(chunks, { type: mimeType });
        if (b.size < 16 || b.size > 900000) {
          tell("Record a shorter clip under 900 KB.");
          return;
        }
        key.current = crypto.randomUUID();
        audio(b);
        mark(true);
        tell("Preview the clip, then save it privately or discard it.");
      };
      r.start();
      tick(0);
      record(true);
    } catch (e) {
      stop();
      throw e;
    }
  }
  function reset() {
    audio(undefined);
    mark(false);
    tell("");
  }
  function appendReviewedText(text: string) {
    if (!text.trim()) return;
    if (pageText.length + text.length + 2 > 8000) {
      tell("Use a new page or shorten the text.");
      return;
    }
    append(text.trim());
    tell("Added to this page. Check the notebook save status.");
  }
  const disabled = recording || busy;
  return (
    <section
      aria-label="Voice notes"
      className="min-w-0 space-y-3 rounded-xl border bg-muted/30 p-3 text-sm"
    >
      <button
        type="button"
        className="flex min-h-11 w-full items-center gap-3 text-left font-semibold"
        disabled={disabled}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Mic className="size-5 text-primary" />
        Voice notes and translation{" "}
        <span className="ml-auto">{open ? "Hide" : "Open"}</span>
      </button>
      {open && (
        <>
          <p>
            Record your own voice only. Clips stay in this tab until saved to
            this private book. Up to 60 seconds each and 25 clips per centre
            account. Transcription and translation use installed browser models
            where available.
          </p>
          <div className="flex flex-wrap gap-2">
            {recording ? (
              <Button
                type="button"
                variant="destructive"
                onClick={() => {
                  if (mic.current?.state === "recording") mic.current.stop();
                }}
              >
                <Square className="mr-2 size-4" />
                Stop · {seconds}s
              </Button>
            ) : (
              <Button
                type="button"
                disabled={busy || !!blob}
                onClick={() => void run(start)}
              >
                Record voice
              </Button>
            )}
            {storage && (
              <Button
                type="button"
                variant="outline"
                disabled={disabled || !saved}
                onClick={() => void run(list)}
              >
                Refresh private clips
              </Button>
            )}
          </div>
          {!storage && (
            <p>
              Local preview only. Add reviewed text to your page before leaving.
              Clip storage requires a saved book and verified access.
            </p>
          )}
          {clips.map((c) => (
            <div key={c.id} className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={disabled || !!blob}
                onClick={() =>
                  void run(async () => {
                    const data = await request("read", { p_id: c.id });
                    if (
                      data.id !== c.id ||
                      !formats.includes(data.mime) ||
                      typeof data.audio !== "string" ||
                      data.audio.length > 1300000
                    )
                      throw Error("Clip unavailable.");
                    key.current = c.id;
                    audio(
                      new Blob(
                        [
                          Uint8Array.from(atob(data.audio), (s) =>
                            s.charCodeAt(0),
                          ),
                        ],
                        { type: data.mime },
                      ),
                    );
                    mark(false);
                  })
                }
              >
                Open · {new Date(c.created_at).toLocaleString()}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={disabled}
                onClick={() => {
                  if (confirm("Delete this private recording permanently?"))
                    void run(async () => {
                      const result = await request("delete", { p_id: c.id });
                      if (result.id !== c.id)
                        throw Error("Deletion not confirmed.");
                      if (key.current === c.id) reset();
                      await list();
                    });
                }}
              >
                Delete
              </Button>
            </div>
          ))}
          {blob && (
            <>
              <audio
                className="w-full"
                controls
                src={url}
                aria-label="Voice note preview"
              />
              <div className="flex flex-wrap gap-2">
                {unsaved && storage && (
                  <Button
                    type="button"
                    disabled={disabled || !saved}
                    onClick={() =>
                      void run(async () => {
                        const data = await request("save", {
                          p_id: key.current,
                          p_mime: blob.type,
                          p_audio: await encode(blob),
                        });
                        if (data.id !== key.current)
                          throw Error("Save not confirmed.");
                        mark(false);
                        tell("Saved privately.");
                        await list();
                      })
                    }
                  >
                    Save private clip
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  disabled={disabled}
                  onClick={() =>
                    void run(async () => {
                      abort.current = new AbortController();
                      tell("Transcribing on device…");
                      const text = await transcribeLocally(
                        blob,
                        from,
                        abort.current.signal,
                      );
                      setDraft(text);
                      translated("");
                      tell(
                        "Review the transcript before adding it to your notes.",
                      );
                    })
                  }
                >
                  Transcribe clip
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={disabled}
                  onClick={reset}
                >
                  {unsaved ? "Discard clip" : "Close clip"}
                </Button>
              </div>
            </>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {[from, to].map((value, i) => (
              <label key={i}>
                {i ? "Translate into" : "Spoken language"}
                <select
                  disabled={disabled}
                  className="block min-h-11 w-full rounded-lg border bg-background px-3"
                  value={value}
                  onChange={(e) => {
                    (i ? target : language)(e.target.value);
                    translated("");
                  }}
                >
                  {Object.entries(languages).map(([id, name]) => (
                    <option value={id} key={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <LanguageCheck key={from+to} from={from} to={to} disabled={disabled}/>
          <label className="block">
            Transcript or typed text
            <textarea
              rows={3}
              dir="auto"
              disabled={disabled}
              className="block w-full rounded-lg border bg-background p-3"
              maxLength={8000}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                translated("");
              }}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              disabled={disabled || !draft.trim()}
              onClick={() => appendReviewedText(draft)}
            >
              Add to page
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={disabled || !draft.trim()}
              onClick={() =>
                void run(async () =>
                  translated(await translateLocally(from, to, draft)),
                )
              }
            >
              <Languages className="mr-2 size-4" />
              Translate
            </Button>
          </div>
          {translation && (
            <div className="rounded-lg border bg-background p-3">
              <p dir="auto" className="mb-2 whitespace-pre-wrap break-words">
                {translation}
              </p>
              <Button
                type="button"
                disabled={disabled}
                onClick={() => appendReviewedText(translation)}
              >
                Add translation
              </Button>
            </div>
          )}
          <p role="status">{message}</p>
        </>
      )}
    </section>
  );
}
