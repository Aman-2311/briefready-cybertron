export const VOICE_LIMIT = 100_000;
export const MIC_LOCALES = [
  { label: "English (India)", code: "en-IN" },
  { label: "Hindi", code: "hi-IN" },
  { label: "Marathi", code: "mr-IN" },
] as const;
export type Locale = typeof MIC_LOCALES[number]["code"];
export type Phase = "idle" | "starting" | "listening" | "stopping" | "error";
export type VoiceStatus = { phase: Phase; message: string };

interface Result {
  isFinal: boolean;
  0: { transcript: string };
}
export interface Recognizer {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onresult: ((event: { resultIndex: number; results: ArrayLike<Result> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type Constructor = new () => Recognizer;

function browserRecognizer() {
  const browser = globalThis as typeof globalThis & {
    SpeechRecognition?: Constructor;
    webkitSpeechRecognition?: Constructor;
  };
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
}

const messages: Record<string, string> = {
  "not-allowed": "Microphone access denied. Allow microphone access in site settings and retry.",
  "service-not-allowed": "Speech recognition is blocked. Check browser permissions or type the request.",
  "audio-capture": "No available microphone. Connect a microphone and check your input device.",
  "no-speech": "No speech detected. Check the microphone and speak after listening starts.",
  "language-not-supported": "This language is unavailable. Choose another recognition language or type the text.",
  network: "Speech service unavailable. Check your connection and try again.",
};
const limitMessage = "Voice input stopped at the 100,000-character safety bound. The next segment was not added. Shorten the draft and repeat it.";

export function suggestLanguage(text: string) {
  const words = new Set(text.normalize("NFC").toLowerCase().match(/[\p{L}\p{M}]+/gu));
  const count = (list: string) => list.split(" ").filter(w => words.has(w)).length;
  const mr = count("मला आम्हाला आमच्या माझ्या पाहिजे हवे हवा हवी आहे आहेत करा आणि साठी नको वेबसाइटवर");
  const hi = count("मुझे हमें हमारी मेरी चाहिए है हैं बनाना बनानी करना करें और नहीं लिए");
  const roman = count("mujhe hume hame meri chahiye chaiye hai hain aur nahi karo karna banana banani ke liye");
  const en = count("we i need want please add the a for our with and should must include website booking pages budget payment app design");
  if (mr && hi) return "Mixed or uncertain";
  if (mr >= 2) return en >= 2 ? "Mixed or uncertain" : "Marathi";
  if ((hi >= 2 || roman >= 2) && en) return "Hinglish (possible)";
  if (hi >= 2 && !roman) return "Hindi";
  if (en >= 3 && !roman && !/\p{Script=Devanagari}/u.test(text)) return "English";
  return "Mixed or uncertain";
}

export function appendSegment(current: string, segment: string) {
  const next = current + (current && !/\s$/u.test(current) ? " " : "") + segment;
  return next.length <= VOICE_LIMIT ? next : null;
}

// One controller per mounted request. A stopped session can still emit finals
// until onend. Disposing a request instead invalidates callbacks immediately.
export function createVoiceInput(
  status: (state: VoiceStatus) => void,
  append: (segment: string) => boolean,
  resolve: () => Constructor | undefined = browserRecognizer,
) {
  let active: Recognizer | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopping = false;

  function dispose() {
    clearTimeout(timer);
    const old = active;
    active = null;
    if (!old) return;
    old.onstart = old.onresult = old.onerror = old.onend = null;
    try { old.abort(); } catch { /* Already ended by the browser. */ }
  }

  function fail(message: string) {
    dispose();
    status({ phase: "error", message });
  }

  function start(locale: Locale, length: number) {
    if (active) return;
    if (length >= VOICE_LIMIT) return fail(limitMessage);
    try {
      const Ctor = resolve();
      if (!Ctor) return fail("Speech recognition is unavailable in this browser. Use a supported browser or type your request.");
      const recognition = new Ctor();
      active = recognition;
      stopping = false;
      let nextFinal = 0;
      recognition.lang = locale;
      recognition.continuous = true;
      recognition.interimResults = false;
      recognition.onstart = () => {
        if (active !== recognition || stopping) return;
        clearTimeout(timer);
        status({ phase: "listening", message: "Listening. Speak now, then choose Stop recording." });
      };
      recognition.onresult = ({ results }) => {
        if (active !== recognition) return;
        // The browser returns a cumulative list with a stable final prefix.
        while (nextFinal < results.length && results[nextFinal].isFinal) {
          const text = results[nextFinal++][0].transcript.trim();
          if (text && !append(text)) return fail(limitMessage);
        }
      };
      recognition.onerror = ({ error }) => {
        if (active === recognition) fail(messages[error] ?? "Recording interrupted. Check your microphone and restart.");
      };
      recognition.onend = () => {
        if (active !== recognition) return;
        clearTimeout(timer);
        active = null;
        if (!stopping) return fail("The browser ended dictation. Review the text and restart to continue.");
        status({ phase: "idle", message: nextFinal ? "Recording stopped. Review and edit the transcript." : messages["no-speech"] });
      };
      status({ phase: "starting", message: "Starting microphone. Allow access if prompted." });
      timer = setTimeout(() => fail("Microphone startup timed out. Check permissions and retry."), 20000);
      recognition.start();
    } catch (error) {
      fail(error instanceof Error && error.name === "NotAllowedError" ? messages["not-allowed"] :
        "Could not start recording. Check microphone access and try again.");
    }
  }

  function stop() {
    if (!active || stopping) return;
    stopping = true;
    status({ phase: "stopping", message: "Stopping recording and waiting for final words…" });
    clearTimeout(timer);
    timer = setTimeout(() => fail("Recording stopped without confirmation. Check the final words before restarting."), 5000);
    try { active.stop(); } catch { fail("Could not finish recording. Review the text and restart."); }
  }
  return { start, stop, dispose, busy: () => active !== null };
}
