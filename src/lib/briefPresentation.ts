import type { SavedBriefEntry } from "./workspaceStore";
import { displayBudget, revisionCue, revisionTerm } from "./briefFields";
import { displayExclusions } from "./exclusions";

// Build client-facing values without modifying the editable draft, evidence or snapshots.
export function briefPresentation(project: SavedBriefEntry) {
  const { result } = project;
  const { items, brief, outputLanguage } = result;
  const questions = [...result.questions, ...project.sentQuestions.flatMap(snapshot => snapshot.questions)];
  const canonicalDecisionItemIds = new Set<string>();
  const canonicalClientDecisions = project.decisions.map((decision) => {
    const question = questions.find(q => q.id === decision.questionId);
    if (question?.linkedItemId) canonicalDecisionItemIds.add(question.linkedItemId);
    const linked = result.items.find(item => item.id === question?.linkedItemId);
    const revision = Boolean((linked && revisionTerm(linked)) ||
      revisionCue.test(question?.question ?? "") || revisionCue.test(decision.answer));
    return {
      revision,
      decision: question?.question ?? "Recorded client decision",
      answer: decision.answer,
      source: decision.source,
      date: decision.date || "Not recorded",
      quote: decision.replyQuote,
    };
  });
  const approved = items.find(item => item.status === "Confirmed" && item.answer && revisionTerm(item) &&
    project.proposals.some(p => p.approval && p.changes.some(c => c.area === "revisions" &&
      p.decisions[c.id] === "accept" && c.proposedValue === item.answer &&
      (c.baselineId === "item-" + item.id || item.id === "scope-" + c.id))));
  const decisions = canonicalClientDecisions.filter(d => !approved || !d.revision);
  // F5.1 updates the page-list answer from approval evidence. It is already
  // present in the website deliverable and is not a separate clarification.
  const legacyClientDecisions = items
    .filter(item => !/^specific pages?$/i.test(item.label.trim()) || !project.proposals.some(p =>
      p.projectId === project.id && p.approval && p.approval.evidence === item.replyQuote &&
      p.approval.date === item.date && p.changes.some(c => c.baselineId?.startsWith("page:") &&
        c.kind === "removed" && p.decisions[c.id] === "accept")))
    .filter((item) => item.status === "Confirmed by client reply" && item.answer?.trim() && !canonicalDecisionItemIds.has(item.id))
    .filter(item => !revisionTerm(item) || (!approved && !decisions.some(d => d.revision && d.answer === item.answer)))
    .map((item) => ({
      decision: item.label,
      answer: item.answer ?? "",
      source: item.source ?? "Source not recorded",
      date: item.date ?? "Not recorded",
      quote: item.replyQuote,
    }));
  const confirmedClientDecisions = [...decisions, ...legacyClientDecisions];
  const represented = decisions.some(d => d.revision) ||
    items.some(item => item.status === "Confirmed by client reply" && revisionTerm(item));
  const terms = approved ? [revisionTerm(approved)!] : represented ? [] :
    [...new Set(items.map(revisionTerm).filter((term): term is string => Boolean(term)))];

  return {
    confirmedClientDecisions,
    scopeTerms: terms.length === 1 ? terms : [],
    budget: displayBudget(brief.budget, items, outputLanguage),
    exclusions: displayExclusions(project.exclusions, items, outputLanguage),
  };
}
