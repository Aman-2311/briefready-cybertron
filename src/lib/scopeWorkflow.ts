import { approvalSchema, baselineSchema, digest, fingerprint, responseSchema,
  type Approval, type Proposal, type Row } from "./scopeContract";
import { type ExpansionApprovals, createNextSnapshot, normalizeToken, resolved, reverses } from "./scopeVersioning";
import { blocked, clausesOf, unresolvedInstructions, pageRequest, pageTarget, websitePages } from "./scopeEvidence";
import { evidenceField, revisionCue } from "./briefFields";
import { isExplicitExclusion } from "./exclusions";
import { projectDeliverables, type SavedBriefEntry as Project } from "./workspaceStore";
import { replySourceSchema, type AuditItem } from "./schema";
import { buildBriefDraft, buildBriefSummary } from "./brief";

export const versionOf = (p: Project) => Math.max(0, ...p.scopeVersions.map(v => v.version));
const exclusions = (p: Project) => p.exclusions.split(/[\n;]/).map(s => s.trim()).filter(Boolean);
const confirmed = (i: AuditItem) => i.status === "Confirmed" || i.status === "Confirmed by client reply";
const same = (a: string, b: string) => normalizeToken(a) === normalizeToken(b);

function reconcileApprovedPageList(
  project: Project,
  pageChange: Proposal["changes"][number],
  previousRows: Row[],
  nextNames: string[],
  approval: Approval
) {
  if (!pageChange.baselineId?.startsWith("page:")) return;
  const parentId = pageChange.baselineId.split(":")[1];
  const previousNames = previousRows
    .filter(row => row.id.startsWith(`page:${parentId}:`))
    .map(row => row.value.replace(/\s+page$/i, ""));
  const removedName = pageChange.previousValue?.replace(/\s+page$/i, "");
  if (!removedName || previousNames.length !== nextNames.length + 1 ||
      previousNames.filter(name => !same(name, removedName)).length !== nextNames.length ||
      !previousNames.filter(name => !same(name, removedName)).every(name => nextNames.some(next => same(name, next)))) return;

  const candidates = project.result.items.filter(item =>
    confirmed(item) && /^specific pages?$/i.test(item.label.trim()));
  const matching = candidates.filter(item => {
    const source = item.answer?.trim() || item.quote?.trim() || "";
    const sourceNames = websitePages(`${previousNames.length}-page website`, [source]);
    return sourceNames.length === previousNames.length &&
      sourceNames.every(name => previousNames.some(previous => same(name, previous)));
  });
  if (matching.length !== 1) return;

  const [target] = matching;
  const replySource = replySourceSchema.safeParse(approval.source);
  project.result.items = project.result.items.map(item => item.id === target.id ? {
    ...item,
    status: "Confirmed by client reply",
    answer: nextNames.join(", "),
    source: replySource.success ? replySource.data : undefined,
    date: approval.date,
    replyQuote: approval.evidence,
  } : item);
}

export function scopeBaseline(p: Project) {
  const { brief, items, questions } = p.result;
  const requirements: Row[] = [];
  function push(area: Row["area"], id: string, value: string) {
    if (value.trim()) requirements.push({ area, id, value });
  }
  // The same row keeps its ID when other rows move. Detect collisions via the schema.
  function list(area: Row["area"], values: string[]) {
    const seen = new Map<string, number>();
    for (const value of values) {
      const text = value.trim();
      const count = seen.get(text) ?? 0;
      seen.set(text, count + 1);
      let code = 2166136261;
      for (let i = 0; i < text.length; i++) code = Math.imul(code ^ text.charCodeAt(i), 16777619);
      push(area, area + "-" + (code >>> 0).toString(36) + "-" + count, text);
    }
  }
  list("deliverable", brief.confirmedDeliverables);
  list("responsibility", brief.clientResponsibilities);
  list("exclusion", exclusions(p));
  push("budget", "budget", brief.budget);
  push("deadline", "deadline", brief.timeline);
  for (const i of items.filter(confirmed)) {
    if (isExplicitExclusion(i)) continue;
    const value = i.answer?.trim() || i.quote?.trim() || i.label;
    const description = i.label + ": " + value;
    const fieldType = evidenceField(i);
    if (revisionCue.test(description) && !requirements.some(r => r.area === "revisions")) {
      push("revisions", "item-" + i.id, value);
    } else if (fieldType) {
      const area = fieldType === "timeline" ? "deadline" : "budget";
      const field = requirements.find(r => r.area === area);
      if (!field) push(area, area, value);
      else if (!resolved(field.value) && i.answer) field.value = value;
      else if (i.answer && !same(field.value, value)) push("requirement", "item-" + i.id, description);
    } else if (i.answer || ["constraint", "other"].includes(i.category)) {
      if (!requirements.some(r => same(r.value, description) || same(r.value, value)))
        push("requirement", "item-" + i.id, description);
    }
  }
  for (const d of p.decisions) {
    const q = questions.find(q => q.id === d.questionId);
    if ((!q?.linkedItemId || !items.some(i => i.id === q.linkedItemId && i.answer)) && resolved(d.answer))
      push("requirement", "decision-" + d.questionId, (q?.question ?? d.questionId) + ": " + d.answer);
  }
  const sites = requirements.filter(r => r.area === "deliverable" && /\bwebsite\b/i.test(r.value));
  if (sites.length === 1) {
    const site = sites[0];
    const sources = p.originalAnalysis.originalText.split(/[.!?;\n]/).filter(t =>
      /\bpages?\b|\bwebsite\s*(?:with|including|:|\()/i.test(t));
    const pageDecisions = p.decisions.filter(d => {
      const q = questions.find(q => q.id === d.questionId) ??
        p.sentQuestions.flatMap(snapshot => snapshot.questions).find(q => q.id === d.questionId);
      return /page/i.test([d.questionId, q?.question, q && "decisionKey" in q ? q.decisionKey : ""].join(" "));
    });
    const pages = websitePages(site.value, [...sources,
      ...pageDecisions.map(d => d.answer),
      ...items.filter(i => confirmed(i) && i.answer && /page/i.test(i.label)).map(i => i.answer!)]);
    if (pages.length && requirements.length + pages.length <= 100) {
      // Keep the source decision in history without reintroducing an obsolete page list.
      const pageSourceIds = new Set(pageDecisions.map(d => "decision-" + d.questionId));
      for (const i of items.filter(i => i.answer && /page/i.test(i.label))) pageSourceIds.add("item-" + i.id);
      for (let i = requirements.length - 1; i >= 0; i--) {
        const row = requirements[i];
        if (pageSourceIds.has(row.id) && pages.every(page => normalizeToken(row.value).includes(normalizeToken(page)))) requirements.splice(i, 1);
      }
      pages.forEach((name, index) => push("requirement", "page:" + site.id + ":" + index, name + " page"));
    }
  }
  return baselineSchema.parse({ projectId: p.id, version: versionOf(p), requirements });
}

function snapshot(p: Project, label: string) {
  return { label, sourceText: p.result.originalText, brief: p.result.brief,
    items: p.result.items, deliverables: projectDeliverables(p), notes: p.notes, exclusions: p.exclusions };
}

export function confirmBaseline(p: Project): Project {
  if (p.confirmedBaseline) throw new Error("Baseline already confirmed.");
  const data = snapshot(p, "Freelancer baseline");
  const versions = versionOf(p) ? p.scopeVersions : createNextSnapshot([], data);
  return { ...p, scopeVersions: versions, confirmedBaseline: structuredClone({
    ...data, version: Math.max(...versions.map(v => v.version)), createdAt: new Date().toISOString(),
  }) };
}

export function history(p: Project) {
  const base = p.confirmedBaseline;
  return p.scopeVersions.map(v => base?.version === v.version ? base : v).sort((a, b) => a.version - b.version);
}

// Expose only the accepted values needed to check expansion coverage. Historical
// records predate current request wording, so never regenerate their approval text.
export function recordedScopeApprovals(p: Project): ExpansionApprovals {
  const versions = new Set(p.scopeVersions.map(v => v.version));
  const records = new Map<number, { value: string; previous: string | null; reversal?: string }[]>();
  for (const proposal of p.proposals) {
    const { approval, version, projectId, changes, decisions } = proposal;
    if (!approval || !p.confirmedBaseline || version < p.confirmedBaseline.version ||
        p.proposals.some(other => other !== proposal && other.approval?.version === approval.version) ||
        projectId !== p.id || !versions.has(version) || !versions.has(version + 1) ||
        approval.version !== version + 1 || !approval.request.trim() || !approvalSchema.safeParse(approval).success ||
        !changes.every(c => decisions[c.id]) || !changes.some(c => decisions[c.id] === "accept")) continue;
    const acceptedWork = changes.filter(c => decisions[c.id] === "accept");
    if (acceptedWork.some(c => c.kind === "unclear" || c.kind === "unchanged" ||
        !c.evidence.every(e => proposal.message.includes(e)))) continue;
    records.set(approval.version, acceptedWork.flatMap(c =>
      c.area === "deliverable" && c.proposedValue && c.evidence.some(e => e.includes(c.proposedValue!))
        ? [{ value: c.proposedValue, previous: c.previousValue, reversal: c.reversedExclusion?.value }] : []));
  }
  return records;
}

export function versionLabel(p: Project, unsaved = false) {
  const latest = history(p).at(-1);
  const prefix = latest ? "v" + latest.version : "Unversioned";
  if (unsaved) return prefix + " · Unsaved draft";
  if (!latest || !p.confirmedBaseline) return prefix + " · Audit draft";
  const { version, brief, items, sourceText, deliverables, notes, exclusions } = latest;
  if (JSON.stringify({ brief, items, sourceText, deliverables, notes, exclusions }) !== JSON.stringify(snapshotFields(p)))
    return prefix + " · Working edits";
  return prefix + " · " + (recordedScopeApprovals(p).has(version)
    ? "Client-approved changes" : "Freelancer baseline");
}

function snapshotFields(p: Project) {
  const { brief, items, sourceText, deliverables, notes, exclusions } = snapshot(p, "");
  return { brief, items, sourceText, deliverables, notes, exclusions };
}

async function validate(p: Project, message: string, raw: unknown) {
  const r = responseSchema.parse(raw);
  const baseline = scopeBaseline(p);
  if (!p.confirmedBaseline || p.id !== r.projectId || r.version !== baseline.version ||
    r.fingerprint !== await fingerprint(baseline) || r.proposalId !== await digest([r.fingerprint, message]))
    throw new Error("Stale or unrelated proposal. Analyze again.");
  const ids = new Set<string>();
  for (const c of [...r.changes, ...r.unchanged]) {
    const old = baseline.requirements.find(row => row.id === c.baselineId);
    const reversal = c.reversedExclusion;
    const reversalExpected = c.area === "deliverable" && c.proposedValue &&
      (c.kind === "added" || c.kind === "modified") &&
      baseline.requirements.some(row => row.area === "exclusion" && reverses(row.value, c.proposedValue!));
    if (c.kind !== "unclear" && c.kind !== "unchanged") {
      if (blocked(c, message)) throw new Error("Conflicting or ambiguous request. Analyze again.");
      const pages = clausesOf(message).filter(t => pageRequest(t) && c.evidence.some(e => t.includes(e) || e.includes(t)));
      if (c.kind === "removed" && old && !old.id.startsWith("page:") &&
          !c.evidence.some(e => (" " + normalizeToken(e) + " ").includes(" " + normalizeToken(old.value) + " ")))
        throw new Error("Removal must name the original requirement.");
      if ((pages.length || old?.id.startsWith("page:")) &&
          (pages.length !== 1 || c.kind !== "removed" || !old || pageTarget(baseline.requirements, pages[0])?.id !== old.id))
        throw new Error("Cannot verify the page removal.");
    }
    if (ids.has(c.id) || c.evidence.some(e => !message.includes(e)) ||
        r.unchanged.includes(c) !== (c.kind === "unchanged") ||
        Boolean(reversalExpected) !== Boolean(reversal) ||
        (c.kind === "added" && c.previousValue !== null) ||
        (c.kind === "added" && ["deadline", "budget", "revisions"].includes(c.area) &&
          baseline.requirements.some(row => row.area === c.area)) ||
        (c.baselineId !== null && (!old || old.area !== c.area || old.value !== c.previousValue)) ||
        (c.kind === "added" && old) || (["modified", "removed"].includes(c.kind) && !old) ||
        (["added", "modified"].includes(c.kind) && (!c.proposedValue || !c.evidence.some(e => e.includes(c.proposedValue!)))) ||
        (c.kind === "removed" && c.proposedValue !== null) ||
        (reversal && (c.area !== "deliverable" || !c.proposedValue || !reverses(reversal.value, c.proposedValue) ||
          !baseline.requirements.some(row => row.area === "exclusion" && row.id === reversal.id && row.value === reversal.value))))
      throw new Error("Invalid scope response. Analyze again.");
    ids.add(c.id);
  }
  return r;
}

export async function resumeProposal(p: Project, id: string): Promise<Project> {
  const a = p.proposals.find(item => item.proposalId === id);
  if (!a || a.approval) throw new Error("Proposal closed or unavailable.");
  await validate(p, a.message, a);
  return { ...p, proposals: [a, ...p.proposals.filter(item => item !== a)] };
}

export async function receiveProposal(p: Project, message: string, raw: unknown): Promise<Project> {
  const r = await validate(p, message, raw);
  if (!r.changes.length) {
    const missing = unresolvedInstructions({ ...r, message, decisions: {}, fee: "", timelineImpact: "" });
    if (missing.length) throw new Error("No verified changes. Clarify and analyze again: " + missing.join(" / "));
    throw new Error(r.reviewRequired ? "Review required. No verified changes available." : "No changes detected.");
  }
  const existing = p.proposals.find(a => a.proposalId === r.proposalId);
  const reusable = existing && JSON.stringify(existing.changes) === JSON.stringify(r.changes);
  const next = reusable ? { ...existing, ...r } : { ...r, message, decisions: {}, fee: "", timelineImpact: "" };
  return { ...p, proposals: [next, ...p.proposals.filter(a => a !== existing)] };
}

export function review(p: Project, edits: Partial<Pick<Proposal, "decisions" | "fee" | "timelineImpact">>) {
  const [current, ...rest] = p.proposals;
  if (!current || current.approval) throw new Error("Proposal is closed.");
  const next = { ...current, ...edits };
  if (next.changes.some(c => next.decisions[c.id] === "accept" && blocked(c, next.message)))
    throw new Error("Clarify conflicting changes first.");
  const total = (a: Proposal) => accepted(a).some(c => c.area === "budget" && c.proposedValue);
  if (total(current) !== total(next)) next.fee = "";
  return { ...p, proposals: [next, ...rest] };
}

export const accepted = (a: Proposal) => a.changes.filter(c => a.decisions[c.id] === "accept" && !blocked(c, a.message));
export function canRequest(a: Proposal) {
  const chosen = accepted(a);
  const targets = chosen.flatMap(c => [c.baselineId, c.reversedExclusion?.id]).filter(Boolean);
  return !a.approval && chosen.length > 0 && new Set(targets).size === targets.length &&
    !a.unchanged.some(c => targets.includes(c.baselineId)) && a.changes.every(c =>
    a.decisions[c.id] === "reject" || (a.decisions[c.id] === "accept" && !blocked(c, a.message))) &&
    unresolvedInstructions(a).length === 0;
}

export function requestText(a: Proposal) {
  if (!canRequest(a)) throw new Error("Resolve every instruction before requesting approval.");
  const changes = accepted(a);
  const total = changes.some(c => c.area === "budget" && c.proposedValue);
  return [
    "Please approve these changes to v" + a.version + ":",
    ...changes.map(c => "- " + (c.area === "budget" ? "Total project budget" : c.area) + ": " +
      (c.previousValue ? c.previousValue + " → " : "") + (c.proposedValue ?? "remove") +
      (c.reversedExclusion ? " (lift exclusion: " + c.reversedExclusion.value + ")" : "")),
    a.fee.trim() && (total ? "Fee included in revised total: " : "Additional fee: ") + a.fee,
    a.timelineImpact.trim() && "Timeline impact: " + a.timelineImpact,
    ...a.unchanged.map(c => "Confirmed unchanged: " + c.area + " · " + c.previousValue),
    ...a.changes.filter(c => a.decisions[c.id] === "reject").map(c =>
      "Rejected (outside this approval): " + c.area + " · " + c.kind + " · " + c.evidence.join(" / ")),
    "Please reply with approval for the accepted changes above only.",
  ].filter(Boolean).join("\n");
}

export async function approve(p: Project, id: string, input: Approval): Promise<Project> {
  const [a, ...rest] = p.proposals;
  if (!a || a.proposalId !== id || a.approval) throw new Error("Proposal closed or unavailable.");
  const approval = approvalSchema.parse(input);
  await validate(p, a.message, a);
  const changes = accepted(a);
  const request = requestText(a);

  const previousGeneratedSummary = buildBriefDraft(p.result.projectType, p.result.items).summary;
  const next = structuredClone(p);
  const { brief } = next.result;
  const work = projectDeliverables(next);
  const owners = [...brief.clientResponsibilities];
  const removedWork = new Set<number>();
  const removedOwners = new Set<number>();
  const workPositions = work.flatMap((row, i) => row.text.trim() ? [i] : []);
  const ownerPositions = owners.flatMap((text, i) => text.trim() ? [i] : []);
  const indices = new Map<string, number>();
  const counts = new Map<string, number>();
  const rows = scopeBaseline(p).requirements;
  for (const row of rows) {
    const position = counts.get(row.area) ?? 0;
    indices.set(row.id, position);
    counts.set(row.area, position + 1);
  }
  const excluded = exclusions(next);
  const targets = new Set<string>();
  function claim(key: string) {
    if (targets.has(key)) throw new Error("Conflicting accepted changes.");
    targets.add(key);
  }
  function lift(key: string) {
    claim(key);
    const index = indices.get(key)!;
    const value = excluded[index];
    excluded[index] = "";
    next.result.items = next.result.items.filter(i => !(isExplicitExclusion(i) && same(i.quote!, value)));
  }

  for (const change of changes) {
    // A component removal is displayed as such, then applied as a parent edit.
    let c = change;
    if (change.baselineId?.startsWith("page:")) {
      const parentId = change.baselineId.split(":")[1];
      const parent = rows.find(r => r.id === parentId);
      if (!parent) throw new Error("Missing website.");
      const names = rows.filter(r => r.id.startsWith("page:" + parent.id + ":") && r.id !== change.baselineId)
        .map(r => r.value.slice(0, -5));
      if (!names.length) throw new Error("Clarify the website scope.");
      c = { ...change, area: "deliverable", kind: "modified", baselineId: parent.id,
        previousValue: parent.value, proposedValue: names.length + "-page website (" + names.join(", ") + ")" };
    }
    const target = c.baselineId;
    const value = c.proposedValue ?? "";
    if (c.reversedExclusion) lift(c.reversedExclusion.id);
    if (c.area === "exclusion") {
      if (target) lift(target);
      if (value) excluded.push(value);
      continue;
    }
    if (target) claim(target);
    if (c.area === "deliverable") {
      if (target) {
        const position = workPositions[indices.get(target)!];
        if (value) work[position].text = value;
        else removedWork.add(position);
      }
      else work.push({ text: value, completed: false });
    } else if (c.area === "responsibility") {
      if (target) {
        const position = ownerPositions[indices.get(target)!];
        if (value) owners[position] = value;
        else removedOwners.add(position);
      }
      else owners.push(value);
    } else if (c.area === "budget") brief.budget = value || "To be confirmed";
    else if (c.area === "deadline") brief.timeline = value || "To be confirmed";
    else if (target?.startsWith("decision-")) {
      next.decisions = next.decisions.flatMap(d => "decision-" + d.questionId !== target ? [d] :
        value ? [{ ...d, answer: value, date: approval.date, replyQuote: approval.evidence }] : []);
      continue;
    }

    const matching = (i: AuditItem) => {
      if (target === "item-" + i.id) return true;
      if (!confirmed(i) || isExplicitExclusion(i) || !c.previousValue) return false;
      if (c.area === "budget") return evidenceField(i) === "budget" || (i.category === "constraint" && same(i.quote ?? "", c.previousValue));
      if (c.area === "deadline") return evidenceField(i) === "timeline" || (i.category === "date" && same(i.quote ?? "", c.previousValue));
      if (c.area === "deliverable" ? !["feature", "deliverable"].includes(i.category) :
        c.area !== "responsibility" || i.category !== "responsibility") return false;
      return [i.label, i.label + ": " + i.answer, i.answer, i.quote].some(v => v && same(v, c.previousValue!));
    };
    const old = next.result.items.find(matching);
    if (old) {
      next.result.items = next.result.items.filter(i => i !== old);
      if (!value) next.result.questions = next.result.questions.filter(q => q.linkedItemId !== old.id);
    }
    if (value) {
      const category = { deliverable: "deliverable", responsibility: "responsibility",
        deadline: "date", budget: "constraint", revisions: "constraint", requirement: "other" } as const;
      const label = c.area === "budget" ? "Project budget" : c.area === "deadline" ? "Project deadline" :
        c.area === "revisions" ? "Revision limit" : value;
      next.result.items.push({
        id: old?.id ?? "scope-" + c.id, category: category[c.area],
        status: "Confirmed", label, quote: null, answer: value, start: null, end: null,
        replyQuote: approval.evidence, date: approval.date, note: approval.source,
        confidence: "high", why: "Recorded client approval for " + a.proposalId,
      });
    }
  }
  const remaining = work.filter((_, i) => !removedWork.has(i));
  next.deliverableCompletion = remaining.map(row => row.completed);
  brief.confirmedDeliverables = remaining.map(row => row.text);
  brief.clientResponsibilities = owners.filter((_, i) => !removedOwners.has(i));
  const pageRemoval = changes.find(change => change.baselineId?.startsWith("page:") && change.kind === "removed");
  if (pageRemoval) {
    const website = brief.confirmedDeliverables.find(value => /\bwebsite\b/i.test(value));
    const nextNames = website ? websitePages(website, []) : [];
    if (nextNames.length) reconcileApprovedPageList(next, pageRemoval, rows, nextNames, approval);
  }
  if (brief.summary === previousGeneratedSummary) {
    brief.summary = buildBriefSummary(next.result.projectType, next.result.items,
      brief.confirmedDeliverables, brief.openQuestions);
  }
  if (changes.some(c => c.reversedExclusion || c.area === "exclusion")) next.exclusions = excluded.filter(Boolean).join("\n");
  next.scopeVersions = createNextSnapshot(p.scopeVersions, snapshot(next, "Client-approved changes"));
  next.proposals = [{ ...a, approval: { ...approval, request, version: versionOf(next) } }, ...rest];
  return next;
}
