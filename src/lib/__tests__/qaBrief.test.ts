import { expect, it } from "vitest";
import { analyzeGaps } from "../gaps";
import { verifyExtractedItems, type RawCandidateItem } from "../verify";
import { runPrescan } from "../prescan";
import { briefPresentation } from "../briefPresentation";
import { formatBriefAsText } from "../../components/BriefEditor";
import { buildAgreedBriefPdfDoc, buildStandardBriefPdfDoc } from "../pdfExport";
import { reverses } from "../scopeVersioning";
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

const multilingual = [
  ["हमें पाँच पेज की वेबसाइट चाहिए।", "ऑनलाइन पेमेंट की सुविधा पहले वर्जन में नहीं चाहिए।", "बजट ₹45,000 है।"],
  ["आम्हाला पाच पानांची वेबसाइट हवी आहे.", "पहिल्या आवृत्तीत ऑनलाइन पेमेंटची सुविधा नको.", "बजेट ₹45,000 आहे."],
  ["Humein five-page website chahiye.", "V1 mein online payment nahi chahiye.", "Budget ₹45,000 hai."],
];

it.each(multilingual)("presents verified English values without changing evidence for %s", (site, exclusion, budget) => {
  const text = [site, exclusion, budget].join(" ");
  const result = audit([candidate(exclusion, "feature", "Payments"), candidate(budget, "constraint", "Budget")], text);
  const p = newProjectRecord(result);
  const before = structuredClone(p);
  const view = briefPresentation(p);
  expect(view).toMatchObject({ budget: "₹45,000", exclusions: "No online payments in V1" });
  expect(p.exclusions).toBe(exclusion);
  for (const item of p.result.items.slice(0, 2)) expect(text.slice(item.start!, item.end!)).toBe(item.quote);
  expect(reverses(p.exclusions, "Razorpay payments in V1")).toBe(true);
  expect(reverses(p.exclusions, "Razorpay payments in V2")).toBe(false);
  expect(p).toEqual(before);
  for (const language of ["Hindi", "Marathi", "Hinglish"] as const) {
    p.result.outputLanguage = language;
    expect(briefPresentation(p)).toMatchObject({ budget, exclusions: exclusion });
  }
});

it("keeps manual edits and unsupported qualifications intact", () => {
  const unsupported = "त्यात ऑनलाइन पेमेंट नको.";
  const p = newProjectRecord(audit([candidate(unsupported, "feature"), candidate("Budget up to ₹45,000", "constraint", "Budget")]));
  expect(briefPresentation(p)).toMatchObject({ budget: "Budget up to ₹45,000", exclusions: unsupported });
  p.exclusions = multilingual[2][1];
  p.result.brief.budget = "बजट ₹70,000 है।";
  p.result.brief.summary = "Manual summary";
  expect(briefPresentation(p)).toMatchObject({ budget: p.result.brief.budget, exclusions: p.exclusions });
  expect(p.result.brief.summary).toBe("Manual summary");
});

it.each(["Include two revision rounds.", "No revisions.", "0 revisions", "Revision rounds: 5", "Up to 4 rounds of edits", "Three revisions"])(
  "retains the exact confirmed commercial commitment %s", quote => {
    const result = audit([candidate(quote, "feature", "Revision limit")]);
    const project = newProjectRecord(result);
    expect(briefPresentation(project).scopeTerms).toEqual([quote]);
    expect(result.brief.confirmedDeliverables).toEqual([]);
    expect(project.exclusions).toBe("");
    expect(scopeBaseline(project).requirements.find(row => row.area === "revisions")?.value).toBe(quote);
  });

it("omits missing, unclear and unquantified revision terms", () => {
  const p = newProjectRecord(audit([candidate("Two revisions", "constraint", "Revision limit")]));
  for (const status of ["Missing", "Unclear"] as const) {
    p.result.items[0].status = status;
    expect(briefPresentation(p).scopeTerms).toEqual([]);
  }
  expect(briefPresentation(newProjectRecord(audit([candidate("Revisions pending", "constraint")]))).scopeTerms).toEqual([]);
});

it("uses the same terms and currency in copy/Markdown and both PDF content models", () => {
  const term = "Include two revision rounds.";
  const p = newProjectRecord(audit([candidate(term, "constraint", "Revisions"),
    candidate(multilingual[0][2], "constraint", "Budget"), candidate(multilingual[0][1], "feature", "Payments")]));
  const { scopeTerms, budget, exclusions, confirmedClientDecisions } = briefPresentation(p);
  const text = formatBriefAsText({ ...p.result.brief, budget }, [], exclusions, "", [], confirmedClientDecisions, scopeTerms);
  expect(text).toContain("Budget: ₹45,000");
  expect(text).toContain("No online payments in V1");
  expect(text).toContain("Confirmed Scope Terms:\n- " + term);
  const common = { projectTitle: "Kothrud", date: "2026-12-15", version: "v1", scopeTerms };
  const standard = buildStandardBriefPdfDoc({ ...common, metadata: [{ label: "Budget", value: budget }],
    responsibilitiesAndNotes: [exclusions] });
  const agreed = buildAgreedBriefPdfDoc({ ...common, agreedWithClient: [], confirmedFromOriginal: [],
    stillToBeConfirmed: [], budget, exclusions });
  for (const { doc } of [standard, agreed]) {
    const commands = doc.internal.pages.flat().join("\n");
    for (const value of ["Confirmed Scope Terms", term, "INR 45,000", "No online payments in V1"])
      expect(commands).toContain(value);
  }
});

it.each(["ऑनलाइन पेमेंट", "ऑनलाइन पेमेंटची सुविधा", "online payment nahi chahiye."])(
  "retains the first-version qualifier around a short verified quote: %s", short => {
    const [site, exclusion, budget] = multilingual.find(row => row[1].includes(short))!;
    const original = [site, exclusion, budget].join(" ");
    const result = audit([candidate(short, "feature", "Payments")], original);
    const item = result.items[0];
    expect(original.slice(item.start!, item.end!)).toBe(exclusion);
    expect(item.quote).toBe(exclusion);
    expect(briefPresentation(newProjectRecord(result)).exclusions).toBe("No online payments in V1");
  });

it("keeps the original quote boundary when a verified V1 sentence omits punctuation", () => {
  const quote = multilingual[1][1].slice(0, -1);
  const result = audit([candidate(quote, "feature", "Payments")], quote + ".");
  expect(result.items[0]).toMatchObject({ start: 0, end: quote.length, quote });
  expect(briefPresentation(newProjectRecord(result)).exclusions).toBe("No online payments in V1");
});

it("withholds conflicting confirmed revision limits", () => {
  const result = audit(["Two revisions", "Three revisions"].map(t => candidate(t, "constraint", "Revision limit")));
  expect(briefPresentation(newProjectRecord(result)).scopeTerms).toEqual([]);
});
