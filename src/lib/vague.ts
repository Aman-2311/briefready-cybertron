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
  // Timeline vagueness (English + Hinglish + Hindi + Marathi)
  {
    term: "before the festival",
    category: "date",
    reason: "Does not specify which festival or exact calendar date.",
    linkedDecisionKey: "deadline",
  },
  {
    term: "as soon as possible",
    category: "date",
    reason: "No exact delivery date given.",
    linkedDecisionKey: "deadline",
  },
  {
    term: "asap",
    category: "date",
    reason: "'ASAP' is not a calendar date — urgent timelines change scope and availability.",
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
  {
    term: "next month",
    category: "date",
    reason: "Relative timeframe — clarify an exact launch date.",
    linkedDecisionKey: "deadline",
  },
  {
    term: "jaldi",
    category: "date",
    reason: "'Jaldi' (quickly) has no calendar date — confirm exact delivery date.",
    linkedDecisionKey: "deadline",
  },
  {
    term: "fatafat",
    category: "date",
    reason: "'Fatafat' signals urgency without a confirmed target date.",
    linkedDecisionKey: "deadline",
  },
  {
    term: "lavkar",
    category: "date",
    reason: "'Lavkar' (soon/quickly in Marathi) needs a concrete date.",
    linkedDecisionKey: "deadline",
  },
  {
    term: "जल्दी",
    category: "date",
    reason: "No exact delivery date specified — confirm a target calendar date.",
    linkedDecisionKey: "deadline",
  },
  {
    term: "लवकर",
    category: "date",
    reason: "No exact delivery date specified — confirm a target calendar date.",
    linkedDecisionKey: "deadline",
  },

  // Reference / direction vagueness
  {
    term: "like my friend's",
    category: "constraint",
    reason: "References an unseen example — ask the client to share the actual link or screenshot.",
    linkedDecisionKey: "reference_examples",
  },
  {
    term: "similar to",
    category: "constraint",
    reason: "Comparing to another product is a rough direction, not a feature list — clarify which exact features are needed.",
    linkedDecisionKey: "reference_examples",
  },
  {
    term: "jaisa",
    category: "constraint",
    reason: "Comparison word ('like/similar to') — clarify which exact features or style to copy vs. skip.",
    linkedDecisionKey: "reference_examples",
  },
  {
    term: "sarkha",
    category: "constraint",
    reason: "Comparison word ('similar to' in Marathi) — clarify exact features or visual references.",
    linkedDecisionKey: "reference_examples",
  },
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
    term: "mast",
    category: "constraint",
    reason: "'Mast' is subjective — ask for 2 visual references to align on look and feel.",
    linkedDecisionKey: "reference_examples",
  },
  {
    term: "badhiya",
    category: "constraint",
    reason: "'Badhiya' is subjective — ask for reference examples.",
    linkedDecisionKey: "reference_examples",
  },

  // Scope & quality vagueness
  {
    term: "simpler",
    category: "constraint",
    reason: "'Simpler' does not define which features are included vs. cut.",
    linkedDecisionKey: "page_list",
  },
  {
  term: "simple",
  category: "constraint",
  reason: "'Simple' may describe visual style or scope. Confirm the intended design direction.",
  linkedDecisionKey: "reference_examples",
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
  {
    term: "fast",
    category: "constraint",
    reason: "'Fast' could describe performance or delivery speed. Clarify the intended meaning.",
    linkedDecisionKey: "performance_expectations",
  },
  {
    term: "secure",
    category: "constraint",
    reason: "'Secure' does not specify authentication, compliance, or data protection needs.",
    linkedDecisionKey: "user_roles",
  },

  // Budget vagueness (English + Hinglish + Hindi)
  {
    term: "kam budget",
    category: "constraint",
    reason: "No concrete budget number given — confirm an actual budget bracket.",
    linkedDecisionKey: "budget_range",
  },
  {
    term: "sasta",
    category: "constraint",
    reason: "'Sasta' (cheap) is relative — confirm a concrete budget range before quoting.",
    linkedDecisionKey: "budget_range",
  },
  {
    term: "सस्ता",
    category: "constraint",
    reason: "No concrete budget number given — confirm a rough budget bracket.",
    linkedDecisionKey: "budget_range",
  },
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

function isAsciiTerm(term: string): boolean {
  return /^[\x00-\x7F]+$/.test(term);
}

export function detectVagueWords(text: string): VagueHit[] {
  const hits: VagueHit[] = [];
  const usedRanges: Array<{ start: number; end: number }> = [];

  // Match longer phrases first (e.g., "before the festival" before shorter words)
  const orderedRules = [...VAGUE_LEXICON].sort(
    (a, b) => b.term.length - a.term.length
  );

  for (const rule of orderedRules) {
    // Only flag "low" if budget/cost/price context appears nearby
    if (rule.term === "low" && !/\b(budget|cost|price|spend|kharcha|paisa)\b/i.test(text)) {
      continue;
    }

    const escaped = escapeRegex(rule.term);
    // Use Unicode-safe boundaries for Hindi/Marathi Devanagari terms
    const pattern = isAsciiTerm(rule.term)
      ? new RegExp(`\\b${escaped}\\b`, "gi")
      : new RegExp(`(?<!\\p{L})${escaped}(?![\\p{L}\\p{M}])`, "giu");

    let match: RegExpExecArray | null;

    while ((match = pattern.exec(text)) !== null) {
      const start = match.index;
      const end = start + match[0].length;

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
