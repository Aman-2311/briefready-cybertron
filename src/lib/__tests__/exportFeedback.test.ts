import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearExportFeedbackTimer,
  downloadTextFile,
  runExportWithFeedback,
  type ExportFeedback,
} from "../exportFeedback";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("export feedback and browser download cleanup", () => {
  it("reports an action-specific download request and clears it after its timer", () => {
    vi.useFakeTimers();
    const timer = { current: null as ReturnType<typeof setTimeout> | null };
    const feedback: ExportFeedback[] = [];

    expect(runExportWithFeedback(
      () => undefined,
      (next) => feedback.push(next),
      timer,
      "Agreed PDF download requested."
    )).toBe(true);
    expect(feedback.at(-1)).toEqual({ kind: "success", message: "Agreed PDF download requested." });

    vi.advanceTimersByTime(2500);
    expect(feedback.at(-1)).toBeNull();
    expect(timer.current).toBeNull();
  });

  it("reports thrown export actions as errors without success feedback", () => {
    vi.useFakeTimers();
    const timer = { current: null as ReturnType<typeof setTimeout> | null };
    const feedback: ExportFeedback[] = [];

    expect(runExportWithFeedback(
      () => { throw new Error("PDF generation failed"); },
      (next) => feedback.push(next),
      timer,
      "PDF download requested."
    )).toBe(false);
    expect(feedback).toEqual([{ kind: "error", message: "Export failed. Please retry." }]);
  });

  it("gives the latest action ownership of the feedback timer", () => {
    vi.useFakeTimers();
    const timer = { current: null as ReturnType<typeof setTimeout> | null };
    const feedback: ExportFeedback[] = [];
    const setFeedback = (next: ExportFeedback) => feedback.push(next);

    runExportWithFeedback(() => undefined, setFeedback, timer, "PDF download requested.");
    vi.advanceTimersByTime(1500);
    runExportWithFeedback(() => undefined, setFeedback, timer, "Markdown download requested.");

    vi.advanceTimersByTime(1000);
    expect(feedback.at(-1)).toEqual({ kind: "success", message: "Markdown download requested." });
    vi.advanceTimersByTime(1500);
    expect(feedback.at(-1)).toBeNull();
    expect(timer.current).toBeNull();
  });

  it("revokes Markdown download URLs after the request and removes its temporary anchor", () => {
    vi.useFakeTimers();
    const click = vi.fn();
    const remove = vi.fn();
    const anchor = { href: "", download: "", style: { display: "" }, click, remove };
    const appendChild = vi.fn();
    const createElement = vi.fn(() => anchor);
    const createObjectURL = vi.fn(() => "blob:briefready-test");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("document", { createElement, body: { appendChild } });
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });

    downloadTextFile("brief.md", "# Brief", "text/markdown;charset=utf-8");

    expect(createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
    expect(appendChild).toHaveBeenCalledWith(anchor);
    expect(click).toHaveBeenCalledOnce();
    expect(anchor.download).toBe("brief.md");
    expect(remove).toHaveBeenCalledOnce();
    expect(revokeObjectURL).not.toHaveBeenCalled();

    vi.advanceTimersByTime(999);
    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:briefready-test");
  });

  it("clears a pending feedback timer during component cleanup", () => {
    vi.useFakeTimers();
    const timer = { current: null as ReturnType<typeof setTimeout> | null };
    runExportWithFeedback(() => undefined, () => {}, timer, "PDF download requested.");

    clearExportFeedbackTimer(timer);
    vi.advanceTimersByTime(2500);

    expect(timer.current).toBeNull();
  });
});
