import type { AuditQuestion } from "./schema";
import type { ChecklistItem } from "./detectType";
import type { VagueHit } from "./vague";

export interface LocalizedQuestionHint {
  key: string;
  question: string;
  options: string[];
}

const PRIORITY_RANK: Record<AuditQuestion["priority"], number> = {
  high: 3,
  medium: 2,
  low: 1,
};

/**
 * Turns missing checklist decisions + linked vague words into a deduplicated,
 * ranked list of client-ready questions, with optional localized phrasing.
 */
export function buildQuestions(
  missingItems: ChecklistItem[],
  vagueByDecisionKey: Map<string, VagueHit>,
  localizedHints: LocalizedQuestionHint[] = []
): AuditQuestion[] {
  const localizedMap = new Map<string, LocalizedQuestionHint>();
  for (const hint of localizedHints) {
    if (hint.key && hint.question.trim()) {
      localizedMap.set(hint.key, hint);
    }
  }

  const questions: AuditQuestion[] = [];
  const seenKeys = new Set<string>();

  for (const item of missingItems) {
    if (seenKeys.has(item.key)) continue;
    seenKeys.add(item.key);

    const linkedVague = vagueByDecisionKey.get(item.key);
    const localized = localizedMap.get(item.key);

    let questionText: string;
    if (localized) {
      questionText = linkedVague
        ? `("${linkedVague.quote}") — ${localized.question}`
        : localized.question;
    } else {
      questionText = linkedVague
        ? `You mentioned "${linkedVague.quote}" — ${item.ask.charAt(0).toLowerCase()}${item.ask.slice(1)}`
        : item.ask;
    }

    const options =
      localized && localized.options.length > 0
        ? localized.options
        : item.options;

    questions.push({
      id: `q-${item.key}`,
      decisionKey: item.key,
      priority: item.priority,
      weight: item.weight,
      question: questionText,
      why: item.why,
      options,
      relatedQuote: linkedVague ? linkedVague.quote : null,
      linkedItemId: `missing-${item.key}`,
    });
  }

  return questions.sort((a, b) => {
    if (b.weight !== a.weight) return b.weight - a.weight;
    return PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
  });
}
