import { expect, it } from "vitest";
import { analyzeGaps } from "../gaps";
import { verifyExtractedItems, type RawCandidateItem } from "../verify";
import { runPrescan } from "../prescan";
import { buildBriefDraft } from "../brief";
import { deriveExclusions } from "../exclusions";
import { AuditResultSchema } from "../schema";
import { scopeBaseline } from "../scopeWorkflow";
import { insertProjectRecord, loadSavedBrief, newProjectRecord, updateSavedBrief, withAuditItems } from "../workspaceStore";

function candidate(quote: string, category: RawCandidateItem["category"] = "date", label = "Delivery date"): RawCandidateItem {
  return { quote, category, label, status: "Confirmed", note: null, confidence: "high",
    why: "Provider extraction", coveredDecisionKey: category === "date" ? "deadline" : null };
}

function audit(rows: RawCandidateItem[], cleanText = rows.map(r => r.quote).join("\n")) {
  const { items } = analyzeGaps({ cleanText, projectType: "website", isRuleOnly: false,
    verifiedItems: verifyExtractedItems(cleanText, rows).items, vagueHits: [], prescan: runPrescan(cleanText) });
  return AuditResultSchema.parse({ originalText: cleanText, projectType: "website", mode: "gemini",
    warning: null, items, questions: [], brief: buildBriefDraft("website", items) });
}

const price = candidate("Budget is ₹45,000");
const due = candidate("Deadline is 15 February 2027");

it("repairs Gemini's date-tagged budget and keeps the following deadline even if omitted", () => {
  for (const rows of [[price, due], [price]]) {
    const result = audit(rows, price.quote + ". " + due.quote);
    expect(result.brief).toMatchObject({ budget: price.quote, timeline: due.quote });
    expect(result.items[0].category).toBe("constraint");
    expect(result.items.map(i => i.id)).not.toContain("missing-deadline");
  }
  expect(audit([price]).brief.timeline).toBe("To be confirmed");
});

it("keeps product prices and meetings separate from project terms", () => {
  const result = audit([candidate("₹999", "constraint", "Budget"), candidate("10 February 2027")],
    "Product price is ₹999. Meeting on 10 February 2027.");
  expect(result.brief).toMatchObject({ budget: "To be confirmed", timeline: "To be confirmed" });
  expect(audit([candidate("Product price ₹999", "constraint"), price]).brief.budget).toBe(price.quote);
});

it("prefers confirmed client answers over original evidence", () => {
  const result = audit([price, due]);
  const items = result.items.slice(0, 2).map((item, index) => ({
    ...item, id: index ? "missing-deadline" : "missing-budget_range",
    status: "Confirmed by client reply" as const, answer: index ? "In two weeks" : "INR 60,000",
  }));
  expect(buildBriefDraft("website", [...result.items, ...items])).toMatchObject({
    timeline: "In two weeks", budget: "INR 60,000",
  });
});

it("leaves contradictory budgets and deadlines for review", () => {
  const result = audit([price, due, candidate("Budget ₹55,000"), candidate("Deadline 22 February 2027")]);
  expect(result.brief).toMatchObject({ budget: "To be confirmed", timeline: "To be confirmed" });
  expect(result.items.slice(0, 4).every(i => i.status === "Unclear")).toBe(true);
});

it.each(["No online payments in V1.", "Online payment nahi chahiye.", "ऑनलाइन भुगतान नहीं चाहिए।", "ऑनलाइन पेमेंट नको।"])(
  "keeps a feature-tagged exclusion in its original language: %s", quote => {
    const result = audit([candidate(quote, "feature", "Payment integration"),
      candidate("Include WhatsApp booking", "feature", "WhatsApp booking")]);
    expect(result.brief.confirmedDeliverables).toEqual(["WhatsApp booking"]);
    const project = newProjectRecord(result);
    expect(project.exclusions).toBe(quote);
    expect(scopeBaseline(project).requirements.filter(r => r.area === "exclusion").map(r => r.value)).toEqual([quote]);
  });

it.each([["online payments", "No online payments in V1."], ["ऑनलाइन पेमेंट", "ऑनलाइन पेमेंट नको।"]])(
  "recovers negation omitted from a short provider quote: %s", (quote, original) => {
    const result = audit([candidate(quote, "feature", "Payments")], original);
    expect(deriveExclusions(result.items)).toBe(original);
    expect(result.brief.confirmedDeliverables).toEqual([]);
    const item = result.items[0];
    expect(original.slice(item.start!, item.end!)).toBe(item.quote);
  });

it("keeps positive requests and puts mixed evidence up for review", () => {
  const result = audit([candidate("No online payments, but include booking", "feature", "Payments"),
    candidate("Online payment chahiye", "feature", "Razorpay")]);
  expect(result.items[0].status).toBe("Unclear");
  expect(result.brief.confirmedDeliverables).toEqual(["Razorpay"]);
  expect(deriveExclusions(result.items)).toBe("");
});

it.each(["No more than two revisions", "No spending above ₹45,000", "No color preference",
  "दो से ज्यादा रिवीजन नहीं चाहिए।", "दोनपेक्षा जास्त बदल नको।"])("does not exclude limits or preferences: %s", quote => {
  expect(deriveExclusions(audit([candidate(quote, "constraint")]).items)).toBe("");
});

it("preserves manual budget and timeline across audit updates and reopening", () => {
  let data: string | null = null;
  const storage = { getItem: () => data, setItem: (_: string, v: string) => { data = v; }, removeItem: () => {} };
  const [p] = insertProjectRecord(newProjectRecord(audit([price, due])), storage);
  const edits = { budget: "INR 52,000", timeline: "28 February 2027" };
  const result = { ...p.result, brief: { ...p.result.brief, ...edits } };
  const [edited] = updateSavedBrief(p.id, { result }, storage, p);
  const changed = withAuditItems(edited, edited.result.items.slice(2));
  updateSavedBrief(p.id, changed, storage, edited);
  expect(loadSavedBrief(p.id, storage)?.result.brief).toMatchObject(edits);
  expect(loadSavedBrief(p.id, storage)?.originalAnalysis.brief.budget).toBe(price.quote);
});
