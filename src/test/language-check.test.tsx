import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import LanguageCheck from "@/components/tuition/LanguageCheck";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("checks installed packs without capturing audio, downloading or contacting a provider", async () => {
  const create = vi.fn(),
    network = vi.fn();
  class TestSpeech {
    static available = vi.fn(async () => "available");
    get processLocally() {
      return true;
    }
  }
  vi.stubGlobal("fetch", network);
  vi.stubGlobal("SpeechRecognition", TestSpeech);
  vi.stubGlobal("AudioContext", class {});
  vi.stubGlobal("Translator", {
    availability: async () => "downloadable",
    create,
  });
  render(<LanguageCheck from="en-GB" to="ur-PK" />);
  fireEvent.click(screen.getByText("Check local language packs"));
  await screen.findByText(/Test playback/);
  expect(screen.getByText(/Unavailable on this device/)).toBeVisible();
  expect(TestSpeech.available).toHaveBeenCalledWith({
    langs: ["en-GB"],
    processLocally: true,
  });
  expect(network).not.toHaveBeenCalled();
  expect(create).not.toHaveBeenCalled();
});
it("handles missing speech support and a same-language selection", async () => {
  render(<LanguageCheck from="en-GB" to="en-US" />);
  fireEvent.click(screen.getByText("Check local language packs"));
  await screen.findByText(/Choose a different language/);
  expect(screen.getByText(/Type or paste/)).toBeVisible();
});
