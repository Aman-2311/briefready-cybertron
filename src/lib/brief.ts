
import type { AuditItem, BriefDraft } from "./schema";
import { getChecklists, type ProjectType } from "./detectType";
import { isExplicitExclusion } from "./exclusions";

const TBC = "To be confirmed";

function isConfirmed(item: AuditItem): boolean {
  return (
    item.status === "Confirmed" ||
    (
      item.status === "Confirmed by client reply" &&
      Boolean(item.answer?.trim())
    )
  );
}

function confirmedValue(
  item: AuditItem,
  preferQuote = false
): string {
  if (item.status === "Confirmed" && item.answer?.trim()) return item.answer.trim();
  if (
    item.status === "Confirmed by client reply" &&
    item.answer?.trim()
  ) {
    return item.answer.trim();
  }

  return preferQuote
    ? item.quote?.trim() || item.label
    : item.label;
}

function describeDecision(item: AuditItem): string {
  if (
    item.status === "Confirmed by client reply" &&
    item.answer?.trim()
  ) {
    return `${item.label}: ${item.answer.trim()}`;
  }

  return item.label;
}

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
    (item) =>
      item.status === "Confirmed by client reply" &&
      item.answer?.trim()
  );

  const openItems = items.filter(
    (item) =>
      item.status === "Missing" ||
      item.status === "Unclear"
  );

  return {
    confirmedByReply,
    toBeConfirmed: openItems.map((item) => ({
      ...item,
      displayValue: TBC,
    })),
  };
}

export function buildBriefDraft(
  projectType: ProjectType,
  items: AuditItem[]
): BriefDraft {
  const projectLabel =
    getChecklists().projectTypes[projectType].label;

  const confirmed = items.filter(isConfirmed);

  const contextLabels = confirmed
    .filter((item) => item.category === "context")
    .map(describeDecision);

  const confirmedDeliverables = confirmed
    .filter(
      (item) =>
        (item.category === "deliverable" ||
          item.category === "feature") &&
        !isExplicitExclusion(item)
    )
    .map(describeDecision);

  const confirmedDate = confirmed.find(
    (item) => item.category === "date"
  );

  const timeline = confirmedDate
    ? confirmedValue(confirmedDate, true)
    : TBC;

  const confirmedBudget = confirmed.find((item) => {
    if (item.category !== "constraint") return false;

    const text = `${item.label} ${item.quote ?? ""} ${
      item.answer ?? ""
    }`;

    return (
      /\b(budget|rs|inr|lakh|cost|price)\b/i.test(text) ||
      /[₹$]\s*\d/.test(text)
    );
  });

  const budget = confirmedBudget
    ? confirmedValue(confirmedBudget, true)
    : TBC;

  const clientResponsibilities = confirmed
    .filter((item) => item.category === "responsibility")
    .map(describeDecision);

  const openQuestions = items
    .filter(
      (item) =>
        item.status === "Missing" ||
        item.status === "Unclear"
    )
    .map((item) => item.label);

  const contextSuffix =
    contextLabels.length > 0
      ? ` (${contextLabels.join("; ")})`
      : "";

  const summary =
    confirmedDeliverables.length > 0
      ? `${projectLabel}${contextSuffix} with ${
          confirmedDeliverables.length
        } confirmed scope item(s). ${
          openQuestions.length > 0
            ? "Remaining decisions pending client confirmation."
            : "No outstanding requirement items identified."
        }`
      : `${projectLabel}${contextSuffix} — deliverables are pending confirmation.`;

  return {
    projectType: projectLabel,
    summary,
    confirmedDeliverables,
    timeline,
    budget,
    clientResponsibilities:
      clientResponsibilities.length > 0
        ? clientResponsibilities
        : [TBC],
    openQuestions,
  };
}
