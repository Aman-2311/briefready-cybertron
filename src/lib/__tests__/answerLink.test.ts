import { openAnswerDialog } from "../../components/AnswerLinkModal";
import { afterEach, describe, expect, it, vi } from "vitest";
import { compressToEncodedURIComponent } from "lz-string";
import {
  buildAnswerLinkPayload,
  computeQuestionsRef,
  decodeAnswerHash,
  encodeAnswerLink,
  formatClientReplyText,
} from "../answerLink";
describe("answerLink", () => {
  it("round-trips encoded payloads and appends Not sure", () => {
    const payload = buildAnswerLinkPayload({
      from: "Aman",
      whatsappNumber: "+91 98765 43210",
      questions: [{ question: "Project deadline?", options: ["This week"] }],
    });

    const encoded = encodeAnswerLink("https://example.com", payload);
    expect(encoded.url.startsWith("https://example.com/answer#d=")).toBe(true);

    const decoded = decodeAnswerHash(encoded.url.slice(encoded.url.indexOf("#")));
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.payload.from).toBe("Aman");
      expect(decoded.payload.wa).toBe("919876543210");
      expect(decoded.payload.questions[0].options.at(-1)).toBe("Not sure");
    }
  });

  it("flags links over 3000 characters", () => {
    const payload = buildAnswerLinkPayload({
      questions: Array.from({ length: 12 }, (_, i) => ({
        question: `Question ${i + 1} ${Array.from({ length: 185 }, (_, j) => String.fromCharCode(33 + ((i * 185 + j) % 90))).join("")}`,
        options: Array.from({ length: 5 }, (_, j) => `Option ${j + 1} ${Array.from({ length: 185 }, (_, k) => String.fromCharCode(33 + ((i * 925 + j * 185 + k) % 90))).join("")}`),
      })),
    });

    const encoded = encodeAnswerLink("https://example.com", payload);
    expect(encoded.length).toBeGreaterThan(3000);
    expect(encoded.tooLong).toBe(true);
  });

  it("rejects malformed and tampered payloads", () => {
    expect(decodeAnswerHash("").ok).toBe(false);

    const payload = {
      v: 1,
      ref: "ABCD",
      questions: [{ n: 1, q: "Question", options: ["Yes", "Not sure"] }],
    };
    const hash = `#d=${compressToEncodedURIComponent(JSON.stringify(payload))}`;
    expect(decodeAnswerHash(hash).ok).toBe(false);
  });

  it("changes the question reference when content changes", () => {
    const base = [{ n: 1, q: "Deadline?", options: ["One week", "Not sure"] }];
    const edited = [{ n: 1, q: "Target deadline?", options: ["One week", "Not sure"] }];
    expect(computeQuestionsRef(base)).toMatch(/^[0-9A-F]{4}$/);
    expect(computeQuestionsRef(edited)).not.toBe(computeQuestionsRef(base));
  });

  it("normalizes uncertainty variants for new links and preserves historical option indices", () => {
    const payload = buildAnswerLinkPayload({ questions: [{ question: "Hosting?", options: ["Not sure, suggest one", "Managed", "Not sure"] }] });
    expect(payload.questions[0].options).toEqual(["Managed", "Not sure"]);
    const historical = { v: 1 as const, ref: "", questions: [{ n: 1, q: "Hosting?", options: ["Not sure, suggest one", "Managed", "Not sure"] }] };
    historical.ref = computeQuestionsRef(historical.questions);
    const hash = `#d=${compressToEncodedURIComponent(JSON.stringify(historical))}`;
    const decoded = decodeAnswerHash(hash);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.payload.questions[0].options).toEqual(historical.questions[0].options);
      expect(formatClientReplyText({ payload: decoded.payload, selectedByNumber: { 1: 1 }, notesByNumber: {} }))
        .toContain("1) Hosting?: b) Managed");
    }
  });

  it("formats a readable client reply", () => {
    const payload = buildAnswerLinkPayload({
      questions: [
        { question: "Deadline", options: ["One week", "One month"] },
        { question: "Pages", options: ["One page", "Three pages"] },
      ],
    });
    const text = formatClientReplyText({
      payload,
      selectedByNumber: { 1: 1, 2: 2 },
      notesByNumber: { 1: "Before Friday" },
    });

    expect(text).toContain(`BriefReady answers (ref: ${payload.ref})`);
    expect(text).toContain("1) Deadline: b) One month");
    expect(text).toContain("2) Pages: Not sure");
    expect(text).toContain("Code: 1b 2c");
  });
});

// Vitest runs in Node. These doubles exercise the focus controller, not native
// browser inertness, the Tab default action, layout or dialog cancel events.
describe("answer dialog focus controller", () => {
  afterEach(() => vi.unstubAllGlobals());

  function setup() {
    vi.stubGlobal("getComputedStyle", () => ({ visibility: "visible" }));
    const doc = { activeElement: null as unknown, querySelector: () => fallback };
    const control = () => ({
      isConnected: true, tabIndex: 0, disabled: false, getClientRects: () => [1],
      focus() { doc.activeElement = this; },
    });
    const trigger = control(), fallback = control(), close = control(), copy = control(), preview = control();
    const controls = [close, copy, preview];
    const dialog = Object.assign(new EventTarget(), {
      ownerDocument: doc, showModal: vi.fn(), close: vi.fn(),
      querySelectorAll: (selector: string) => controls.filter(c => !selector.includes(":enabled") || !c.disabled),
    });
    trigger.focus();
    const open = () => openAnswerDialog(dialog as unknown as HTMLDialogElement);
    function tab(shiftKey = false) {
      const event = Object.assign(new Event("keydown", { cancelable: true }), { key: "Tab", shiftKey });
      dialog.dispatchEvent(event);
      return event.defaultPrevented;
    }
    return { doc, dialog, trigger, fallback, close, copy, preview, controls, control, open, tab };
  }

  it("enters the first control, wraps in both directions and allows interior navigation", () => {
    const { doc, open, close, preview, tab } = setup();
    const cleanup = open();
    expect(doc.activeElement).toBe(close);
    expect(tab()).toBe(false);
    expect(tab(true)).toBe(true);
    expect(doc.activeElement).toBe(preview);
    expect(tab()).toBe(true);
    expect(doc.activeElement).toBe(close);
    cleanup();
  });

  it("rechecks disabled controls and dynamically inserted alternatives", () => {
    const { doc, open, copy, preview, controls, control, tab, close } = setup();
    const cleanup = open();
    copy.disabled = true;
    preview.tabIndex = -1;
    expect(tab()).toBe(true);
    expect(doc.activeElement).toBe(close);
    const alternative = control();
    controls.push(alternative);
    tab(true);
    expect(doc.activeElement).toBe(alternative);
    cleanup();
  });

  it("restores the trigger and removes listeners through repeated setup and cleanup", () => {
    const { doc, dialog, open, tab, trigger } = setup();
    for (let i = 0; i < 3; i++) {
      const cleanup = open();
      cleanup();
      expect(doc.activeElement).toBe(trigger);
      expect(tab()).toBe(false);
    }
    expect(dialog.close).toHaveBeenCalledTimes(3);
  });

  it("uses the requested drawer close control even when navigation precedes it", () => {
    const { controls, copy, doc, open } = setup();
    Object.assign(copy, { dataset: { initialFocus: "" } });
    const cleanup = open();
    expect(doc.activeElement).toBe(controls[1]);
    cleanup();
  });

  it("returns to the selected tab if the trigger disappears", () => {
    const { doc, trigger, open, fallback } = setup();
    const cleanup = open();
    trigger.isConnected = false;
    cleanup();
    expect(doc.activeElement).toBe(fallback);
  });
});
