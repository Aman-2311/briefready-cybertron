export interface PrescanFact {
  kind: "date" | "money" | "quantity";
  quote: string;
  start: number;
  end: number;
}

export interface TensionFlag {
  id: string;
  severity: "contradiction" | "possible_tension";
  summary: string;
  quoteA: string;
  quoteB: string;
}

export interface PrescanResult {
  facts: PrescanFact[];
  tensions: TensionFlag[];
}

const DATE_PATTERNS = [
  /\b\d{1,2}\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+\d{4})?\b/gi,
  /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?\b/gi,
  /\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/g,
];

const MONEY_PATTERNS = [
  /(?:₹|rs\.?|inr|\$)\s*\d[\d,]*(?:\.\d+)?(?:\s*(?:k|lakh|lakhs|cr|crore)\b)?/gi,
  /\b\d[\d,]*(?:\.\d+)?(?:\s*(?:k|lakh|lakhs|rupees|inr|usd)\b)/gi,
];

const QUANTITY_PATTERNS = [
  /\b(?:\d+\s*[-–to]+\s*\d+|\d+|one|single|two|three|four|five)\s*(?:-|\s)?(?:pages?|screens?|posts?|reels?|products?|languages?)\b/gi,
];

function collectMatches(
  text: string,
  patterns: RegExp[],
  kind: PrescanFact["kind"]
): PrescanFact[] {
  const results: PrescanFact[] = [];

  for (const baseRegex of patterns) {
    const regex = new RegExp(baseRegex.source, baseRegex.flags);
    let match: RegExpExecArray | null;

    while ((match = regex.exec(text)) !== null) {
      const start = match.index;
      const end = start + match[0].length;
      const alreadyFound = results.some(
        (r) => start < r.end && end > r.start
      );
      if (!alreadyFound) {
        results.push({ kind, quote: text.slice(start, end), start, end });
      }
    }
  }
  return results;
}

interface TensionRule {
  id: string;
  severity: "contradiction" | "possible_tension";
  patternA: RegExp;
  patternB: RegExp;
  minBMatches?: number;
  summary: string;
}

const TENSION_RULES: TensionRule[] = [
  {
    id: "one-page-vs-multi-system",
    severity: "contradiction",
    patternA: /\b(one[- ]page|single[- ]page)\b/i,
    patternB: /\b(shop|store|blog|login|dashboard|admin|portal|ecommerce)\b/gi,
    minBMatches: 2,
    summary:
      "Request asks for a one-page site alongside multiple complex systems (e.g., shop, login, blog, dashboard).",
  },
  {
    id: "simple-low-budget-vs-heavy-scope",
    severity: "possible_tension",
    patternA: /\b(simple|low budget|budget is low|cheap)\b/i,
    patternB: /\b(shop|ecommerce|login|dashboard|admin|payment|booking)\b/gi,
    minBMatches: 2,
    summary:
      "Simple scope or tight budget may conflict with multiple advanced features — confirm MVP priorities.",
  },
  {
    id: "no-login-vs-account-features",
    severity: "contradiction",
    patternA: /\b(no login|without login|no accounts?)\b/i,
    patternB: /\b(user dashboard|admin dashboard|member profile|saved orders|account)\b/gi,
    minBMatches: 1,
    summary:
      "Request states no login is needed but mentions account-based features.",
  },
  {
    id: "ios-only-vs-android",
    severity: "contradiction",
    patternA: /\b(ios only|iphone only)\b/i,
    patternB: /\b(android|play store|apk)\b/gi,
    minBMatches: 1,
    summary: "Mentions iOS-only alongside Android/Play Store.",
  },
];

export function runPrescan(text: string): PrescanResult {
  const facts: PrescanFact[] = [
    ...collectMatches(text, DATE_PATTERNS, "date"),
    ...collectMatches(text, MONEY_PATTERNS, "money"),
    ...collectMatches(text, QUANTITY_PATTERNS, "quantity"),
  ].sort((a, b) => a.start - b.start);

  const tensions: TensionFlag[] = [];

  for (const rule of TENSION_RULES) {
    const matchA = text.match(rule.patternA);
    if (!matchA) continue;

    const bRegex = new RegExp(rule.patternB.source, rule.patternB.flags);
    const matchesB: string[] = [];
    let m: RegExpExecArray | null;
    while ((m = bRegex.exec(text)) !== null) {
      const val = m[0].toLowerCase();
      if (!matchesB.includes(val)) matchesB.push(val);
    }

    if (matchesB.length >= (rule.minBMatches ?? 1)) {
      tensions.push({
        id: rule.id,
        severity: rule.severity,
        summary: rule.summary,
        quoteA: matchA[0],
        quoteB: matchesB.join(", "),
      });
    }
  }

  return { facts, tensions };
}
