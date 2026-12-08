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

  // Pass 1: exact case-insensitive substring match
  const lowerOriginal = originalText.toLowerCase();
  const lowerQuote = quote.toLowerCase();
  const exactIndex = lowerOriginal.indexOf(lowerQuote);

  if (exactIndex !== -1) {
    const end = exactIndex + quote.length;
    return {
      start: exactIndex,
      end,
      exactText: originalText.slice(exactIndex, end),
    };
  }

  // Pass 2: tolerant word-sequence match (4+ words), preserving combining marks (\p{M}) for Indic scripts
  const wordRegex = /[\p{L}\p{M}\p{N}]+/gu;
  const quoteWords = lowerQuote.match(wordRegex) ?? [];
  if (quoteWords.length < 4) return null;

  const textTokens: Array<{ word: string; start: number; end: number }> = [];
  let match: RegExpExecArray | null;
  while ((match = wordRegex.exec(lowerOriginal)) !== null) {
    textTokens.push({
      word: match[0],
      start: match.index,
      end: match.index + match[0].length,
    });
  }

  if (textTokens.length < quoteWords.length) return null;

  const minRequired = Math.ceil(quoteWords.length * 0.9);
  for (let i = 0; i < textTokens.length; i++) {
    if (textTokens[i].word !== quoteWords[0]) continue;

    let qIdx = 0;
    let matched = 0;
    let lastMatchedToken = i;
    const maxSpan = Math.min(textTokens.length, i + quoteWords.length + 3);

    for (let t = i; t < maxSpan && qIdx < quoteWords.length; t++) {
      if (textTokens[t].word === quoteWords[qIdx]) {
        matched += 1;
        lastMatchedToken = t;
        qIdx += 1;
      }
    }

    if (matched >= minRequired) {
      const start = textTokens[i].start;
      const end = textTokens[lastMatchedToken].end;
      return {
        start,
        end,
        exactText: originalText.slice(start, end),
      };
    }
  }

  return null;
}

/**
 * Verifies every AI-extracted item against originalText.
 * Any claim whose quote does not exist in the client's message is demoted to "Missing"
 * so invented facts can never enter the Confirmed list or final brief.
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