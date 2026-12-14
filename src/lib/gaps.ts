import type { AuditItem } from "./schema";
import {
  getChecklists,
  type ChecklistItem,
  type ProjectType,
} from "./detectType";
import type { VagueHit } from "./vague";
import type { PrescanFact, PrescanResult } from "./prescan";
import { evidenceField, resolveField } from "./briefFields";
import { includeNegation, isExplicitExclusion, needsExclusionReview } from "./exclusions";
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

function anchoredSpan(text: string, fact: PrescanFact) {
  if (fact.kind === "quantity") return;
  const prefix = text.slice(Math.max(0, fact.start - 80), fact.start);
  const cue = fact.kind === "money"
    ? /\b(?:project budget|budget|project cost)\s*(?:is|of|:|=)?\s*$/i
    : /\b(?:deadline|(?:launch|deliver|complete)(?: the)?(?: website| app| site| project)?|delivery date|due date|timeline|go live)\s*(?:is|:|=)?\s*(?:on|by|before)?\s*$/i;
  const anchor = prefix.match(cue)?.[0];
  if (!anchor || /\b(?:ad|marketing|product|campaign|payment|invoice|not|no)\s+$/i.test(prefix.slice(0, -anchor.length))) return;
  const start = fact.start - anchor.length;
  const end = fact.end - Number(fact.quote.endsWith(","));
  return { start, end, quote: text.slice(start, end) };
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
      // Short quotes can hide a product price or an unrelated calendar date.
      const bare = prescan.facts.find(f => f.start === item.start && f.quote.replace(/,$/, "") === item.quote);
      const span = bare ? anchoredSpan(cleanText, bare) : includeNegation(cleanText, item);
      const evidence = { ...item, ...span };
      const field = evidenceField(evidence);
      const mixed = needsExclusionReview(evidence);
      finalItems.push({
        id: item.id,
        category: field === "budget" ? "constraint" : field === "timeline" ? "date" : item.category,
        status: mixed ? "Unclear" : item.status,
        label: field === "budget" ? "Project budget" : field === "timeline" ? "Project deadline" :
          isExplicitExclusion(evidence) ? evidence.quote! : item.label,
        quote: span?.quote ?? item.quote,
        start: span?.start ?? item.start,
        end: span?.end ?? item.end,
        note: item.note,
        confidence: item.confidence,
        why: item.why,
      });
      if (!mixed && !field && item.status === "Confirmed" && item.coveredDecisionKey && !["budget_range", "deadline"].includes(item.coveredDecisionKey)) {
        coveredKeys.add(item.coveredDecisionKey);
      }
    }
  }

  // Recover explicitly anchored evidence even if the provider omitted a field.
  prescan.facts.forEach((fact, idx) => {
    if (fact.kind === "quantity" && !isRuleOnly) return;
    const span = anchoredSpan(cleanText, fact);
    if (!isRuleOnly && !span) return;
    const { start, end, quote } = span ?? fact;
    if (finalItems.some(i => spansOverlap(i.start, i.end, fact.start, end) &&
        (i.status === "Unclear" || evidenceField(i)))) return;
    finalItems.push({
      id: "prescan-" + (idx + 1),
      category: fact.kind === "date" ? "date" : fact.kind === "money" ? "constraint" : "deliverable",
      status: "Confirmed", label: "Mentioned " + fact.kind + ": " + quote,
      quote, start, end, note: null, confidence: "medium",
      why: "Detected directly in client message via rule engine.",
    });
  });

  for (const field of ["budget", "timeline"] as const) {
    const result = resolveField(finalItems, field);
    if (result.value) coveredKeys.add(field === "budget" ? "budget_range" : "deadline");
    if (result.conflict) {
      for (const item of finalItems) {
        if (evidenceField(item) === field) {
          item.status = "Unclear";
          item.note = "Conflicting values. Confirm the " + field + " with the client.";
        }
      }
    }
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
