import { expect, it, vi } from "vitest";
const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke } },
}));
vi.mock("@/lib/db", () => ({ db: {} }));
it("keeps language practice on the device without explicit activation", async () => {
  vi.stubEnv("VITE_UNIPATHWAY_LAB_SPEECH_ENABLED", "false");
  try {
    const { transcribe } = await import("@/lib/labs/labApi");
    await expect(transcribe(new Blob(["fixture"]), "en")).rejects.toThrow(
      "Cloud transcription is off",
    );
    expect(invoke).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllEnvs();
  }
});
