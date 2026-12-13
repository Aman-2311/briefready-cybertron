import type { AuditItem } from "./schema";
import {
  getChecklists,
  type ChecklistItem,
  type ProjectType,
} from "./detectType";
import type { VagueHit } from "./vague";
import type { PrescanResult } from "./prescan";
import type { VerifiedCandidate } from "./verify";

export interface GapAnalysisResult {
  items: AuditItem[];
  missingChecklistItems: ChecklistItem[];
  vagueByDecisionKey: Map<string, VagueHit>;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function textMatchesAnyKeyword(text: string, keywords: string[]): boolean {
  return keywords.some((raw) => {
    const kw = raw.trim();
    if (!kw) return false;
    return new RegExp(`\\b${escapeRegex(kw)}\\b`, "i").test(text);
  });
}

function spansOverlap(
  aStart: number | null,
  aEnd: number | null,
  bStart: number,
  bEnd: number
): boolean {
  if (aStart === null || aEnd === null) return false;
  return aStart < bEnd && aEnd > bStart;
}

export function getApplicableChecklist(
  projectType: ProjectType,
  cleanText: string
): ChecklistItem[] {
  const checklists = getChecklists();
  const base = [
    ...checklists.projectTypes[projectType].items,
    ...checklists.shared,
  ];

  // Append conditional feature-trigger items (shop, login, booking, etc.)
  const triggered = checklists.featureTriggers
    .filter(
      (trigger) =>
        trigger.appliesTo.includes(projectType) &&
        textMatchesAnyKeyword(cleanText, trigger.triggerKeywords)
    )
    .flatMap((trigger) => trigger.items);

  // Deduplicate by key
  const seen = new Set<string>();
  const combined: ChecklistItem[] = [];
  for (const item of [...base, ...triggered]) {
    if (!seen.has(item.key)) {
      seen.add(item.key);
      combined.push(item);
    }
  }
  return combined;
}

export function analyzeGaps(params: {
  cleanText: string;
  projectType: ProjectType;
  verifiedItems: VerifiedCandidate[];
  vagueHits: VagueHit[];
  prescan: PrescanResult;
  isRuleOnly: boolean;
}): GapAnalysisResult {
  const {
    cleanText,
    projectType,
    verifiedItems,
    vagueHits,
    prescan,
    isRuleOnly,
  } = params;

  const finalItems: AuditItem[] = [];

  // 1. Keep verified Confirmed & Unclear items from AI
  const coveredKeys = new Set<string>();
  for (const item of verifiedItems) {
    if (!item.wasDemoted) {
      finalItems.push({
        id: item.id,
        category: item.category,
        status: item.status,
        label: item.label,
        quote: item.quote,
        start: item.start,
        end: item.end,
        note: item.note,
        confidence: item.confidence,
        why: item.why,
      });
      if (item.status === "Confirmed" && item.coveredDecisionKey) {
        coveredKeys.add(item.coveredDecisionKey);
      }
    }
  }

  // 2. In rule-only mode (AI unavailable), promote prescan dates/money/quantities to Confirmed
  if (isRuleOnly) {
    prescan.facts.forEach((fact, idx) => {
      const category =
        fact.kind === "date"
          ? "date"
          : fact.kind === "money"
            ? "constraint"
            : "deliverable";
      const label =
        fact.kind === "date"
          ? `Mentioned date: ${fact.quote}`
          : fact.kind === "money"
            ? `Mentioned budget: ${fact.quote}`
            : `Mentioned scope quantity: ${fact.quote}`;

      finalItems.push({
        id: `prescan-${idx + 1}`,
        category,
        status: "Confirmed",
        label,
        quote: fact.quote,
        start: fact.start,
        end: fact.end,
        note: null,
        confidence: "medium",
        why: "Detected directly in client message via rule engine.",
      });

      const precedingText = cleanText.slice(
  Math.max(0, fact.start - 70),
  fact.start
);

if (
  fact.kind === "date" &&
  /\b(?:deadline|launch|deliver|delivery|due|finish|complete|by|before)\b/i
    .test(precedingText)
) {
  coveredKeys.add("deadline");
}

if (
  fact.kind === "money" &&
  /\b(?:budget|spend|price|cost|quote|pay)\b/i
    .test(precedingText)
) {
  coveredKeys.add("budget_range");
}
    });
  }

  // 3. Merge deterministic vague words (if AI didn't already flag that exact span)
  const vagueByDecisionKey = new Map<string, VagueHit>();
  vagueHits.forEach((hit, idx) => {
    if (!vagueByDecisionKey.has(hit.linkedDecisionKey)) {
      vagueByDecisionKey.set(hit.linkedDecisionKey, hit);
    }

    const alreadyFlagged = finalItems.some((item) =>
      spansOverlap(item.start, item.end, hit.start, hit.end)
    );
    if (!alreadyFlagged) {
      finalItems.push({
        id: `vague-${idx + 1}`,
        category: hit.category,
        status: "Unclear",
        label: `Vague wording: '${hit.quote}'`,
        quote: hit.quote,
        start: hit.start,
        end: hit.end,
        note: hit.reason,
        confidence: "high",
        why: "Subjective or unmeasured term that causes scope misunderstandings.",
      });
    }
  });

  // 4. Add scope contradictions / tensions found by prescan
  prescan.tensions.forEach((tension, idx) => {
    const tag =
      tension.severity === "contradiction"
        ? "Contradiction"
        : "Possible tension";
    finalItems.push({
      id: `tension-${idx + 1}`,
      category: "constraint",
      status: "Unclear",
      label: `${tag}: '${tension.quoteA}' vs '${tension.quoteB}'`,
      quote: tension.quoteA,
      start: null,
      end: null,
      note: tension.summary,
      confidence: "high",
      why: "Conflicting expectations must be aligned before estimating or building.",
    });
  });

  // 5. Compare against applicable checklist to find Missing decisions
  const checklist = getApplicableChecklist(projectType, cleanText);
  const missingChecklistItems: ChecklistItem[] = [];

  for (const checkItem of checklist) {
    // If a vague word directly targets this decision (e.g. "soon" -> deadline), it is NOT resolved
    const isCovered = coveredKeys.has(checkItem.key);

    if (!isCovered) {
      missingChecklistItems.push(checkItem);
      finalItems.push({
        id: `missing-${checkItem.key}`,
        category:
          checkItem.key === "deadline"
            ? "date"
            : checkItem.key.includes("owner") || checkItem.key === "client_inputs"
              ? "responsibility"
              : "constraint",
        status: "Missing",
        label: checkItem.decision,
        quote: null,
        start: null,
        end: null,
        note: null,
        confidence: "high",
        why: checkItem.why,
      });
    }
  }

  return {
    items: finalItems,
    missingChecklistItems,
    vagueByDecisionKey,
  };
}