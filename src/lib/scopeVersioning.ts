import { englishPaymentExclusion, deriveExclusions, isExplicitExclusion } from "./exclusions";
import type { AuditItem, BriefDraft } from "./schema";

export interface DeliverableSnapshotItem {
  text: string;
  completed: boolean;
}

export interface BriefSnapshot {
  version: number;
  createdAt: string;
  label: string;
  sourceText: string;
  brief: BriefDraft;
  deliverables: DeliverableSnapshotItem[];
  items: AuditItem[];
  exclusions?: string;
  notes?: string;
}

export type ScopeChangeKind = "added" | "removed" | "modified";

export type ScopeChangeArea =
  | "Deliverable"
  | "Timeline"
  | "Budget"
  | "Responsibility"
  | "Exclusion"
  | "Audit Requirement";

export interface ScopeChangeEntry {
  id: string;
  kind: ScopeChangeKind;
  area: ScopeChangeArea;
  summary: string;
  previousValue?: string;
  currentValue?: string;
  previousEvidence?: AuditItem;
  currentEvidence?: AuditItem;
  reversedExclusion?: string;
  isPotentialScopeCreep: boolean;
}

export interface ScopeDiffReport {
  fromVersion: number;
  toVersion: number;
  addedCount: number;
  removedCount: number;
  modifiedCount: number;
  scopeCreepWarning: boolean;
  changes: ScopeChangeEntry[];
}

export function normalizeToken(value: string): string {
  return value.normalize("NFKC").toLowerCase()
    .replace(/[\u200c\u200d]/g, "")
    .replace(/[०-९]/g, digit => String(digit.charCodeAt(0) - 0x966))
    .replace(/(\d),(?=\d{3}\b|\d{2},)/g, "$1")
    .replace(/₹|\b(?:inr|rs)\.?(?=\s|\d|$)/g, " inr ")
    .replace(/(\p{Sc})/gu, " $1 ")
    .replace(/(?<!\d)[./-]|[./-](?!\d)|[^\p{L}\p{M}\p{N}\p{Sc}%+./-]/gu, " ")
    .replace(/\s+/g, " ").trim();
}

export function resolved(value = "") {
  const key = normalizeToken(value);
  return /^(?:to be confirmed|to be decided|tbc|tbd|not sure|unknown|pending confirmation)$/.test(key)
    ? "" : key;
}

function unique(values: string[]) {
  return [...new Map(values.filter(v => resolved(v)).map(v => [resolved(v), v])).values()];
}

function tokenSimilarity(a: string, b: string): number {
  const wordsA = new Set(normalizeToken(a).split(" ").filter(Boolean));
  const wordsB = new Set(normalizeToken(b).split(" ").filter(Boolean));
  if (wordsA.size === 0 || wordsB.size === 0) return 0;

  let overlap = 0;
  for (const w of wordsA) {
    if (wordsB.has(w)) overlap += 1;
  }
  const union = new Set([...wordsA, ...wordsB]).size;
  return union === 0 ? 0 : overlap / union;
}

const pageCountWords: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
};

function websitePageDescriptor(value: string) {
  const match = value.match(/\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)[ -]+pages?\s+(website|site)\b/i);
  if (!match) return undefined;
  const count = Number(match[1]) || pageCountWords[match[1].toLowerCase()];
  if (!count || count < 2 || count > 10) return undefined;
  const identity = normalizeToken(value.replace(/\([^)]*\)/g, " ")
    .replace(new RegExp(`\\b(?:${match[1]})(?:[- ]+)pages?\\s+(?:website|site)\\b`, "i"), match[2].toLowerCase()));
  return { count, identity };
}

function pageListFromEvidence(value: string, expectedCount: number) {
  const lists = new Map<string, string[]>();
  for (const line of value.split(/[.!?;\n]/)) {
    const list = line.split(/(?:\bpages?\b|\bwebsite\b|\bincluding\b|\binclude\b|\bwith\b)\s*(?:are|with|include)?\s*[:–—-]?\s*|:/i).pop()!
      .replace(/^\s*\(|\)\s*$/g, "");
    const names = list.trim().split(/\s*,\s*(?:and\s+)?|\s+and\s+/i).map(name => name.trim());
    if (names.length !== expectedCount || new Set(names.map(normalizeToken)).size !== expectedCount ||
        names.some(name => !/^[\p{L}\p{M}][\p{L}\p{M} &-]{0,38}$/u.test(name))) continue;
    lists.set(names.map(normalizeToken).join("|"), names);
  }
  return lists.size === 1 ? [...lists.values()][0] : [];
}

function matchListChanges(
  prevList: string[],
  nextList: string[],
  area: ScopeChangeArea,
  creepingWhenAdded: boolean
): ScopeChangeEntry[] {
  const entries: ScopeChangeEntry[] = [];
  const usedPrev = new Set<number>();
  const usedNext = new Set<number>();

  // 1. Exact normalized matches
  nextList.forEach((nextVal, nIdx) => {
    const normNext = normalizeToken(nextVal);
    if (!normNext) return;
    const exactPrevIdx = prevList.findIndex(
      (prevVal, pIdx) => !usedPrev.has(pIdx) && normalizeToken(prevVal) === normNext
    );
    if (exactPrevIdx !== -1) {
      usedPrev.add(exactPrevIdx);
      usedNext.add(nIdx);
    }
  });

  // A page-count edit is a scoped website modification only when both full
  // snapshots contain exactly one count-qualified website deliverable and
  // the descriptive site identity stays the same. This avoids pairing
  // unrelated additions through a lower general similarity threshold.
  if (area === "Deliverable") {
    const previousSites = prevList.flatMap((value, index) => {
      const descriptor = websitePageDescriptor(value);
      return descriptor ? [{ index, value, ...descriptor }] : [];
    });
    const nextSites = nextList.flatMap((value, index) => {
      const descriptor = websitePageDescriptor(value);
      return descriptor ? [{ index, value, ...descriptor }] : [];
    });
    if (previousSites.length === 1 && nextSites.length === 1) {
      const previous = previousSites[0];
      const next = nextSites[0];
      if (!usedPrev.has(previous.index) && !usedNext.has(next.index) &&
          previous.count !== next.count && previous.identity === next.identity) {
        usedPrev.add(previous.index);
        usedNext.add(next.index);
        entries.push({
          id: `${area}-mod-${previous.index}-${next.index}-${next.value.slice(0, 12)}`,
          kind: "modified",
          area,
          summary: `${area} updated`,
          previousValue: previous.value,
          currentValue: next.value,
          isPotentialScopeCreep: creepingWhenAdded && next.count > previous.count,
        });
      }
    }
  }

  // 2. Similar items treated as MODIFIED
  nextList.forEach((nextVal, nIdx) => {
    if (usedNext.has(nIdx) || !nextVal.trim()) return;

    let bestIdx = -1;
    let bestScore = 0;

    prevList.forEach((prevVal, pIdx) => {
      if (usedPrev.has(pIdx) || !prevVal.trim()) return;
      const sharedLabel = prevVal.includes(":") && nextVal.includes(":") &&
        normalizeToken(prevVal.split(":")[0]) === normalizeToken(nextVal.split(":")[0]);
      const sameQuantityField = /\d/.test(normalizeToken(prevVal)) &&
        normalizeToken(prevVal).replace(/\d+/g, "#") === normalizeToken(nextVal).replace(/\d+/g, "#");
      const score = sharedLabel || sameQuantityField ? 1 : tokenSimilarity(prevVal, nextVal);
      if (score >= 0.45 && score > bestScore) {
        bestScore = score;
        bestIdx = pIdx;
      }
    });

    if (bestIdx !== -1) {
      usedPrev.add(bestIdx);
      usedNext.add(nIdx);
      const prevVal = prevList[bestIdx];
      entries.push({
        id: `${area}-mod-${bestIdx}-${nIdx}-${nextVal.slice(0, 12)}`,
        kind: "modified",
        area,
        summary: `${area} updated`,
        previousValue: prevVal,
        currentValue: nextVal,
        isPotentialScopeCreep: creepingWhenAdded && Number(normalizeToken(nextVal).match(/\d+/)?.[0]) >
          Number(normalizeToken(prevVal).match(/\d+/)?.[0]),
      });
    }
  });

  // 3. Remaining new items treated as ADDED
  nextList.forEach((nextVal, nIdx) => {
    if (usedNext.has(nIdx) || !nextVal.trim()) return;
    entries.push({
      id: `${area}-add-${nIdx}-${nextVal.slice(0, 12)}`,
      kind: "added",
      area,
      summary: `New ${area.toLowerCase()} introduced`,
      currentValue: nextVal,
      isPotentialScopeCreep: creepingWhenAdded,
    });
  });

  // 4. Remaining previous items treated as REMOVED
  prevList.forEach((prevVal, pIdx) => {
    if (usedPrev.has(pIdx) || !prevVal.trim()) return;
    entries.push({
      id: `${area}-rem-${pIdx}-${prevVal.slice(0, 12)}`,
      kind: "removed",
      area,
      summary: `${area} removed from scope`,
      previousValue: prevVal,
      isPotentialScopeCreep: false,
    });
  });

  return entries;
}

function confirmedValue(item?: AuditItem) {
  if (!item || item.status === "Missing" || item.status === "Unclear") return "";
  if (item.status === "Confirmed by client reply" && !item.answer?.trim()) return "";
  const value = item.answer?.trim() || item.quote?.trim() || item.label;
  return resolved(value) ? value : "";
}

function matchesField(item: AuditItem | undefined, value?: string) {
  if (!item || !value) return false;
  const answer = confirmedValue(item);
  return [item.label, answer, `${item.label}: ${answer}`]
    .some(candidate => resolved(candidate) === resolved(value));
}

function websitePageEvidenceChange(old: AuditItem | undefined, item: AuditItem | undefined,
  changes: ScopeChangeEntry[]) {
  if (!old || !item || normalizeToken(old.label) !== "specific pages" ||
      normalizeToken(item.label) !== "specific pages") return false;
  const deliverable = changes.find(change => change.area === "Deliverable" && change.kind === "modified" &&
    change.previousValue && change.currentValue);
  if (!deliverable) return false;
  const previousSite = websitePageDescriptor(deliverable.previousValue!);
  const currentSite = websitePageDescriptor(deliverable.currentValue!);
  if (!previousSite || !currentSite || previousSite.identity !== currentSite.identity) return false;
  const before = pageListFromEvidence(confirmedValue(old), previousSite.count);
  const after = pageListFromEvidence(confirmedValue(item), currentSite.count);
  return before.length === previousSite.count && after.length === currentSite.count;
}

function compareRequirements(previous: BriefSnapshot, current: BriefSnapshot, changes: ScopeChangeEntry[]) {
  const remaining = previous.items.filter(item => !isExplicitExclusion(item));
  const next = current.items.filter(item => !isExplicitExclusion(item));
  const pairs: [AuditItem | undefined, AuditItem | undefined][] = [];
  // Match repeated labels by value before pairing edited values. Analysis IDs
  // may be regenerated, so never match unrelated labels by position.
  for (const exact of [true, false]) {
    for (const item of [...next]) {
      const candidates = remaining.filter(old =>
        old.category === item.category && normalizeToken(old.label) === normalizeToken(item.label) &&
        (!exact || resolved(confirmedValue(old)) === resolved(confirmedValue(item))));
      const old = candidates.find(candidate => candidate.id === item.id) ?? candidates[0];
      if (!old) continue;
      if (websitePageEvidenceChange(old, item, changes)) {
        remaining.splice(remaining.indexOf(old), 1);
        next.splice(next.indexOf(item), 1);
        continue;
      }
      pairs.push([old, item]);
      remaining.splice(remaining.indexOf(old), 1);
      next.splice(next.indexOf(item), 1);
    }
  }
  for (const item of next) pairs.push([undefined, item]);
  for (const old of remaining) pairs.push([old, undefined]);

  for (const [old, item] of pairs) {
    const before = confirmedValue(old);
    const after = confirmedValue(item);
    const requirement = item ?? old!;
    const feature = ["feature", "deliverable"].includes(requirement.category);
    const clarification = Boolean(old && !before && after);
    const related = changes.find(change => {
      if (change.area === "Exclusion" || change.area === "Audit Requirement") return false;
      if (change.area === "Deliverable" && !feature) return false;
      if (change.area === "Responsibility" && requirement.category !== "responsibility") return false;
      if (change.area === "Budget" && requirement.category !== "constraint") return false;
      if (change.area === "Timeline" && requirement.category !== "date") return false;
      // A list edit may span two differently labelled audit rows.
      if (!old) return matchesField(item, change.currentValue);
      if (!item) return matchesField(old, change.previousValue);
      return (after ? matchesField(item, change.currentValue) : !resolved(change.currentValue)) &&
        (before ? matchesField(old, change.previousValue) : !resolved(change.previousValue));
    });
    if (related) {
      if (old && item && ((!after && before) ||
          (before && resolved(before) === resolved(after) && old.status !== item.status))) {
        changes.splice(changes.indexOf(related), 1);
        continue;
      }
      if (old) related.previousEvidence = { ...old };
      if (item) related.currentEvidence = { ...item };
      if (clarification || (old && item && resolved(before) === resolved(after))) {
        related.isPotentialScopeCreep = false;
      }
      continue;
    }
    if (resolved(before) === resolved(after) || (item && !after)) continue;
    const kind = !before ? "added" : !after ? "removed" : "modified";
    changes.push({
      id: `requirement-${changes.length}`, area: "Audit Requirement", kind,
      summary: `${requirement.label} ${clarification ? "clarified" : kind}`,
      previousValue: before || undefined, currentValue: after || undefined,
      previousEvidence: old && { ...old }, currentEvidence: item && { ...item },
      isPotentialScopeCreep: feature && !old && Boolean(after),
    });
  }
}

function exclusionSubject(text: string) {
  return normalizeToken(englishPaymentExclusion(text) ?? text)
    .replace(/ (?:nahi+n? chahiye|नहीं चाहिए|नको|नकोय|नाही हवे)$/, "")
    .replace(/^(?:ऑनलाइन )?(?:भुगतान|पेमेंट)$/, "online payments")
    .replace(/^(?:no|without|excluded|out of scope|do not include) /, "")
    .replace(/ (?:in |for )?v\d+$/, "")
    .replace(/ (?:is |are )?(?:not included|not required|out of scope|excluded)$/, "")
    .trim();
}

export function reverses(exclusion: string, requested: string) {
  const version = (englishPaymentExclusion(exclusion) ?? exclusion).match(/\bv(\d+)\b/i)?.[1];
  const requestedVersion = requested.match(/\bv(\d+)\b/i)?.[1];
  if (version && requestedVersion && version !== requestedVersion) return false;
  const subject = exclusionSubject(exclusion);
  const value = normalizeToken(requested);
  if (!subject || /\b(?:no|without|excluded|not|nahi|nahin)\b|नहीं|नको/.test(value)) return false;
  if (/^(?:online )?payments?(?: gateway| integration)?$/.test(subject) &&
      /\b(?:offline|cash|terms|schedule|policy|preference|fees?|receipt|reminder)\b/.test(value)) return false;
  if (value === subject || (` ${value} `).includes(` ${subject} `)) return true;
  // A named gateway may replace a generic online payment exclusion.
  return /^(?:online )?payments?(?: gateway| integration)?$/.test(subject) &&
    (/\b(?:payments?|razorpay|stripe|paypal)\b/.test(value) || /भुगतान|पेमेंट/.test(value)) &&
    !/\b(?:offline|cash|terms|schedule)\b/.test(value);
}

function compareExclusions(previous: BriefSnapshot, current: BriefSnapshot, changes: ScopeChangeEntry[]) {
  const list = (snapshot: BriefSnapshot) =>
    unique((snapshot.exclusions ?? deriveExclusions(snapshot.items)).split(/[\n;]/));
  const before = list(previous);
  const edits = matchListChanges(before, list(current), "Exclusion", false);
  for (const exclusion of before) {
    const request = changes.find(change =>
      (change.area === "Deliverable" || (change.area === "Audit Requirement" &&
        ["feature", "deliverable", "constraint"].includes(change.currentEvidence?.category ?? ""))) &&
      change.currentValue && reverses(exclusion, change.currentValue) &&
      !(change.previousValue && reverses(exclusion, change.previousValue)));
    if (!request) continue;
    request.reversedExclusion = exclusion;
    const evidence = previous.items.find(item => item.quote?.trim() === exclusion);
    if (evidence && !request.previousEvidence) request.previousEvidence = { ...evidence };
    request.summary += ` — reverses exclusion: ${exclusion}`;
    request.isPotentialScopeCreep = true;
    const index = edits.findIndex(edit => edit.kind === "removed" && edit.previousValue === exclusion);
    if (index >= 0) edits.splice(index, 1);
  }
  changes.push(...edits);
}

// Both inputs must be complete versions. Partial messages need reconciliation
// before they can establish removals and are never parsed from sourceText here.
export function compareBriefSnapshots(
  previous: BriefSnapshot,
  current: BriefSnapshot
): ScopeDiffReport {
  const changes: ScopeChangeEntry[] = [];
  for (const field of ["budget", "timeline"] as const) {
    const before = previous.brief[field]?.trim();
    const after = current.brief[field]?.trim();
    if (resolved(before) === resolved(after)) continue;
    const kind = !resolved(before) ? "added" : !resolved(after) ? "removed" : "modified";
    const area = field === "budget" ? "Budget" : "Timeline";
    changes.push({
      id: `${field}-${kind}`, area, kind, summary: `${area} ${kind}`,
      previousValue: before, currentValue: after, isPotentialScopeCreep: false,
    });
  }

  const deliverables = (version: BriefSnapshot) => unique(version.deliverables.map(row => row.text));
  const additions = matchListChanges(deliverables(previous), deliverables(current), "Deliverable", true);
  const pending = previous.deliverables.some(row => row.text.trim() && !resolved(row.text));
  if (pending && additions.filter(change => change.kind === "added").length === 1) {
    for (const change of additions) {
      if (change.kind === "added") change.isPotentialScopeCreep = false;
    }
  }
  changes.push(...additions);
  changes.push(...matchListChanges(unique(previous.brief.clientResponsibilities),
    unique(current.brief.clientResponsibilities), "Responsibility", false));
  compareRequirements(previous, current, changes);
  compareExclusions(previous, current, changes);

  const addedCount = changes.filter((c) => c.kind === "added").length;
  const removedCount = changes.filter((c) => c.kind === "removed").length;
  const modifiedCount = changes.filter((c) => c.kind === "modified").length;

  const scopeCreepWarning = changes.some(
    (c) => c.isPotentialScopeCreep && (c.kind === "added" || c.kind === "modified")
  );

  return {
    fromVersion: previous.version,
    toVersion: current.version,
    addedCount,
    removedCount,
    modifiedCount,
    scopeCreepWarning,
    changes,
  };
}

export type ExpansionApprovals = ReadonlyMap<number, readonly {
  value: string; previous: string | null; reversal?: string;
}[]>;

export function expansionCovered(report: ScopeDiffReport, versions: BriefSnapshot[], approvals: ExpansionApprovals) {
  if (!report.scopeCreepWarning || report.toVersion <= report.fromVersion) return false;
  const path = versions.filter(v => v.version >= report.fromVersion && v.version <= report.toVersion);
  if (path.length !== report.toVersion - report.fromVersion + 1) return false;
  const verified = new Set<string>();
  for (const [index, snapshot] of path.entries()) {
    if (snapshot.version !== report.fromVersion + index) return false;
    if (!index) continue;
    const approved = approvals.get(snapshot.version);
    if (!approved) return false;
    const step = path.length === 2 ? report : compareBriefSnapshots(path[index - 1], snapshot);
    for (const change of step.changes.filter(c => c.isPotentialScopeCreep)) {
      if (!change.currentValue || !approved.some(c => c.value === change.currentValue &&
          c.previous === (change.previousValue ?? null) && c.reversal === change.reversedExclusion)) return false;
      verified.add(change.currentValue);
    }
  }
  return report.changes.every(c => !c.isPotentialScopeCreep || verified.has(c.currentValue ?? ""));
}

export function createNextSnapshot(
  existingVersions: BriefSnapshot[],
  input: Omit<BriefSnapshot, "version" | "createdAt">
): BriefSnapshot[] {
  const nextVersionNumber =
    existingVersions.length === 0
      ? 1
      : Math.max(...existingVersions.map((v) => v.version)) + 1;

  const snapshot: BriefSnapshot = {
    ...structuredClone(input),
    version: nextVersionNumber,
    createdAt: new Date().toISOString(),
  };

  return [...existingVersions, snapshot];
}
