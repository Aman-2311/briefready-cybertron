import { describe, expect, it } from "vitest";
import { reviewItemIsClickable } from "./ReviewPanel";
import type { AuditItem } from "@/lib/schema";

const base: AuditItem = {
  id: "reply-evidence", category: "constraint", status: "Confirmed by client reply",
  label: "Hosting assistance", quote: null, start: null, end: null, note: null,
  confidence: "high", why: "Confirmed by client reply", answer: "Client manages hosting",
  source: "Client's email (pasted)", date: "2026-12-14", replyQuote: "We will manage hosting.",
};

describe("reply evidence review cards", () => {
  it("remain actionable when original source offsets are null", () => {
    expect(reviewItemIsClickable(base)).toBe(true);
  });

  it("does not make unrelated offset-free audit cards clickable", () => {
    expect(reviewItemIsClickable({ ...base, status: "Missing", answer: undefined, replyQuote: undefined })).toBe(false);
  });
});
