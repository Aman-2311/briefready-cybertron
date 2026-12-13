
import { describe, expect, it } from "vitest";
import { buildBriefDraft } from "../brief";
import type { AuditItem } from "../schema";

function makeItem(
  patch: Partial<AuditItem>
): AuditItem {
  return {
    id: "test-item",
    category: "constraint",
    status: "Confirmed by client reply",
    label: "Test requirement",
    quote: null,
    start: null,
    end: null,
    note: null,
    confidence: "high",
    why: "Test requirement",
    ...patch,
  };
}

describe("Brief generation with client decisions", () => {
  it("uses the confirmed budget answer", () => {
    const brief = buildBriefDraft("website", [
      makeItem({
        label: "Project budget",
        answer: "₹50,000",
      }),
    ]);

    expect(brief.budget).toBe("₹50,000");
  });

  it("uses the confirmed deadline answer", () => {
    const brief = buildBriefDraft("website", [
      makeItem({
        category: "date",
        label: "Deadline",
        answer: "Within 1 month",
      }),
    ]);

    expect(brief.timeline).toBe("Within 1 month");
  });

  it("preserves confirmed responsibility details", () => {
    const brief = buildBriefDraft("website", [
      makeItem({
        category: "responsibility",
        label: "Client inputs",
        answer: "Client provides photos",
      }),
    ]);

    expect(brief.clientResponsibilities).toContain(
      "Client inputs: Client provides photos"
    );
  });

  it("does not treat an empty reply as confirmed", () => {
    const brief = buildBriefDraft("website", [
      makeItem({
        category: "feature",
        answer: "",
      }),
    ]);

    expect(brief.confirmedDeliverables).toEqual([]);
  });

  it("recognizes a rupee-denominated budget", () => {
    const brief = buildBriefDraft("website", [
      makeItem({
        status: "Confirmed",
        label: "₹45,000",
        quote: "₹45,000",
      }),
    ]);

    expect(brief.budget).toBe("₹45,000");
  });

  it("preserves unclear requirements as outstanding", () => {
    const brief = buildBriefDraft("website", [
      makeItem({
        status: "Unclear",
        label: "Design style",
      }),
    ]);

    expect(brief.openQuestions).toContain(
      "Design style"
    );
  });
});
