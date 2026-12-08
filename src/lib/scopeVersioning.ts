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
  | "Audit Requirement";

export interface ScopeChangeEntry {
  id: string;
  kind: ScopeChangeKind;
  area: ScopeChangeArea;
  summary: string;
  previousValue?: string;
  currentValue?: string;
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

function normalizeToken(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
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

  // 2. Similar items treated as MODIFIED
  nextList.forEach((nextVal, nIdx) => {
    if (usedNext.has(nIdx) || !nextVal.trim()) return;

    let bestIdx = -1;
    let bestScore = 0;

    prevList.forEach((prevVal, pIdx) => {
      if (usedPrev.has(pIdx) || !prevVal.trim()) return;
      const score = tokenSimilarity(prevVal, nextVal);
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
        isPotentialScopeCreep: creepingWhenAdded,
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

export function compareBriefSnapshots(
  previous: BriefSnapshot,
  current: BriefSnapshot
): ScopeDiffReport {
  const changes: ScopeChangeEntry[] = [];

  // Timeline comparison
  const prevTimeline = (previous.brief.timeline || "").trim();
  const nextTimeline = (current.brief.timeline || "").trim();
  if (normalizeToken(prevTimeline) !== normalizeToken(nextTimeline)) {
    if (!prevTimeline && nextTimeline) {
      changes.push({
        id: "timeline-added",
        kind: "added",
        area: "Timeline",
        summary: "Delivery timeline specified",
        currentValue: nextTimeline,
        isPotentialScopeCreep: false,
      });
    } else if (prevTimeline && !nextTimeline) {
      changes.push({
        id: "timeline-removed",
        kind: "removed",
        area: "Timeline",
        summary: "Delivery timeline cleared",
        previousValue: prevTimeline,
        isPotentialScopeCreep: false,
      });
    } else {
      changes.push({
        id: "timeline-modified",
        kind: "modified",
        area: "Timeline",
        summary: "Delivery timeline changed",
        previousValue: prevTimeline,
        currentValue: nextTimeline,
        isPotentialScopeCreep: true,
      });
    }
  }

  // Budget comparison
  const prevBudget = (previous.brief.budget || "").trim();
  const nextBudget = (current.brief.budget || "").trim();
  if (normalizeToken(prevBudget) !== normalizeToken(nextBudget)) {
    if (!prevBudget && nextBudget) {
      changes.push({
        id: "budget-added",
        kind: "added",
        area: "Budget",
        summary: "Budget specified",
        currentValue: nextBudget,
        isPotentialScopeCreep: false,
      });
    } else if (prevBudget && !nextBudget) {
      changes.push({
        id: "budget-removed",
        kind: "removed",
        area: "Budget",
        summary: "Budget removed",
        previousValue: prevBudget,
        isPotentialScopeCreep: false,
      });
    } else {
      changes.push({
        id: "budget-modified",
        kind: "modified",
        area: "Budget",
        summary: "Budget changed",
        previousValue: prevBudget,
        currentValue: nextBudget,
        isPotentialScopeCreep: false,
      });
    }
  }

  // Deliverables comparison
  changes.push(
    ...matchListChanges(
      previous.deliverables.map((d) => d.text),
      current.deliverables.map((d) => d.text),
      "Deliverable",
      true
    )
  );

  // Responsibilities comparison
  changes.push(
    ...matchListChanges(
      previous.brief.clientResponsibilities ?? [],
      current.brief.clientResponsibilities ?? [],
      "Responsibility",
      false
    )
  );

  // Confirmed/Unclear audit requirements comparison
  const prevReqLabels = previous.items
    .filter((i) => i.status === "Confirmed" || i.status === "Unclear")
    .map((i) => `${i.label} (${i.status})`);
  const nextReqLabels = current.items
    .filter((i) => i.status === "Confirmed" || i.status === "Unclear")
    .map((i) => `${i.label} (${i.status})`);

  changes.push(
    ...matchListChanges(
      prevReqLabels,
      nextReqLabels,
      "Audit Requirement",
      true
    )
  );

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

export function createNextSnapshot(
  existingVersions: BriefSnapshot[],
  input: Omit<BriefSnapshot, "version" | "createdAt">
): BriefSnapshot[] {
  const nextVersionNumber =
    existingVersions.length === 0
      ? 1
      : Math.max(...existingVersions.map((v) => v.version)) + 1;

  const snapshot: BriefSnapshot = {
    ...input,
    version: nextVersionNumber,
    createdAt: new Date().toISOString(),
  };

  return [...existingVersions, snapshot];
}