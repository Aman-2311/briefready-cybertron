import type { AuditItem, BriefDraft } from "./schema";
import { getChecklists, type ProjectType } from "./detectType";

const TBC = "To be confirmed";

export function groupConfirmedClientReplies(
  items: Array<{
    status: string;
    label: string;
    answer?: string;
    source?: string;
    date?: string;
    replyQuote?: string;
  }>
) {
  const confirmedByReply = items.filter(
    (item) => item.status === "Confirmed by client reply" && item.answer
  );
  const openItems = items.filter(
    (item) => item.status === "Missing" || item.status === "Unclear"
  );

  return {
    confirmedByReply,
    toBeConfirmed: openItems.map((item) => ({
      ...item,
      displayValue: TBC,
    })),
  };
}

/**
 * Pure code template: fills the draft brief ONLY from verified Confirmed items.
 * Unconfirmed fields always default to "To be confirmed" so nothing is ever invented.
 */
export function buildBriefDraft(
  projectType: ProjectType,
  items: AuditItem[]
): BriefDraft {
  const projectLabel = getChecklists().projectTypes[projectType].label;

  const confirmed = items.filter(
    (i) =>
      i.status === "Confirmed" || i.status === "Confirmed by client reply"
  );
  const contextLabels = confirmed
    .filter((i) => i.category === "context")
    .map((i) => i.label);

  const confirmedDeliverables = confirmed
    .filter((i) => i.category === "deliverable" || i.category === "feature")
    .map((i) => i.label);

  const confirmedDate = confirmed.find((i) => i.category === "date");
  const timeline = confirmedDate
    ? confirmedDate.quote ?? confirmedDate.label
    : TBC;

  const confirmedBudget = confirmed.find(
    (i) =>
      i.category === "constraint" &&
      /\b(budget|rs|inr|₹|\$|lakh|cost|price|k)\b/i.test(
        `${i.label} ${i.quote ?? ""}`
      )
  );
  const budget = confirmedBudget
    ? confirmedBudget.quote ?? confirmedBudget.label
    : TBC;

  const clientResponsibilities = confirmed
    .filter((i) => i.category === "responsibility")
    .map((i) => i.label);

  const openQuestions = items
    .filter((i) => i.status === "Missing")
    .slice(0, 6)
    .map((i) => i.label);

  const contextSuffix =
    contextLabels.length > 0 ? ` (${contextLabels.join("; ")})` : "";
  const summary =
    confirmedDeliverables.length > 0
      ? `${projectLabel}${contextSuffix} with ${confirmedDeliverables.length} confirmed scope item(s); remaining decisions pending client confirmation.`
      : `${projectLabel}${contextSuffix} — scope, timeline, and deliverables are pending client confirmation.`;

  return {
    projectType: projectLabel,
    summary,
    confirmedDeliverables,
    timeline,
    budget,
    clientResponsibilities:
      clientResponsibilities.length > 0 ? clientResponsibilities : [TBC],
    openQuestions,
  };
}
