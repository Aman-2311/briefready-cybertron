
import { describe, expect, it } from "vitest";
import { analyzeGaps } from "../gaps";
import { detectVagueWords } from "../vague";
import { runPrescan } from "../prescan";
import { verifyExtractedItems } from "../verify";
import type { RawCandidateItem } from "../verify";

function analyze(
  text: string,
  candidates: RawCandidateItem[] = [],
  isRuleOnly = false
) {
  return analyzeGaps({
    cleanText: text,
    projectType: "website",
    verifiedItems: verifyExtractedItems(
      text,
      candidates
    ).items,
    vagueHits: detectVagueWords(text),
    prescan: runPrescan(text),
    isRuleOnly,
  });
}

function missingKeys(
  result: ReturnType<typeof analyze>
) {
  return result.missingChecklistItems.map(
    (item) => item.key
  );
}

describe("Requirement coverage accuracy", () => {
  it("does not ask for pages already confirmed", () => {
    const result = analyze(
      "Build a simple website with five pages.",
      [
        {
          category: "deliverable",
          status: "Confirmed",
          label: "Five website pages",
          quote: "five pages",
          note: null,
          confidence: "high",
          why: "Explicit page count.",
          coveredDecisionKey: "page_list",
        },
      ]
    );

    expect(missingKeys(result)).not.toContain(
      "page_list"
    );
  });

  it("does not let vague wording override an explicit budget", () => {
    const result = analyze(
      "Budget is ₹45,000. Keep it affordable.",
      [
        {
          category: "constraint",
          status: "Confirmed",
          label: "Budget ₹45,000",
          quote: "₹45,000",
          note: null,
          confidence: "high",
          why: "Explicit client budget.",
          coveredDecisionKey: "budget_range",
        },
      ]
    );

    expect(missingKeys(result)).not.toContain(
      "budget_range"
    );
  });

  it("keeps an unspecified budget unresolved", () => {
    const result = analyze(
      "We need a website. Budget to be discussed.",
      [],
      true
    );

    expect(missingKeys(result)).toContain(
      "budget_range"
    );
  });

  it("recognizes an explicit rule-only budget", () => {
    const result = analyze(
      "Website budget is ₹45,000.",
      [],
      true
    );

    expect(missingKeys(result)).not.toContain(
      "budget_range"
    );
  });

  it("keeps vague deadlines unresolved", () => {
    const result = analyze(
      "We need the website soon.",
      [],
      true
    );

    expect(missingKeys(result)).toContain(
      "deadline"
    );
  });

  it("recognizes an explicit launch deadline", () => {
    const result = analyze(
      "Launch the website by 15 February 2027.",
      [],
      true
    );

    expect(missingKeys(result)).not.toContain(
      "deadline"
    );
  });

  it("does not interpret every monetary value as the project budget", () => {
    const result = analyze(
      "Our website lists a bicycle for ₹25,000.",
      [],
      true
    );

    expect(missingKeys(result)).toContain(
      "budget_range"
    );
  });

  it("does not resolve decisions using fabricated evidence", () => {
    const result = analyze(
      "Build a website.",
      [
        {
          category: "deliverable",
          status: "Confirmed",
          label: "Five pages",
          quote: "five pages",
          note: null,
          confidence: "high",
          why: "Test candidate.",
          coveredDecisionKey: "page_list",
        },
      ]
    );

    expect(missingKeys(result)).toContain(
      "page_list"
    );
  });
});
