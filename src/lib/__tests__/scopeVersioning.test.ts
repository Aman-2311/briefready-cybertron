import { describe, expect, it } from "vitest";
import { buildBriefDraft } from "../brief";
import type { AuditItem } from "../schema";
import { compareBriefSnapshots as compare, createNextSnapshot, type BriefSnapshot } from "../scopeVersioning";

function item(label: string, patch: Partial<AuditItem> = {}): AuditItem {
  return {
    id: label, label, category: "feature", status: "Confirmed", confidence: "high",
    quote: null, start: null, end: null, note: null, why: "", ...patch,
  };
}

function snapshot(items: AuditItem[] = [], rows?: string[]): BriefSnapshot {
  const brief = buildBriefDraft("website", items);
  return {
    version: 1, createdAt: "", label: "", sourceText: "", items, brief,
    deliverables: (rows ?? brief.confirmedDeliverables).map(text => ({ text, completed: false })),
  };
}

describe("full scope versions", () => {
  it("ignores order, completion, repeated rows and source-only follow-ups", () => {
    const a = snapshot([item("WhatsApp booking"), item("मराठी पान")]);
    const b = snapshot([...a.items].reverse());
    b.sourceText = "Also change the price";
    b.deliverables.push({ text: "WHATSAPP booking!", completed: true });
    expect(compare(a, a).changes).toEqual([]);
    expect(compare(a, b).changes).toEqual([]);
  });

  it("counts added and removed deliverables once each", () => {
    const report = compare(snapshot([item("Search")]), snapshot([item("Booking")]));
    expect(report).toMatchObject({ addedCount: 1, removedCount: 1, modifiedCount: 0, scopeCreepWarning: true });
  });

  it("groups a reversed exclusion with Razorpay and keeps the budget separate", () => {
    const base = [item("Five-page website"), item("WhatsApp booking"),
      item("Deadline", { category: "date", quote: "15 February 2027" })];
    const budget = (quote: string) => item("Budget", { category: "constraint", quote });
    const a = snapshot([...base, budget("INR 45,000"), item("Online payments", {
      category: "constraint", quote: "No online payments in V1",
    })]);
    const b = snapshot([...base, budget("INR 55,000"), item("Razorpay payments")]);
    const report = compare(a, b);
    expect(report).toMatchObject({ addedCount: 1, modifiedCount: 1, removedCount: 0, scopeCreepWarning: true });
    expect(report.changes).toContainEqual(expect.objectContaining({
      area: "Deliverable", currentValue: "Razorpay payments", reversedExclusion: "No online payments in V1",
    }));
    expect(report.changes).toContainEqual(expect.objectContaining({
      area: "Budget", previousValue: "INR 45,000", currentValue: "INR 55,000",
    }));
  });

  it("keeps decimal, currency, date and quantity distinctions", () => {
    const a = snapshot([], ["५ pages"]);
    const b = snapshot([], ["5 pages"]);
    a.brief.budget = "₹45,000";
    b.brief.budget = "INR 45000";
    expect(compare(a, b).changes).toEqual([]);
    a.brief.timeline = "15 February";
    b.brief.timeline = "18 February";
    b.brief.budget = "$45000";
    b.deliverables[0].text = "8 pages";
    expect(compare(a, b).modifiedCount).toBe(3);
    b.brief.budget = "₹450.00";
    expect(compare(a, b).modifiedCount).toBe(3);
  });

  it.each(["हिंदी में वेबसाइट", "मराठीत संकेतस्थळ", "Booking chahiye"])("preserves %s", label => {
    expect(compare(snapshot(), snapshot([item(label)])).changes.map(c => c.currentValue)).toEqual([label]);
  });

  it("compares confirmed quotes even with unchanged labels", () => {
    const version = (quote: string) => snapshot([item("Format", { category: "constraint", quote })]);
    expect(compare(version("मराठी"), version("हिंदी")).changes).toMatchObject([
      { kind: "modified", previousValue: "मराठी", currentValue: "हिंदी" },
    ]);
  });

  it.each(["constraint", "feature", "responsibility"] as const)("retains client evidence for %s", category => {
    const version = (answer: string) => snapshot([item("Content", {
      category, status: "Confirmed by client reply", answer, replyQuote: "Client chose " + answer,
    })]);
    expect(compare(version("Hindi"), version("Marathi")).changes).toMatchObject([{
      kind: "modified", previousEvidence: { answer: "Hindi" }, currentEvidence: { replyQuote: "Client chose Marathi" },
    }]);
  });

  it("does not warn on clarification, placeholder resolution or status changes", () => {
    const a = snapshot([item("Pages", { status: "Unclear" })]);
    const b = snapshot([item("Pages", { status: "Confirmed by client reply", answer: "Five" })]);
    b.brief.timeline = "March";
    b.brief.budget = "INR 500";
    expect(compare(a, b).scopeCreepWarning).toBe(false);
    expect(compare(snapshot([], ["To be confirmed"]), b).scopeCreepWarning).toBe(false);
    expect(compare(snapshot([item("Pages", { quote: "Five" })]), b).changes.map(c => c.area))
      .toEqual(["Budget", "Timeline"]);
  });

  it("compares explicit exclusions independently", () => {
    expect(compare({ ...snapshot(), exclusions: "No shipping" }, snapshot()).changes)
      .toMatchObject([{ kind: "removed", area: "Exclusion", isPotentialScopeCreep: false }]);
  });

  it("groups quantity edits across differently labelled audit rows", () => {
    const a = snapshot([item("5 website pages")]);
    const b = snapshot([item("8 website pages")]);
    expect(compare(a, b).changes).toMatchObject([{ kind: "modified", isPotentialScopeCreep: true }]);
  });

  it("matches written and numeric page-count edits once and distinguishes reductions from increases", () => {
    const before = snapshot([], ["Five-page website", "WhatsApp repair booking"]);
    const reduced = snapshot([], ["4-page website (Home, Repairs, About, Contact)", "WhatsApp repair booking"]);
    expect(compare(before, reduced)).toMatchObject({
      addedCount: 0, removedCount: 0, modifiedCount: 1, scopeCreepWarning: false,
    });
    expect(compare(before, reduced).changes).toMatchObject([{
      area: "Deliverable", kind: "modified", previousValue: "Five-page website",
      currentValue: "4-page website (Home, Repairs, About, Contact)",
    }]);

    const increased = snapshot([], ["6-page website (Home, Bikes, Repairs, About, Contact, Shop)", "WhatsApp repair booking"]);
    expect(compare(before, increased)).toMatchObject({
      addedCount: 0, removedCount: 0, modifiedCount: 1, scopeCreepWarning: true,
    });
  });

  it("does not join count changes for differently named websites", () => {
    const before = snapshot([], ["Kothrud Cycles Five-page website"]);
    const current = snapshot([], ["Northside Bakery 4-page website"]);
    expect(compare(before, current)).toMatchObject({ addedCount: 1, removedCount: 1, modifiedCount: 0 });
  });

  it("reports a reversal even if the saved exclusion is still present", () => {
    const a = { ...snapshot(), exclusions: "No payment integration" };
    const b = { ...snapshot([item("Razorpay integration")]), exclusions: a.exclusions };
    expect(compare(a, b).changes).toMatchObject([{ reversedExclusion: a.exclusions }]);
  });

  it("isolates stored values from editor edits and comparison", () => {
    const input = snapshot([item("Search")]);
    const [saved] = createNextSnapshot([], input);
    const original = structuredClone(saved);
    input.items[0].label = "Edited";
    input.deliverables[0].text = "Edited";
    input.brief.confirmedDeliverables.pop();
    compare(saved, input);
    expect(saved).toEqual(original);
  });
});
