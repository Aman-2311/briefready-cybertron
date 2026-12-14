import type { AuditItem } from "./schema";

export interface RawCandidateItem {
  category: AuditItem["category"];
  status: "Confirmed" | "Unclear";
  label: string;
  quote: string;
  note: string | null;
  confidence: AuditItem["confidence"];
  why: string;
  coveredDecisionKey: string | null;
}

export interface VerifiedCandidate extends AuditItem {
  coveredDecisionKey: string | null;
  wasDemoted: boolean;
}

export interface VerifySummary {
  items: VerifiedCandidate[];
  /** How many AI claims failed quote verification and were demoted */
  rejectedQuoteCount: number;
}

interface QuoteSpan {
  start: number;
  end: number;
  exactText: string;
}

/**
 * Finds a quote inside originalText and returns exact UTF-16 start/end offsets.
 * Supports English, Hinglish, Hindi, Marathi, and other Unicode scripts.
 */
export function locateQuoteInText(
  originalText: string,
  rawQuote: string
): QuoteSpan | null {
  const quote = rawQuote.trim();
  if (!quote || !originalText) return null;

  // Match a contiguous span so a model cannot omit negations or change numbers.
  const pattern = quote.replace(/[.*+?^\u0024{}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  const match = new RegExp(pattern, "iu").exec(originalText);
  if (match) return { start: match.index, end: match.index + match[0].length, exactText: match[0] };
  return null;
}

/**
 * Verifies every AI-extracted item against originalText.
 * Any claim whose quote does not exist in the client's message is demoted to "Missing"
 * Quote presence alone cannot prove the interpretation.
 */
export function verifyExtractedItems(
  originalText: string,
  candidates: RawCandidateItem[]
): VerifySummary {
  const verified: VerifiedCandidate[] = [];
  let rejectedQuoteCount = 0;

  candidates.forEach((candidate, idx) => {
    const span = locateQuoteInText(originalText, candidate.quote);

    if (span) {
      verified.push({
        id: `ai-${idx + 1}`,
        category: candidate.category,
        status: candidate.status,
        label: candidate.label.trim(),
        quote: span.exactText,
        start: span.start,
        end: span.end,
        note: candidate.note,
        confidence: candidate.confidence,
        why: candidate.why.trim(),
        coveredDecisionKey: candidate.coveredDecisionKey,
        wasDemoted: false,
      });
    } else {
      rejectedQuoteCount += 1;
      verified.push({
        id: `demoted-${idx + 1}`,
        category: candidate.category,
        status: "Missing",
        label: candidate.label.trim(),
        quote: null,
        start: null,
        end: null,
        note: "Needs review — unverified claim demoted (no matching quote found in client message).",
        confidence: "low",
        why: candidate.why.trim(),
        coveredDecisionKey: null,
        wasDemoted: true,
      });
    }
  });

  return { items: verified, rejectedQuoteCount };
}