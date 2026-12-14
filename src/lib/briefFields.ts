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
