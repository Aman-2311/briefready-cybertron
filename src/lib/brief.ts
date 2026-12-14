
import type { AuditItem, BriefDraft } from "./schema";
import { getChecklists, type ProjectType } from "./detectType";
import { evidenceField, resolveField } from "./briefFields";
import { isExplicitExclusion, needsExclusionReview } from "./exclusions";

const TBC = "To be confirmed";

export function getUnresolvedBriefItems(items: AuditItem[]): AuditItem[] {
  return items.filter((item) => item.status === "Missing" || item.status === "Unclear");
}

function isConfirmed(item: AuditItem): boolean {
  return (
    item.status === "Confirmed" ||
    (
      item.status === "Confirmed by client reply" &&
      Boolean(item.answer?.trim())
    )
  );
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
    .map((item) => item.answer?.trim() || item.quote?.trim() || item.label);

  const confirmedDeliverables = confirmed
    .filter(
      (item) =>
        (item.category === "deliverable" ||
          item.category === "feature") &&
        !isExplicitExclusion(item) && !needsExclusionReview(item) && !evidenceField(item)
    )
    .map(describeDecision);

  const deadline = resolveField(confirmed, "timeline");
  const price = resolveField(confirmed, "budget");
  const timeline = deadline.value ?? TBC;
  const budget = price.value ?? TBC;

  const clientResponsibilities = confirmed
    .filter((item) => item.category === "responsibility")
    .map(describeDecision);

  const openQuestions = getUnresolvedBriefItems(items).map((item) => item.label);

  if (price.conflict) openQuestions.push("Confirm the conflicting project budgets.");
  if (deadline.conflict) openQuestions.push("Confirm the conflicting deadlines.");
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
