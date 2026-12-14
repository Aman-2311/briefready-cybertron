import { afterEach, describe, expect, it, vi } from "vitest";
import { appendSegment, createVoiceInput, suggestLanguage, VOICE_LIMIT,
  type Recognizer, type VoiceStatus } from "../voiceInput";

class MockSpeech implements Recognizer {
  lang = "";
  continuous = false;
  interimResults = true;
  onstart: Recognizer["onstart"] = null;
  onend: Recognizer["onend"] = null;
  onerror: Recognizer["onerror"] = null;
  onresult: Recognizer["onresult"] = null;
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn();
  emit(...segments: string[]) {
    this.onresult?.({ resultIndex: 0, results: segments.map(transcript =>
      ({ isFinal: true, 0: { transcript } })) });
  }
}

function setup(initial = "Manual text") {
  const sessions: MockSpeech[] = [];
  const state = { text: initial, status: { phase: "idle", message: "" } as VoiceStatus };
  const voice = createVoiceInput(s => { state.status = s; }, segment => {
    const next = appendSegment(state.text, segment);
    if (next === null) return false;
    state.text = next;
    return true;
  }, () => class extends MockSpeech {
    constructor() { super(); sessions.push(this); }
  });
  voice.start("en-IN", initial.length);
  return { voice, sessions, state, mic: sessions[0] };
}

afterEach(() => vi.useRealTimers());

describe("mock browser recognition", () => {
  it("waits for startup, ignores interim results and deduplicates cumulative finals by index", () => {
    const { voice, state, mic, sessions } = setup();
    expect(state.status.phase).toBe("starting");
    voice.start("mr-IN", 0);
    expect(sessions).toHaveLength(1);
    mic.onstart?.();
    expect(state.status.phase).toBe("listening");
    mic.onresult?.({ resultIndex: 0, results: [{ isFinal: false, 0: { transcript: "unfinished" } }] });
    mic.emit("one");
    mic.emit("one");
    state.text += "\nEdited";
    mic.emit("one", "two", "two");
    expect(state.text).toBe("Manual text one\nEdited two two");
    voice.stop();
    voice.stop();
    expect(mic.stop).toHaveBeenCalledTimes(1);
    expect(state.status.phase).toBe("stopping");
    mic.emit("one", "two", "two", "last");
    mic.onend?.();
    expect(state.text).toBe("Manual text one\nEdited two two last");
    expect(state.status.phase).toBe("idle");
  });

  it("restarts in all three locales and ignores callbacks from earlier sessions", () => {
    const { voice, mic, state, sessions } = setup("");
    const late = mic.onresult;
    const end = mic.onend;
    mic.emit("Website");
    voice.stop();
    mic.onend?.();
    voice.start("hi-IN", state.text.length);
    sessions[1].emit("चाहिए");
    late?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: "wrong" } }, { isFinal: true, 0: { transcript: "late" } }] });
    end?.();
    expect(voice.busy()).toBe(true);
    voice.stop();
    sessions[1].onend?.();
    voice.start("mr-IN", state.text.length);
    sessions[2].emit("आणि बुकिंग");
    expect(state.text).toBe("Website चाहिए आणि बुकिंग");
    expect(sessions.map(s => s.lang)).toEqual(["en-IN", "hi-IN", "mr-IN"]);
    voice.dispose();
  });

  it("disposes on project switch without letting queued events modify the new draft", () => {
    const { voice, mic, state } = setup();
    const late = mic.onresult;
    voice.dispose();
    state.text = "Different project";
    late?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: "late" } }] });
    expect(mic.abort).toHaveBeenCalledOnce();
    expect(state.text).toBe("Different project");
  });

  it.each(["not-allowed", "audio-capture", "no-speech", "network", "language-not-supported"])(
    "retains text and permits retry after %s", error => {
      const { voice, mic, state, sessions } = setup();
      const end = mic.onend;
      mic.onerror?.({ error });
      end?.();
      expect(state.status.phase).toBe("error");
      expect(state.status.message.length).toBeGreaterThan(20);
      expect(state.text).toBe("Manual text");
      voice.start("hi-IN", state.text.length);
      expect(sessions).toHaveLength(2);
      voice.dispose();
    });

  it("explains unsupported recognition", () => {
    const notify = vi.fn();
    const voice = createVoiceInput(notify, () => true, () => undefined);
    voice.start("en-IN", 0);
    expect(notify).toHaveBeenCalledWith({ phase: "error", message: expect.stringContaining("unavailable") });
    expect(voice.busy()).toBe(false);
  });

  it("reports unexpected termination without automatically restarting", () => {
    const { mic, state, sessions } = setup();
    mic.emit("saved");
    mic.onend?.();
    expect(state.status.phase).toBe("error");
    expect(state.text).toContain("saved");
    expect(sessions).toHaveLength(1);
  });

  it("recovers when startup or stop never completes", () => {
    vi.useFakeTimers();
    const { voice, state } = setup();
    vi.advanceTimersByTime(20000);
    expect(state.status.phase).toBe("error");
    voice.start("mr-IN", 0);
    voice.stop();
    vi.advanceTimersByTime(5000);
    expect(voice.busy()).toBe(false);
    expect(state.status.phase).toBe("error");
  });

  it("preserves text beyond 5000 and rejects a whole segment at the safety bound", () => {
    const { mic, state } = setup("a".repeat(5000));
    mic.emit("more");
    expect(state.text.length).toBe(5005);
    mic.emit("more", "x".repeat(VOICE_LIMIT));
    expect(state.text.length).toBe(5005);
    expect(state.status.message).toContain("not added");
    expect(mic.abort).toHaveBeenCalledOnce();
  });
});

it.each([
  ["We need a booking website", "English"],
  ["mujhe website chahiye", "Hinglish (possible)"],
  ["मुझे वेबसाइट चाहिए", "Hindi"],
  ["मला वेबसाइट हवी आहे", "Marathi"],
  ["वेबसाइट", "Mixed or uncertain"],
  ["मुझे वेबसाइट हवी आहे", "Mixed or uncertain"],
])("suggests a language from text alone for %s", (text, expected) => {
  expect(suggestLanguage(text)).toBe(expected);
});
