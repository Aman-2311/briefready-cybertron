import { approvalSchema, baselineSchema, digest, fingerprint, responseSchema,
  type Approval, type Proposal, type Row } from "./scopeContract";
import { createNextSnapshot, normalizeToken, resolved, reverses } from "./scopeVersioning";
import { isExplicitExclusion } from "./exclusions";
import { projectDeliverables, type SavedBriefEntry as Project } from "./workspaceStore";
import type { AuditItem } from "./schema";

export const versionOf = (p: Project) => Math.max(0, ...p.scopeVersions.map(v => v.version));
const exclusions = (p: Project) => p.exclusions.split(/[\n;]/).map(s => s.trim()).filter(Boolean);
const revision = /\b(revisions?|rounds? of edits|edit limit)\b|रिवीजन|दुरुस्ती/i;
const budget = /\b(budget|price|cost|inr|rs|lakh)\b|[₹$]|बजेट|बजट/i;
const confirmed = (i: AuditItem) => i.status === "Confirmed" || i.status === "Confirmed by client reply";
const same = (a: string, b: string) => normalizeToken(a) === normalizeToken(b);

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
    if (revision.test(description) && !requirements.some(r => r.area === "revisions")) {
      push("revisions", "item-" + i.id, value);
    } else if (i.category === "date" || (i.category === "constraint" && budget.test(description))) {
      const area = i.category === "date" ? "deadline" : "budget";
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

export function versionLabel(p: Project, unsaved = false) {
  const latest = history(p).at(-1);
  const prefix = latest ? "v" + latest.version : "Unversioned";
  if (unsaved) return prefix + " · Unsaved draft";
  if (!latest || !p.confirmedBaseline) return prefix + " · Audit draft";
  const { version, brief, items, sourceText, deliverables, notes, exclusions } = latest;
  if (JSON.stringify({ brief, items, sourceText, deliverables, notes, exclusions }) !== JSON.stringify(snapshotFields(p)))
    return prefix + " · Working edits";
  return prefix + " · " + (p.proposals.some(a => a.approval?.version === version)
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

export async function receiveProposal(p: Project, message: string, raw: unknown): Promise<Project> {
  const r = await validate(p, message, raw);
  if (!r.changes.length) throw new Error(r.reviewRequired ? "Review required. No verified changes available." : "No changes detected.");
  const existing = p.proposals.find(a => a.proposalId === r.proposalId);
  const next = existing ?? { ...r, message, decisions: {}, fee: "", timelineImpact: "" };
  return { ...p, proposals: [next, ...p.proposals.filter(a => a !== existing)] };
}

export function review(p: Project, edits: Partial<Pick<Proposal, "decisions" | "fee" | "timelineImpact">>) {
  const [current, ...rest] = p.proposals;
  if (!current || current.approval) throw new Error("Proposal is closed.");
  const next = { ...current, ...edits };
  const total = (a: Proposal) => accepted(a).some(c => c.area === "budget" && c.proposedValue);
  if (total(current) !== total(next)) next.fee = "";
  return { ...p, proposals: [next, ...rest] };
}

export const accepted = (a: Proposal) => a.changes.filter(c => a.decisions[c.id] === "accept");
export function requestText(a: Proposal) {
  const changes = accepted(a);
  const total = changes.some(c => c.area === "budget" && c.proposedValue);
  return [
    "Please approve these changes to v" + a.version + ":",
    ...changes.map(c => "- " + (c.area === "budget" ? "Total project budget" : c.area) + ": " +
      (c.previousValue ? c.previousValue + " → " : "") + (c.proposedValue ?? "remove") +
      (c.reversedExclusion ? " (lift exclusion: " + c.reversedExclusion.value + ")" : "")),
    a.fee.trim() && (total ? "Fee included in revised total: " : "Additional fee: ") + a.fee,
    a.timelineImpact.trim() && "Timeline impact: " + a.timelineImpact,
    "All other scope stays unchanged. Please reply with your approval.",
  ].filter(Boolean).join("\n");
}

export async function approve(p: Project, id: string, input: Approval): Promise<Project> {
  const [a, ...rest] = p.proposals;
  if (!a || a.proposalId !== id || a.approval) throw new Error("Proposal closed or unavailable.");
  const approval = approvalSchema.parse(input);
  await validate(p, a.message, a);
  const changes = accepted(a);
  if (!changes.length || a.changes.some(c => !a.decisions[c.id]) ||
      changes.some(c => c.kind === "unclear" || c.kind === "unchanged"))
    throw new Error("Review every change and accept only clear requests.");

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
  for (const row of scopeBaseline(p).requirements) {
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

  for (const c of changes) {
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
      if (c.area === "budget") return i.category === "constraint" && budget.test(i.label + " " + (i.quote ?? ""));
      if (c.area === "deadline") return i.category === "date";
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
      const label = ["deliverable", "responsibility"].includes(c.area) ? value :
        old?.label ?? c.area;
      next.result.items.push({
        id: old?.id ?? "scope-" + c.id, category: old?.category ?? category[c.area],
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
  if (changes.some(c => c.reversedExclusion || c.area === "exclusion")) next.exclusions = excluded.filter(Boolean).join("\n");
  next.scopeVersions = createNextSnapshot(p.scopeVersions, snapshot(next, "Client-approved changes"));
  next.proposals = [{ ...a, approval: { ...approval, request: requestText(a), version: versionOf(next) } }, ...rest];
  return next;
}
