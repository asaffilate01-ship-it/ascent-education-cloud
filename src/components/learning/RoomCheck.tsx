import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

export default function RoomCheck() {
  const [mode, set] = useState<"idle" | "starting" | "preview">("idle"),
    [error, warn] = useState("");
  const preview = useRef<HTMLVideoElement>(null),
    level = useRef<HTMLMeterElement>(null);
  const generation = useRef(0),
    release = useRef(() => {});
  function stop() {
    generation.current++;
    release.current();
    release.current = () => {};
    if (preview.current) preview.current.srcObject = null;
    if (level.current) level.current.value = 0;
  }
  useEffect(() => {
    const hide = () => {
      if (document.hidden) {
        stop();
        set("idle");
      }
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      stop();
    };
  }, []);
  async function start() {
    const token = ++generation.current;
    warn("");
    set("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: true,
      });
      const close = () => stream.getTracks().forEach((t) => t.stop());
      if (token !== generation.current) {
        close();
        return;
      }
      release.current = close;
      const audio = new AudioContext();
      let frame = 0;
      release.current = () => {
        cancelAnimationFrame(frame);
        close();
        void audio.close();
      };
      const analyser = audio.createAnalyser();
      analyser.fftSize = 512;
      audio.createMediaStreamSource(stream).connect(analyser);
      const samples = new Uint8Array(analyser.fftSize);
      function measure() {
        if (token !== generation.current) return;
        analyser.getByteTimeDomainData(samples);
        if (level.current)
          level.current.value = Math.max(
            ...samples.map((v) => Math.abs(v - 128)),
          );
        frame = requestAnimationFrame(measure);
      }
      stream.getTracks().forEach(
        (t) =>
          (t.onended = () => {
            if (token === generation.current) {
              stop();
              set("idle");
              warn("Device disconnected. Check connections and retry.");
            }
          }),
      );
      preview.current!.srcObject = stream;
      await Promise.all([preview.current!.play(), audio.resume()]);
      if (token === generation.current) {
        measure();
        set("preview");
      }
    } catch {
      if (token === generation.current) {
        stop();
        set("idle");
        warn(
          "Check camera and microphone connections, browser support and permissions. You can still open your class.",
        );
      }
    }
  }
  return (
    <section
      aria-label="Classroom equipment"
      className="my-4 min-w-0 space-y-3 rounded-xl border bg-card p-4 text-sm"
    >
      <h2 className="text-lg font-bold">Check your classroom setup</h2>
      <p>
        Check the view of the board and speak to test the input meter. This
        preview stays on this device. Stop before joining Teams.
      </p>
      <video
        muted
        playsInline
        aria-label="Local camera preview"
        hidden={mode !== "preview"}
        className="aspect-video w-full max-w-md rounded-xl bg-black"
        ref={preview}
      />
      <label hidden={mode !== "preview"}>
        Microphone level <meter min={0} max={128} ref={level} />
      </label>
      <div>
        {mode === "idle" ? (
          <Button onClick={() => void start()}>
            Test camera and microphone
          </Button>
        ) : (
          <Button
            onClick={() => {
              stop();
              set("idle");
            }}
          >
            {mode === "starting" ? "Cancel check" : "Stop preview"}
          </Button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
