import { detectVagueWords, type VagueHit } from "./vague";
import { runPrescan, type PrescanFact, type TensionFlag } from "./prescan";
import { detectProjectType, type ProjectType } from "./detectType";
import { getApplicableChecklist } from "./gaps";

export interface LiveFactChip {
  kind: PrescanFact["kind"];
  label: string;
  quote: string;
}

export interface LiveGuideSnapshot {
  projectType: ProjectType;
  projectLabel: string;
  confidence: "high" | "medium" | "low";
  vagueHits: VagueHit[];
  factChips: LiveFactChip[];
  tensions: TensionFlag[];
  mentionedCount: number;
  totalKeyDecisions: number;
  uncoveredHints: string[];
}

export const LIVE_GUIDE_MIN_CHARS = 20;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesAnyKeyword(text: string, keywords: string[]): boolean {
  return keywords.some((raw) => {
    const kw = raw.trim();
    if (!kw) return false;
    return new RegExp(`\\b${escapeRegex(kw)}\\b`, "i").test(text);
  });
}

function formatFactLabel(fact: PrescanFact): string {
  if (fact.kind === "date") return `Date: ${fact.quote}`;
  if (fact.kind === "money") return `Budget: ${fact.quote}`;
  return `Scope: ${fact.quote}`;
}

export function runLiveGuide(rawText: string): LiveGuideSnapshot | null {
  const text = rawText.trim();
  if (text.length < LIVE_GUIDE_MIN_CHARS) return null;

  const vagueHits = detectVagueWords(rawText);
  const prescan = runPrescan(rawText);
  const detected = detectProjectType(rawText);
  const checklist = getApplicableChecklist(detected.projectType, rawText);

  const keyDecisions = [...checklist]
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 8);

  const vagueKeys = new Set(vagueHits.map((h) => h.linkedDecisionKey));
  const hasDate = prescan.facts.some((f) => f.kind === "date");
  const hasMoney = prescan.facts.some((f) => f.kind === "money");

  let mentionedCount = 0;
  const uncoveredHints: string[] = [];

  for (const item of keyDecisions) {
    const blockedByVague = vagueKeys.has(item.key);
    const touched =
      !blockedByVague &&
      ((item.key === "deadline" && hasDate) ||
        (item.key === "budget_range" && hasMoney) ||
        matchesAnyKeyword(rawText, item.keywords));

    if (touched) {
      mentionedCount += 1;
    } else if (uncoveredHints.length < 4) {
      uncoveredHints.push(`${item.decision} not mentioned yet`);
    }
  }

  return {
    projectType: detected.projectType,
    projectLabel: detected.label,
    confidence: detected.confidence,
    vagueHits,
    factChips: prescan.facts.slice(0, 6).map((fact) => ({
      kind: fact.kind,
      label: formatFactLabel(fact),
      quote: fact.quote,
    })),
    tensions: prescan.tensions,
    mentionedCount,
    totalKeyDecisions: keyDecisions.length,
    uncoveredHints,
  };
}