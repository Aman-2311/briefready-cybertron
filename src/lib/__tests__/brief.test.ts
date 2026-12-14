
import { describe, expect, it } from "vitest";
import { buildBriefDraft, getUnresolvedBriefItems } from "../brief";
import type { AuditItem } from "../schema";
import { formatBriefAsText } from "../../components/BriefEditor";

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

  it("uses original confirmed context evidence instead of a generic field label", () => {
    const brief = buildBriefDraft("website", [makeItem({
      id: "context", category: "context", status: "Confirmed",
      label: "Business name and context", quote: "Pune Bakes is a neighborhood bakery.",
    })]);
    expect(brief.summary).toContain("Pune Bakes is a neighborhood bakery.");
    expect(brief.summary).not.toContain("Business name and context");
  });

  it("keeps every unresolved requirement available to the brief", () => {
    const items = Array.from({ length: 9 }, (_, index) => makeItem({
      id: `missing-${index}`, status: index === 8 ? "Unclear" : "Missing", label: `Requirement ${index + 1}`,
    }));
    expect(getUnresolvedBriefItems(items)).toHaveLength(9);
    expect(buildBriefDraft("website", items).openQuestions).toContain("Requirement 9");
  });

  it("includes confirmed client decisions in copied and Markdown brief text as their own section", () => {
    const brief = buildBriefDraft("website", []);
    const text = formatBriefAsText(brief, [], "", "", [], [
      { decision: "Will you provide hosting?", answer: "Client manages hosting", source: "Client's email (pasted)", date: "2026-12-14" },
    ]);
    expect(text).toContain("Confirmed Client Decisions:");
    expect(text).toContain("Will you provide hosting?: Client manages hosting");
    expect(text).not.toContain("Confirmed Deliverables Checklist:\n- [ ] Will you provide hosting?");
  });
});
