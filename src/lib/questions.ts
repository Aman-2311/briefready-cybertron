import type { AuditQuestion } from "./schema";
import type { ChecklistItem } from "./detectType";
import type { VagueHit } from "./vague";

const PRIORITY_RANK: Record<AuditQuestion["priority"], number> = {
  high: 3,
  medium: 2,
  low: 1,
};

/**
 * Turns missing checklist decisions + linked vague words into a deduplicated,
 * ranked list of client-ready questions.
 */
export function buildQuestions(
  missingItems: ChecklistItem[],
  vagueByDecisionKey: Map<string, VagueHit>
): AuditQuestion[] {
  const questions: AuditQuestion[] = [];
  const seenKeys = new Set<string>();

  for (const item of missingItems) {
    if (seenKeys.has(item.key)) continue;
    seenKeys.add(item.key);

    const linkedVague = vagueByDecisionKey.get(item.key);

    // If the client used a vague word (e.g. "soon"), reference their exact word in the question
    const questionText = linkedVague
      ? `You mentioned "${linkedVague.quote}" — ${item.ask.charAt(0).toLowerCase()}${item.ask.slice(1)}`
      : item.ask;

    questions.push({
      id: `q-${item.key}`,
      decisionKey: item.key,
      priority: item.priority,
      weight: item.weight,
      question: questionText,
      why: item.why,
      options: item.options,
      relatedQuote: linkedVague ? linkedVague.quote : null,
    });
  }

  // Sort by weight descending, then priority descending
  return questions.sort((a, b) => {
    if (b.weight !== a.weight) return b.weight - a.weight;
    return PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
  });
}