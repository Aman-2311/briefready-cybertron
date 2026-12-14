
import type { AuditItem } from "./schema";

const EXCLUSION_PATTERNS = [
  /^no\s+(?!(?:more than|less than|later than|fewer than|limit|restriction|additional cost|extra cost)\b)/i,
  /^without\s+/i,
  /^(?:do not|don't|must not)\s+(?:include|add|implement|build|support)\b/i,
  /\b(?:is|are)\s+(?:not required|not included|out of scope|excluded)\b/i,
  /\b(?:will not|won't)\s+be\s+included\b/i,
  /^(?:out of scope|excluded|exclusions?)\s*:/i,
];

const negativeEnding = /\s(?:nahi+n?\s+chahiye|नहीं\s+चाहिए|नको|नकोय|नाही\s+हवे)[.!।]?$/iu;
const featureTerm = /\b(?:payments?|checkout|login|booking|dashboard|chat|cart|integration|gateway|notifications?|app)\b|भुगतान|पेमेंट|लॉगिन|बुकिंग|चैट|अ‍ॅप|अॅप/iu;

// Restore adjacent negation when the provider returned only the feature noun.
export function includeNegation(text: string, item: AuditItem) {
  if (item.start == null || item.end == null || !featureTerm.test(item.quote ?? "")) return;
  const before = text.slice(0, item.start).match(/\b(?:no|without)\s+$/i)?.[0];
  const after = text.slice(item.end).match(/^\s+(?:nahi+n?\s+chahiye|नहीं\s+चाहिए|नकोय?|नाही\s+हवे)(?=[.!।,;\s]|$)[.!।]?/iu)?.[0];
  if (!before && !after) return;
  const start = item.start - (before?.length ?? 0);
  const suffix = before && text.slice(item.end).match(/^\s+in V\d+\b[.!]?/i)?.[0];
  const end = item.end + (after || suffix || "").length;
  return { start, end, quote: text.slice(start, end) };
}

export function isExplicitExclusion(
  item: AuditItem
): boolean {
  if (item.status !== "Confirmed") return false;

  if (
    item.category !== "constraint" &&
    item.category !== "feature" &&
    item.category !== "deliverable"
  ) {
    return false;
  }

  const evidence = item.quote?.trim();

  if (!evidence) return false;

  // Avoid automatically interpreting mixed positive
  // and negative statements as a single exclusion.
  if (/\b(?:but|however|except|unless|and|lekin|aur|prefer|preference|revisions?|rounds?|spend|budget|cost|price|fees?|charges?|more|less|limit|than)\b|[,;]|\p{Sc}|लेकिन|परंतु|आणि|पण\s|और\s|बजट|बजेट|संशोधन|रिवीजन|सुधार|दुरुस्ती|पसंद|प्राधान्य/iu.test(evidence)) {
    return false;
  }

  if (/^(?:no|without)\s+(?:need to|problem|rush|issues?|preference|strict|specific|fixed|extra|additional|later|earlier|deadline|minimum|maximum)\b/i.test(evidence)) return false;
  if (negativeEnding.test(evidence)) return featureTerm.test(evidence);
  if (/\b(?:colour|color|font|theme|style|pasand|preference|pasandida|zyada|se adhik)\b|रंग|ज़्यादा|ज्यादा|पेक्षा|जास्त|अधिक/iu.test(evidence)) return false;

  return EXCLUSION_PATTERNS.some((pattern) =>
    pattern.test(evidence)
  );
}

export function needsExclusionReview(item: AuditItem): boolean {
  const text = item.quote ?? "";
  return item.status === "Confirmed" && !item.answer &&
    /(?:\bno\s|\bwithout\b|\bnot included\b|nahi[n]?\s+chahiye|नहीं चाहिए|नको)/iu.test(text) &&
    /(?:\b(?:but|however|except|unless|and|lekin|aur|include|add|need|want)\b|[,;]|लेकिन|आणि|पण\s|और\s)/iu.test(text);
}

export function deriveExclusions(
  items: AuditItem[]
): string {
  const exclusions = items
    .filter(isExplicitExclusion)
    .map((item) => item.quote!.trim());

  return [...new Set(exclusions)].join("\n");
}
