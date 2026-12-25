export const languages: Record<string, string> = {
  "en-GB": "English (UK)",
  "en-US": "English (US)",
  "ur-PK": "Urdu",
  "pa-IN": "Punjabi",
  "ar-SA": "Arabic",
  "de-DE": "German",
  "fr-FR": "French",
  "es-ES": "Spanish",
  "hi-IN": "Hindi",
  "zh-CN": "Chinese",
  "tr-TR": "Turkish",
  "it-IT": "Italian",
  "pt-BR": "Portuguese",
  "bn-BD": "Bengali",
};
type Recognition = {
  processLocally: boolean;
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: (event: {
    results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
  }) => void;
  onend: () => void;
  onerror: () => void;
  start: (track: MediaStreamTrack) => void;
  stop: () => void;
  abort: () => void;
};
type Recognizer = {
  new (): Recognition;
  available: (args: {
    langs: string[];
    processLocally: true;
  }) => Promise<string>;
};
type Translator = {
  translate: (s: string) => Promise<string>;
  destroy: () => void;
};
type TranslationOptions = { sourceLanguage: string; targetLanguage: string };
type Device = Window & {
  SpeechRecognition?: Recognizer;
  webkitSpeechRecognition?: Recognizer;
  Translator?: {
    availability: (o: TranslationOptions) => Promise<string>;
    create: (o: TranslationOptions) => Promise<Translator>;
  };
};
export async function translateLocally(
  source: string,
  target: string,
  text: string,
) {
  const settings = {
    sourceLanguage: source.split("-")[0],
    targetLanguage: target.split("-")[0],
  };
  if (settings.sourceLanguage === settings.targetLanguage || !text.trim())
    throw Error("Choose two different languages and add text.");
  const api = (window as Device).Translator;
  if (!api || (await api.availability(settings)) !== "available")
    throw Error(
      "This device needs an installed translation pack for this language pair. You can still edit your notes manually.",
    );
  const translator = await api.create(settings);
  try {
    return await translator.translate(text);
  } finally {
    translator.destroy();
  }
}

// Never fall back to remote dictation. Use only an already installed local language pack.
export async function transcribeLocally(
  blob: Blob,
  lang: string,
  signal: AbortSignal,
) {
  const device = window as Device,
    Engine = device.SpeechRecognition ?? device.webkitSpeechRecognition;
  const unavailable =
    "Local transcription needs a browser with on-device speech, an installed language pack and audio-track input. Type a transcript below if unavailable.";
  if (
    !Engine?.available ||
    !("processLocally" in Engine.prototype) ||
    !window.AudioContext
  )
    throw Error(unavailable);
  const ctx = new AudioContext();
  try {
    await ctx.resume();
    if (
      (await Engine.available({ langs: [lang], processLocally: true })) !==
        "available" ||
      signal.aborted
    )
      throw Error(unavailable);
    const recognition = new Engine();
    recognition.lang = lang;
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.processLocally = true;
    const source = ctx.createBufferSource(),
      out = ctx.createMediaStreamDestination();
    source.buffer = await ctx.decodeAudioData(await blob.arrayBuffer());
    source.connect(out);
    if (signal.aborted || !recognition.processLocally) throw Error(unavailable);
    const track = out.stream.getAudioTracks()[0];
    if (!track) throw Error(unavailable);
    return await new Promise<string>((resolve, reject) => {
      let text = "",
        done = false;
      const finish = (success = false) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        signal.removeEventListener("abort", cancel);
        track.stop();
        if (!success)
          try {
            recognition.abort();
          } catch {
            /* already stopped */
          }
        if (success && text.trim()) resolve(text.trim());
        else reject(Error(unavailable));
      };
      const cancel = () => finish();
      const timer = setTimeout(cancel, 75000);
      signal.addEventListener("abort", cancel, { once: true });
      recognition.onresult = (e) => {
        text = Array.from(e.results)
          .filter((r) => r.isFinal)
          .map((r) => r[0].transcript)
          .join(" ");
      };
      recognition.onend = () => finish(true);
      recognition.onerror = cancel;
      source.onended = () => {
        if (!done) recognition.stop();
      };
      try {
        recognition.start(track);
        source.start();
      } catch {
        cancel();
      }
    });
  } finally {
    await ctx.close();
  }
}

// Capability probe only. No microphone, audio, installation or remote fallback.
export async function localPackStatus(from: string, to: string) {
  if (!Object.hasOwn(languages, from) || !Object.hasOwn(languages, to))
    throw Error("Choose supported languages");
  const device = window as Device;
  const engine = device.SpeechRecognition ?? device.webkitSpeechRecognition;
  const sourceLanguage = from.split("-")[0],
    targetLanguage = to.split("-")[0];
  const same = sourceLanguage === targetLanguage;
  const [speech, translation] = await Promise.allSettled([
    Promise.resolve().then(() =>
      engine?.available &&
      "processLocally" in engine.prototype &&
      device.AudioContext
        ? engine.available({ langs: [from], processLocally: true })
        : "unavailable",
    ),
    Promise.resolve().then(() =>
      same
        ? "same"
        : device.Translator?.availability({ sourceLanguage, targetLanguage }),
    ),
  ]);
  return {
    speech: speech.status === "fulfilled" && speech.value === "available",
    translation:
      translation.status === "fulfilled" && translation.value === "available",
    same,
  };
}
