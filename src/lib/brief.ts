
import type { AuditItem, BriefDraft } from "./schema";
import { getChecklists, type ProjectType } from "./detectType";
import { evidenceField, resolveField, revisionTerm } from "./briefFields";
import { isExplicitExclusion, needsExclusionReview } from "./exclusions";
import { websitePages } from "./scopeEvidence";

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

const pageCounts: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
};

function websitePageCount(value: string): number | undefined {
  const match = value.match(/\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)[ -]+page\s+(?:website|site)\b/i);
  if (!match) return undefined;
  const count = Number(match[1]) || pageCounts[match[1].toLowerCase()];
  return count >= 2 && count <= 10 ? count : undefined;
}

function consolidateWebsitePages(items: AuditItem[], entries: Array<{ item: AuditItem; text: string }>) {
  const websites = items.filter(item => {
    if (!isConfirmed(item) || !["deliverable", "feature"].includes(item.category) ||
        /^specific\s+pages?$/i.test(item.label.trim()) || isExplicitExclusion(item) ||
        needsExclusionReview(item) || evidenceField(item)) return false;
    return [item.label, item.answer ?? "", item.quote ?? ""].some(value =>
      /\b(?:website|site)\b/i.test(value) && websitePageCount(value) !== undefined);
  });
  if (websites.length !== 1) return entries.map(entry => entry.text);

  const website = websites[0];
  const websiteEntry = entries.find(entry => entry.item.id === website.id);
  if (!websiteEntry) return entries.map(entry => entry.text);
  const count = [website.answer, website.label, website.quote].find(value =>
    value && websitePageCount(value) !== undefined);
  if (!count) return entries.map(entry => entry.text);
  const pageCount = websitePageCount(count)!;
  const websitePageText = count.match(/\b(?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)[ -]+page\s+(?:website|site)\b(?:\s*\([^)]*\))?/i)?.[0]
    ?? count.trim();
  const pageItems = items.filter(item => isConfirmed(item) &&
    /\bspecific\s+pages?\b/i.test(item.label) && !isExplicitExclusion(item) && !needsExclusionReview(item));

  // Prefer a current confirmed answer over its older source quote. If there is
  // no answer, the verified page-list quote can supply names when it agrees
  // with the website's own evidence.
  const answerSources = pageItems.map(item => item.answer?.trim()).filter((value): value is string => Boolean(value));
  const pageSources = answerSources.length ? answerSources : pageItems
    .map(item => item.quote?.trim()).filter((value): value is string => Boolean(value));
  const sources = pageSources.length ? pageSources : [website.quote ?? ""];
  const pages = websitePages(`${pageCount}-page website`, sources);
  if (pages.length !== pageCount) return entries.map(entry => entry.text);

  const text = websitePageCount(websiteEntry.text) === pageCount &&
    websitePages(websiteEntry.text, []).length === pageCount
    ? websiteEntry.text
    : `${websitePageText} (${pages.join(", ")})`;
  const matchingPageIds = new Set(pageItems.filter(item => {
    const sourcesForItem = item.answer?.trim() ? [item.answer.trim()] : [item.quote ?? ""];
    const itemPages = websitePages(`${pageCount}-page website`, sourcesForItem);
    return itemPages.length === pages.length && itemPages.every((name, index) => name === pages[index]);
  }).map(item => item.id));

  return entries.filter(entry => !matchingPageIds.has(entry.item.id))
    .map(entry => entry.item.id === website.id ? text : entry.text);
}

export function buildBriefSummary(
  projectType: ProjectType,
  items: AuditItem[],
  confirmedDeliverables: string[],
  openQuestions: string[]
): string {
  const projectLabel = getChecklists().projectTypes[projectType].label;
  const contextLabels = items.filter(item => isConfirmed(item) && item.category === "context")
    .map(item => item.answer?.trim() || item.quote?.trim() || item.label);
  const contextSuffix = contextLabels.length > 0 ? ` (${contextLabels.join("; ")})` : "";

  return confirmedDeliverables.length > 0
    ? `${projectLabel}${contextSuffix} with ${confirmedDeliverables.length} confirmed scope item(s). ${
      openQuestions.length > 0
        ? "Remaining decisions pending client confirmation."
        : "No outstanding requirement items identified."
    }`
    : `${projectLabel}${contextSuffix} — deliverables are pending confirmation.`;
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
  const projectLabel = getChecklists().projectTypes[projectType].label;
  const confirmed = items.filter(isConfirmed);

  const deliverableEntries = confirmed
    .filter(
      (item) =>
        (item.category === "deliverable" ||
          item.category === "feature") &&
        !isExplicitExclusion(item) && !needsExclusionReview(item) && !evidenceField(item) && !revisionTerm(item)
    )
    .map(item => ({ item, text: describeDecision(item) }));
  const confirmedDeliverables = consolidateWebsitePages(confirmed, deliverableEntries);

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
  const summary = buildBriefSummary(projectType, confirmed, confirmedDeliverables, openQuestions);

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
