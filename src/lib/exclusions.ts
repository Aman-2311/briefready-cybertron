
import type { AuditItem } from "./schema";

const EXCLUSION_PATTERNS = [
  /^no\s+(?!(?:more than|less than|later than|fewer than|limit|restriction|additional cost|extra cost)\b)/i,
  /^without\s+/i,
  /^(?:do not|don't|must not)\s+(?:include|add|implement|build|support)\b/i,
  /\b(?:is|are)\s+(?:not required|not included|out of scope|excluded)\b/i,
  /\b(?:will not|won't)\s+be\s+included\b/i,
  /^(?:out of scope|excluded|exclusions?)\s*:/i,
];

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
  if (/\b(?:but|however|except|unless)\b/i.test(evidence)) {
    return false;
  }

  return EXCLUSION_PATTERNS.some((pattern) =>
    pattern.test(evidence)
  );
}

export function deriveExclusions(
  items: AuditItem[]
): string {
  const exclusions = items
    .filter(isExplicitExclusion)
    .map((item) => item.quote!.trim());

  return [...new Set(exclusions)].join("\n");
}
