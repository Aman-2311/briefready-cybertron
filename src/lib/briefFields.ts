import type { AuditItem } from "./schema";
import { runPrescan } from "./prescan";

type Field = "budget" | "timeline";
const budgetCue = /\bbudget\b|\b(?:project|website|total project) (?:cost|fee|price)\b|बजट|बजेट/i;
const deadlineCue = /\b(?:deadline|timeline|launch|go live|due date|delivery date|(?:deliver|complete)(?: the)?(?: website| app| site| project)? by|finish by|due by)\b|डेडलाइन|अंतिम तारीख/i;
const unrelated = /\b(?:per (?:item|product|unit|month)|unit price|product price|product costs?|each|meeting|birthday|invoice|deposit|payment due|ad budget|marketing budget|event date)\b/i;

export function evidenceField(item: AuditItem): Field | undefined {
  const answer = item.answer?.trim();
  const text = answer || item.quote?.trim() || "";
  if (!text) return;
  const hint = item.id + " " + item.label;
  if (answer && (budgetCue.test(item.quote ?? "") || /budget_range|budget\b/i.test(hint))) return "budget";
  if (answer && deadlineCue.test(hint)) return "timeline";
  if (unrelated.test(text)) return;
  const facts = runPrescan(text).facts;
  const money = facts.some(f => f.kind === "money");
  const date = facts.some(f => f.kind === "date");
  if (money && date) return;
  if (budgetCue.test(text) && /\d/.test(text) && !date) return "budget";
  if (deadlineCue.test(text) && !money && (date || /\d+\s*(?:days?|weeks?|months?)\b|\d{4}-\d\d-\d\d/i.test(text))) return "timeline";
  // A short quoted value needs context. Retain legacy standalone currency constraints.
  if (item.start != null || unrelated.test(item.label)) return;
  if (facts.some(f => f.quote === text && f.kind === "money") &&
      (budgetCue.test(item.label) || (item.category === "constraint" && item.label === text))) return "budget";
  if (date && deadlineCue.test(item.label) && facts.some(f => f.quote === text)) return "timeline";
}

export function resolveField(items: AuditItem[], field: Field) {
  const matches = items.filter(i => i.status.startsWith("Confirmed") && evidenceField(i) === field);
  const answers = matches.filter(i => i.answer?.trim());
  const candidates = answers.length ? answers : matches;
  const values = new Set<string>();
  for (const item of candidates) {
    const text = (item.answer || item.quote || "").trim();
    const facts = runPrescan(text).facts.filter(f => f.kind === (field === "budget" ? "money" : "date"));
    for (const value of facts.length ? facts.map(f => f.quote) : [text]) {
      values.add(value.toLowerCase().replace(/₹|\brs\.?/g, "inr").replace(/[\s,]/g, ""));
    }
  }
  const first = candidates[0];
  return {
    conflict: values.size > 1,
    value: values.size === 1 ? (first.answer?.trim() || first.quote?.trim()) : undefined,
  };
}

// Only strip a complete budget wrapper. Preserve ranges, limits, fees and units.
export function displayBudget(value: string, items: AuditItem[], language: string) {
  if (language !== "English") return value;
  const amount = value.match(/^(?:budget|बजट|बजेट)\s*(?:is\s+|[:=]\s*)?((?:₹|\$|€|£|INR|USD|Rs\.?)\s*(?:\d+|\d{1,3}(?:,\d{2})*,\d{3})(?:\.\d{1,2})?)(?:\s+(?:है|आहे|hai))?[.।]?$/iu)?.[1];
  if (!amount || !items.some(i => i.status === "Confirmed" && !i.answer && i.quote?.trim() === value)) return value;
  return resolveField(items, "budget").value === value ? amount : value;
}

export const revisionCue = /\b(revisions?|rounds? of edits|edit limit)\b|रिवीजन|दुरुस्ती/i;

export function revisionTerm(item: AuditItem) {
  if (item.status !== "Confirmed" && item.status !== "Confirmed by client reply") return;
  const value = (item.answer || (item.status === "Confirmed" && item.quote) || "").trim();
  if (!value || !revisionCue.test(item.label + " " + value) ||
      /\?|\b(?:maybe|might|possibly|unclear|tbd|pending|confirm|confirmed later|if|or|optional|estimate|estimated)\b/i.test(value)) return;
  if (/^(?:\d+|zero|one|two|three|four|five|six|seven|eight|nine|ten|none|unlimited)$/i.test(value))
    return "Revisions: " + value;
  if (/(?:\b(?:no|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|unlimited|\d+)[ -]+(?:rounds? of )?(?:revisions?|edits?|rounds?)\b|\b(?:revisions?|edit limit)(?: limit| rounds?)?\s*[:=-]?\s*(?:\d+|none|unlimited)\b)/i.test(value))
    return revisionCue.test(value) ? value : "Revisions: " + value;
}
