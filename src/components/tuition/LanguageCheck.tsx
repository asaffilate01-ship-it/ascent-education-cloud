import { useState } from "react";
import { localPackStatus, languages } from "@/lib/learning/deviceLanguage";
import { Button } from "@/components/ui/button";
export default function LanguageCheck({
  from,
  to,
  disabled = false,
}: {
  from: string;
  to: string;
  disabled?: boolean;
}) {
  const [state, set] = useState<
    Awaited<ReturnType<typeof localPackStatus>> | "checking" | "failed"
  >();
  async function check() {
    set("checking");
    try {
      set(await localPackStatus(from, to));
    } catch {
      set("failed");
    }
  }
  return (
    <div className="space-y-2 text-sm">
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        disabled={disabled || state === "checking"}
        onClick={() => void check()}
      >
        Check local language packs
      </Button>
      {state && (
        <div role="status">
          {state === "checking" ? (
            "Checking installed packs…"
          ) : state === "failed" ? (
            "Could not check this device. Type the transcript instead."
          ) : (
            <>
              <p>
                {languages[from]} speech pack ·{" "}
                {state.speech
                  ? "Available. Test playback and transcription with a sample."
                  : "Unavailable. Type or paste a transcript."}
              </p>
              <p>
                {languages[to]} translation ·{" "}
                {state.same
                  ? "Choose a different language."
                  : state.translation
                    ? "Language pair available."
                    : "Unavailable on this device. You can still use the original text."}
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
