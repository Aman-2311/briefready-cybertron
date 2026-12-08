export interface VagueRule {
  term: string;
  category: "constraint" | "date" | "deliverable";
  reason: string;
  linkedDecisionKey: string;
}

export interface VagueHit {
  term: string;
  quote: string;
  start: number;
  end: number;
  category: "constraint" | "date" | "deliverable";
  reason: string;
  linkedDecisionKey: string;
}

const VAGUE_LEXICON: VagueRule[] = [
  // Timeline vagueness -> links to "deadline"
  {
    term: "asap",
    category: "date",
    reason: "'ASAP' is not a calendar date — urgent timelines change scope and availability.",
    linkedDecisionKey: "deadline",
  },
  {
    term: "as soon as possible",
    category: "date",
    reason: "No exact delivery date given.",
    linkedDecisionKey: "deadline",
  },
  {
    term: "quickly",
    category: "date",
    reason: "'Quickly' could mean 3 days or 3 weeks — ask for an exact target date.",
    linkedDecisionKey: "deadline",
  },
  {
    term: "soon",
    category: "date",
    reason: "'Soon' has no fixed deadline.",
    linkedDecisionKey: "deadline",
  },
  {
    term: "urgent",
    category: "date",
    reason: "Signals urgency without specifying the actual launch date.",
    linkedDecisionKey: "deadline",
  },
  {
    term: "next week",
    category: "date",
    reason: "Relative date — clarify which exact day next week.",
    linkedDecisionKey: "deadline",
  },
  // Visual / style vagueness -> links to "reference_examples"
  {
    term: "modern",
    category: "constraint",
    reason: "'Modern' is subjective — ask for 2-3 example links so design isn't guessed.",
    linkedDecisionKey: "reference_examples",
  },
  {
    term: "clean",
    category: "constraint",
    reason: "'Clean' means different things to different clients — needs visual examples.",
    linkedDecisionKey: "reference_examples",
  },
  {
    term: "fun",
    category: "constraint",
    reason: "'Fun' could mean bright, playful, cartoonish, or cozy — confirm with examples.",
    linkedDecisionKey: "reference_examples",
  },
  {
    term: "cool",
    category: "constraint",
    reason: "Subjective style word with no concrete visual direction.",
    linkedDecisionKey: "reference_examples",
  },
  {
    term: "professional",
    category: "constraint",
    reason: "Broad style label — clarify with 2 reference examples.",
    linkedDecisionKey: "reference_examples",
  },
  {
    term: "like my friend's",
    category: "constraint",
    reason: "References an unseen example — ask the client to share the actual link or screenshot.",
    linkedDecisionKey: "reference_examples",
  },
  // Scope vagueness -> links to "page_list"
  {
    term: "simple",
    category: "constraint",
    reason: "'Simple' hides exact page and feature counts — clients and builders define it differently.",
    linkedDecisionKey: "page_list",
  },
  {
    term: "basic",
    category: "constraint",
    reason: "'Basic' does not specify what is included versus excluded.",
    linkedDecisionKey: "page_list",
  },
  {
    term: "user-friendly",
    category: "constraint",
    reason: "Good goal, but doesn't specify concrete workflows or screens.",
    linkedDecisionKey: "core_user_flow",
  },
  // Budget vagueness -> links to "budget_range"
  {
    term: "low",
    category: "constraint",
    reason: "'Low' is relative — confirm an actual budget range before quoting.",
    linkedDecisionKey: "budget_range",
  },
  {
    term: "cheap",
    category: "constraint",
    reason: "No concrete budget number given.",
    linkedDecisionKey: "budget_range",
  },
  {
    term: "affordable",
    category: "constraint",
    reason: "'Affordable' varies widely — ask for a rough budget bracket.",
    linkedDecisionKey: "budget_range",
  },
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function detectVagueWords(text: string): VagueHit[] {
  const hits: VagueHit[] = [];
  const usedRanges: Array<{ start: number; end: number }> = [];

  // Match longer phrases first (e.g., "as soon as possible" before "soon")
  const orderedRules = [...VAGUE_LEXICON].sort(
    (a, b) => b.term.length - a.term.length
  );

  for (const rule of orderedRules) {
    // Only flag "low" if budget/cost/price context appears nearby
    if (rule.term === "low" && !/\b(budget|cost|price|spend)\b/i.test(text)) {
      continue;
    }

    const pattern = new RegExp(`\\b${escapeRegex(rule.term)}\\b`, "gi");
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(text)) !== null) {
      const start = match.index;
      const end = start + match[0].length;

      // Skip if this span overlaps an already-matched longer phrase
      const overlaps = usedRanges.some(
        (r) => start < r.end && end > r.start
      );
      if (overlaps) continue;

      usedRanges.push({ start, end });
      hits.push({
        term: rule.term,
        quote: text.slice(start, end),
        start,
        end,
        category: rule.category,
        reason: rule.reason,
        linkedDecisionKey: rule.linkedDecisionKey,
      });
    }
  }

  return hits.sort((a, b) => a.start - b.start);
}