import { z } from "zod";
import { buildBriefDraft } from "./brief";
import { buildAnswerLinkPayload } from "./answerLink";
import { deriveExclusions } from "./exclusions";
import type { ConfirmedClientReply } from "./replyParser";
import {
  AuditItemSchema,
  BriefDraftSchema,
  AuditResultSchema,
  OutputLanguageSchema,
  replySourceSchema,
  type AuditResult,
  type OutputLanguage,
} from "./schema";
import type { BriefSnapshot } from "./scopeVersioning";
import { proposalSchema } from "./scopeContract";

export type ThemeMode = "editorial" | "minimal" | "dark";

const legacyBriefSchema = z.object({
  id: z.string().min(1),
  savedAt: z.string(),
  title: z.string(),
  clientName: z.unknown().optional(),
  result: AuditResultSchema,
});

const snapshotSchema = z.object({
  version: z.number().int().positive(),
  createdAt: z.string(),
  label: z.string(),
  sourceText: z.string(),
  brief: BriefDraftSchema,
  deliverables: z.array(z.object({ text: z.string(), completed: z.boolean() })),
  items: z.array(AuditItemSchema),
  exclusions: z.string().optional(),
  notes: z.string().optional(),
});

const projectRecordSchema = legacyBriefSchema.extend({
  schemaVersion: z.literal(2),
  clientName: z.string(),
  createdAt: z.string(),
  originalAnalysis: AuditResultSchema,
  // Indexed by result.brief.confirmedDeliverables. Reply evidence and the
  // editable brief and questions already live in the current result.
  deliverableCompletion: z.array(z.boolean()),
  exclusions: z.string(),
  notes: z.string(),
  selectedAnswers: z.record(z.string(), z.string()),
  scopeVersions: z.array(snapshotSchema),
  confirmedBaseline: snapshotSchema.optional(),
  proposals: z.array(proposalSchema).default([]),
  sentQuestions: z.array(z.object({
    ref: z.string(),
    questions: z.array(z.object({
      id: z.string(), n: z.number(), question: z.string(),
      options: z.array(z.string()), linkedItemId: z.string().optional(),
    })),
  })).default([]),
  decisions: z.array(z.object({
    questionId: z.string(), answer: z.string(), source: replySourceSchema,
    date: z.string(), replyQuote: z.string().optional(),
  })).default([]),
}).refine(
  (entry) => entry.deliverableCompletion.length === entry.result.brief.confirmedDeliverables.length,
  { path: ["deliverableCompletion"], message: "Completion must align with deliverables." }
);

type ProjectRecord = z.infer<typeof projectRecordSchema>;
export type SavedBriefEntry = ProjectRecord & {
  projectType: AuditResult["projectType"];
  confirmedCount: number;
  unclearCount: number;
  missingCount: number;
};

type ProjectUpdate = Partial<Omit<
  ProjectRecord, "id" | "schemaVersion" | "createdAt" | "savedAt" | "originalAnalysis"
>>;

export interface ClientContact {
  id: string;
  name: string;
  company: string;
  channel: "WhatsApp" | "Email" | "Call";
  notes: string;
  createdAt: string;
}

export interface WorkspaceSettings {
  displayName: string;
  studioName: string;
  tierLabel: string;
  defaultOutputLanguage: OutputLanguage;
  showSplashOnBoot: boolean;
}

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const HISTORY_KEY = "briefready_saved_briefs_v1";
const ACTIVE_PROJECT_KEY = "briefready_active_project_id_v1";
const CONTACTS_KEY = "briefready_contacts_v1";
const SETTINGS_KEY = "briefready_settings_v1";
const THEME_KEY = "briefready_theme_v1";
const SCOPE_VERSIONS_KEY = "briefready_scope_versions_v1";

function isBriefSnapshot(value: unknown): value is BriefSnapshot {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  if (
    typeof record.version !== "number" ||
    typeof record.createdAt !== "string" ||
    typeof record.label !== "string" ||
    typeof record.sourceText !== "string" ||
    !Array.isArray(record.deliverables) ||
    !Array.isArray(record.items) ||
    !BriefDraftSchema.safeParse(record.brief).success
  ) {
    return false;
  }

  return (
    record.deliverables.every(
      (item) =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as { text?: unknown }).text === "string" &&
        typeof (item as { completed?: unknown }).completed === "boolean"
    ) && record.items.every((item) => AuditItemSchema.safeParse(item).success)
  );
}

export function loadScopeVersions(
  storage: StorageLike | null = getDefaultStorage()
): BriefSnapshot[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(SCOPE_VERSIONS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isBriefSnapshot).sort((a, b) => a.version - b.version);
  } catch {
    return [];
  }
}

export function saveScopeVersions(
  versions: BriefSnapshot[],
  storage: StorageLike | null = getDefaultStorage()
): BriefSnapshot[] {
  const next = versions.slice(-25);
  if (storage) {
    try {
      storage.setItem(SCOPE_VERSIONS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  }
  return next;
}

export function clearScopeVersions(
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (storage) {
    try {
      storage.removeItem(SCOPE_VERSIONS_KEY);
    } catch {
      // Ignore storage errors
    }
  }
}

export const DEFAULT_SETTINGS: WorkspaceSettings = {
  displayName: "Aman Singh",
  studioName: "Team Cybertron",
  tierLabel: "Studio Workspace",
  defaultOutputLanguage: "English",
  showSplashOnBoot: true,
};

function getDefaultStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function buildTitleFromText(text: string): string {
  const singleLine = text.replace(/\s+/g, " ").trim();
  if (singleLine.length <= 56) return singleLine || "Untitled request";
  return `${singleLine.slice(0, 53)}...`;
}

function defaultsForResult(result: AuditResult) {
  return {
    sentQuestions: [],
    decisions: [],
    deliverableCompletion: result.brief.confirmedDeliverables.map(() => false),
    exclusions: deriveExclusions(result.items),
    notes: "",
    selectedAnswers: {},
    scopeVersions: [],
    proposals: [],
  };
}

export function unresolvedQuestions(project: SavedBriefEntry) {
  return project.result.questions.filter((q) => {
    const decision = project.decisions.find((d) => d.questionId === q.id);
    const item = q.linkedItemId ? project.result.items.find((i) => i.id === q.linkedItemId) : undefined;
    const answer = decision?.answer ??
      (item?.status === "Confirmed by client reply" ? item.answer : undefined);
    return !answer?.trim() || answer.trim().toLowerCase() === "not sure";
  });
}

export function questionSnapshot(questions: AuditResult["questions"]) {
  const eligible = questions.filter((q) => q.question.trim()).slice(0, 8);
  const payload = buildAnswerLinkPayload({ questions: eligible });
  return {
    ref: payload.ref,
    questions: payload.questions.map((q, index) => ({
      id: eligible[index].id, n: q.n, question: q.q, options: q.options,
      linkedItemId: eligible[index].linkedItemId,
    })),
  };
}

export function recordQuestionDecisions(project: SavedBriefEntry, replies: ConfirmedClientReply[]) {
  const decisions = [...project.decisions];
  let items = project.result.items;
  let recorded = 0;
  let conflicts = 0;
  for (const reply of replies) {
    const question = project.result.questions.find((q) => q.id === reply.questionId);
    if (!question || !reply.answer.trim() || reply.answer.trim().toLowerCase() === "not sure") continue;
    if (reply.linkedItemId !== question.linkedItemId) { conflicts++; continue; }
    const item = question.linkedItemId ? items.find((i) => i.id === question.linkedItemId) : undefined;
    const prior = decisions.find((d) => d.questionId === question.id)?.answer ??
      (item?.status === "Confirmed by client reply" ? item.answer : undefined);
    if (prior && prior.trim().toLowerCase() !== "not sure") {
      if (prior.trim() !== reply.answer.trim()) conflicts++;
      continue;
    }
    decisions.push({ questionId: question.id, answer: reply.answer, source: reply.source,
      date: reply.date, replyQuote: reply.replyQuote });
    if (item) items = items.map((i) => i.id === item.id ? {
      ...i, status: "Confirmed by client reply", answer: reply.answer,
      source: reply.source, date: reply.date, replyQuote: reply.replyQuote,
    } : i);
    recorded++;
  }
  if (recorded === 0) return { project, recorded, conflicts };
  return { project: { ...withAuditItems(project, items), decisions }, recorded, conflicts };
}

export function appendDistinctReplyNotes(existing: string, notes: string[]): string {
  const result = existing.trimEnd();
  const lines = result.split(/\r?\n/);
  const additions: string[] = [];
  for (const raw of notes) {
    const note = raw.trim();
    if (!note) continue;
    const candidateLines = note.split(/\r?\n/);
    const alreadyPresent = Array.from({ length: Math.max(0, lines.length - candidateLines.length + 1) }, (_, index) =>
      lines.slice(index, index + candidateLines.length).join("\n")
    ).includes(candidateLines.join("\n")) || additions.some((added) => added === note);
    if (!alreadyPresent) additions.push(note);
  }
  return [...(result ? [result] : []), ...additions].join("\n");
}

function parseProject(value: unknown): ProjectRecord | null {
  if (typeof value === "object" && value !== null && "schemaVersion" in value) {
    const parsed = projectRecordSchema.safeParse(value);
    return parsed.success ? parsed.data : null;
  }
  const legacy = legacyBriefSchema.safeParse(value);
  if (!legacy.success) return null;
  const { clientName, ...entry } = legacy.data;
  return {
    ...entry,
    schemaVersion: 2,
    clientName: typeof clientName === "string" && clientName.trim()
      ? clientName : "Walk-in Client",
    createdAt: entry.savedAt,
    originalAnalysis: entry.result,
    ...defaultsForResult(entry.result),
  };
}

function readProjectEntries(storage: StorageLike): unknown[] {
  const raw = storage.getItem(HISTORY_KEY);
  return raw === null ? [] : z.array(z.unknown()).parse(JSON.parse(raw));
}

function visibleProjects(entries: unknown[]): SavedBriefEntry[] {
  return entries.flatMap((value) => {
    const record = parseProject(value);
    if (!record) return [];
    const { items, projectType } = record.result;
    return [{
      ...record,
      projectType,
      confirmedCount: items.filter(
        (item) => (item.status === "Confirmed" || item.status === "Confirmed by client reply") &&
          item.category !== "context"
      ).length,
      unclearCount: items.filter((item) => item.status === "Unclear").length,
      missingCount: items.filter((item) => item.status === "Missing").length,
    }];
  });
}

export function loadSavedBriefs(
  storage: StorageLike | null = getDefaultStorage()
): SavedBriefEntry[] {
  try {
    return storage ? visibleProjects(readProjectEntries(storage)) : [];
  } catch {
    return [];
  }
}

export function loadSavedBrief(
  id: string,
  storage: StorageLike | null = getDefaultStorage()
): SavedBriefEntry | undefined {
  return loadSavedBriefs(storage).find((entry) => entry.id === id);
}

export function loadActiveProjectId(
  storage: StorageLike | null = getDefaultStorage()
): string | null {
  if (!storage) return null;
  let id: string | null;
  try {
    id = storage.getItem(ACTIVE_PROJECT_KEY);
  } catch {
    return null;
  }
  if (id === null) return null;
  if (!id.trim() || id !== id.trim() || id.length > 200) {
    clearActiveProjectId(storage);
    return null;
  }
  return id;
}

export function setActiveProjectId(
  id: string,
  storage: StorageLike | null = getDefaultStorage()
): boolean {
  if (!storage || !id.trim() || id !== id.trim() || id.length > 200) return false;
  try {
    storage.setItem(ACTIVE_PROJECT_KEY, id);
    return true;
  } catch {
    return false;
  }
}

export function clearActiveProjectId(
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.removeItem(ACTIVE_PROJECT_KEY);
  } catch {
    // Browser storage may be unavailable or read-only.
  }
}

export function resolveActiveSavedProject(
  projects: SavedBriefEntry[],
  storage: StorageLike | null = getDefaultStorage()
): SavedBriefEntry | null {
  const id = loadActiveProjectId(storage);
  if (!id) return null;
  const project = projects.find((entry) => entry.id === id) ?? null;
  if (!project) clearActiveProjectId(storage);
  return project;
}

export function saveProjectAndActivate(
  id: string,
  save: () => SavedBriefEntry[],
  storage: StorageLike | null = getDefaultStorage()
): SavedBriefEntry[] {
  const entries = save();
  if (entries.some((entry) => entry.id === id)) setActiveProjectId(id, storage);
  return entries;
}

// Mutations propagate validation and storage errors. Read the raw collection
// so an unreadable collection cannot be overwritten and unrecognized rows survive.
export function newProjectRecord(
  result: AuditResult,
  clientName = "Walk-in Client",
  scopeVersions: BriefSnapshot[] = []
): SavedBriefEntry {
  const timestamp = new Date().toISOString();
  const entry = projectRecordSchema.parse({
    ...defaultsForResult(result),
    schemaVersion: 2,
    id: globalThis.crypto.randomUUID(),
    createdAt: timestamp,
    savedAt: timestamp,
    title: buildTitleFromText(result.originalText),
    clientName: clientName.trim() || "Walk-in Client",
    originalAnalysis: result,
    result,
    scopeVersions,
  });
  return visibleProjects([entry])[0];
}

export function insertProjectRecord(project: SavedBriefEntry, storage = getDefaultStorage()) {
  if (!storage) throw new Error("Project storage is unavailable.");
  const entries = readProjectEntries(storage);
  if (entries.some((row) => parseProject(row)?.id === project.id)) {
    throw new Error("Project ID already exists.");
  }
  const next = [projectRecordSchema.parse(project), ...entries];
  storage.setItem(HISTORY_KEY, JSON.stringify(next));
  return visibleProjects(next);
}

export function createSavedBrief(
  result: AuditResult,
  clientName = "Walk-in Client",
  storage: StorageLike | null = getDefaultStorage(),
  scopeVersions: BriefSnapshot[] = []
) {
  return insertProjectRecord(newProjectRecord(result, clientName, scopeVersions), storage);
}

export function projectDeliverables(project: SavedBriefEntry) {
  return project.result.brief.confirmedDeliverables.map((text, index) => ({
    text, completed: project.deliverableCompletion[index],
  }));
}

export function replaceDeliverables(project: SavedBriefEntry, rows: BriefSnapshot["deliverables"]) {
  return {
    ...project,
    result: { ...project.result, brief: {
      ...project.result.brief, confirmedDeliverables: rows.map((row) => row.text),
    } },
    deliverableCompletion: rows.map((row) => row.completed),
  };
}

export function withAuditItems(project: SavedBriefEntry, items: AuditResult["items"]) {
  const { result } = project;
  const previous = buildBriefDraft(result.projectType, result.items);
  const derived = buildBriefDraft(result.projectType, items);
  const brief = { ...result.brief };
  // Refresh generated fields only while the editor still matches their previous value.
  for (const key of ["summary", "timeline", "budget"] as const) {
    if (brief[key] === previous[key]) brief[key] = derived[key];
  }
  for (const key of ["clientResponsibilities", "openQuestions"] as const) {
    if (JSON.stringify(brief[key]) === JSON.stringify(previous[key])) brief[key] = derived[key];
  }
  // Once a checklist is edited or checked, preserve its rows as a unit.
  if (!project.deliverableCompletion.some(Boolean) &&
      JSON.stringify(brief.confirmedDeliverables) === JSON.stringify(previous.confirmedDeliverables)) {
    brief.confirmedDeliverables = derived.confirmedDeliverables;
  }
  return {
    ...project, result: { ...result, items, brief },
    exclusions: project.exclusions === deriveExclusions(result.items) ? deriveExclusions(items) : project.exclusions,
    deliverableCompletion: brief.confirmedDeliverables === result.brief.confirmedDeliverables
      ? project.deliverableCompletion : brief.confirmedDeliverables.map(() => false),
  };
}

export function updateSavedBrief(
  id: string,
  patch: ProjectUpdate,
  storage: StorageLike | null = getDefaultStorage(),
  expected?: SavedBriefEntry
): SavedBriefEntry[] {
  if (!storage) throw new Error("Project storage is unavailable.");
  const entries = readProjectEntries(storage);
  const index = entries.findIndex((value) => parseProject(value)?.id === id);
  const existing = parseProject(entries[index]);
  if (!existing) throw new Error("Saved project was not found.");
  if (expected && JSON.stringify(projectRecordSchema.parse(existing)) !== JSON.stringify(projectRecordSchema.parse(expected))) {
    throw new Error("The saved project changed. Reopen it before continuing.");
  }

  const entry = projectRecordSchema.parse({
    ...existing,
    ...patch,
    id: existing.id,
    schemaVersion: existing.schemaVersion,
    originalAnalysis: existing.originalAnalysis,
    createdAt: existing.createdAt,
    savedAt: existing.savedAt,
  });
  if (JSON.stringify(entry) === JSON.stringify(projectRecordSchema.parse(existing))) {
    return visibleProjects([entry, ...entries.filter((_, i) => i !== index)]);
  }
  entry.savedAt = new Date().toISOString();
  const next = [entry, ...entries.filter((_, i) => i !== index)];
  storage.setItem(HISTORY_KEY, JSON.stringify(next));
  return visibleProjects(next);
}

/** Compatibility entry point for callers saving a new analysis. */
export const saveBriefToHistory = createSavedBrief;

export const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
const backupEnvelope = z.strictObject({
  version: z.union([z.literal(1), z.literal(2)]),
  projects: z.array(z.unknown()),
});
const legacyExport = z.strictObject({
  id: z.string().min(1), title: z.string(), updatedAt: z.string(),
  originalRequest: z.string(), briefData: z.unknown(),
});

// Key order in answer maps is immaterial. Array order carries scope and checklist meaning.
function comparable(value: unknown) {
  return JSON.stringify(value, (_, v) => v && typeof v === "object" && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(key => [key, v[key]])) : v);
}

function uniqueIds(ids: string[]) {
  return ids.every(id => id.trim()) && new Set(ids).size === ids.length;
}

function consistent(record: ProjectRecord) {
  const versions = new Set(record.scopeVersions.map(s => s.version));
  const approvals = new Set<number>();
  if (!record.id.trim() || !Number.isFinite(Date.parse(record.savedAt)) ||
      !Number.isFinite(Date.parse(record.createdAt)) ||
      versions.size !== record.scopeVersions.length ||
      (record.confirmedBaseline && !versions.has(record.confirmedBaseline.version)) ||
      record.sentQuestions.some(s => !s.ref.trim() || !uniqueIds(s.questions.map(q => q.id)) ||
        s.questions.some((q, index) => q.n !== index + 1)) ||
      !uniqueIds(record.decisions.map(d => d.questionId)) ||
      !uniqueIds(record.proposals.map(p => p.proposalId))) return false;
  for (const snapshot of [...record.scopeVersions, ...(record.confirmedBaseline ? [record.confirmedBaseline] : [])]) {
    if (!Number.isFinite(Date.parse(snapshot.createdAt)) ||
        snapshot.deliverables.length !== snapshot.brief.confirmedDeliverables.length ||
        snapshot.deliverables.some((d, i) => d.text !== snapshot.brief.confirmedDeliverables[i])) return false;
  }
  for (const proposal of record.proposals) {
    const { changes, unchanged, decisions, approval } = proposal;
    const ids = new Set(changes.map(c => c.id));
    if (!record.confirmedBaseline || proposal.version < record.confirmedBaseline.version ||
        proposal.projectId !== record.id || !versions.has(proposal.version) ||
        !changes.length || !uniqueIds([...changes, ...unchanged].map(c => c.id)) ||
        Object.keys(decisions).some(id => !ids.has(id)) ||
        changes.some(c => c.kind === "unchanged" || (c.kind === "unclear" && decisions[c.id] === "accept") ||
          (c.kind === "added" && (c.previousValue !== null || c.baselineId !== null)) ||
          (c.kind === "removed" && c.proposedValue !== null) ||
          (["modified", "removed"].includes(c.kind) && (!c.baselineId || !c.previousValue)) ||
          (["added", "modified"].includes(c.kind) && (!c.proposedValue || !c.evidence.some(e => e.includes(c.proposedValue!)))) ||
          (c.reversedExclusion && (c.area !== "deliverable" || c.reversedExclusion.area !== "exclusion"))) ||
        unchanged.some(c => c.kind !== "unchanged") ||
        [...changes, ...unchanged].some(c => c.evidence.some(e => !proposal.message.includes(e)))) return false;
    if (approval) {
      if (!versions.has(approval.version) || approval.version !== proposal.version + 1 ||
          approvals.has(approval.version) || !approval.request.trim() ||
          !changes.every(c => decisions[c.id]) || !changes.some(c => decisions[c.id] === "accept")) return false;
      approvals.add(approval.version);
    }
  }
  const baseVersion = record.confirmedBaseline?.version;
  if (baseVersion && record.scopeVersions.some(s => s.version > baseVersion && !approvals.has(s.version))) return false;
  return true;
}

function checkedCollection(storage: StorageLike) {
  const raw = readProjectEntries(storage);
  const records = raw.map(parseProject).filter(r => r !== null);
  if (records.length !== raw.length || records.some(r => !consistent(r)) || !uniqueIds(records.map(r => r.id))) {
    throw new Error("Saved projects contain unreadable or duplicate records. No data was changed.");
  }
  return { raw, records };
}

function checkSize(text: string) {
  if (new TextEncoder().encode(text).length > MAX_BACKUP_BYTES) throw new Error("Backup exceeds 10 MiB.");
}

export function exportProjectBackup(storage = getDefaultStorage()) {
  if (!storage) throw new Error("Browser storage is unavailable.");
  const { records } = checkedCollection(storage);
  const text = JSON.stringify({ version: 2, projects: records });
  checkSize(text);
  checkBackupStructure(text);
  return text;
}

function migrateBackupRow(value: unknown): ProjectRecord | null {
  const parsed = legacyExport.safeParse(value);
  if (!parsed.success) return null;
  const { id, title, updatedAt, originalRequest, briefData } = parsed.data;
  const full = projectRecordSchema.safeParse(briefData);
  if (full.success) {
    const record = full.data;
    return record.id === id && record.result.originalText === originalRequest &&
      comparable(record) === comparable(briefData) ? record : null;
  }
  const result = AuditResultSchema.safeParse(briefData);
  if (!result.success || result.data.originalText !== originalRequest) return null;
  return projectRecordSchema.parse({
    id, title, schemaVersion: 2, savedAt: updatedAt, createdAt: updatedAt, clientName: "",
    originalAnalysis: result.data, result: result.data, ...defaultsForResult(result.data),
  });
}

// Bound validation work before constructing a large Zod error tree. Skip
// punctuation in strings so quoted client evidence never counts as structure.
function checkBackupStructure(text: string) {
  const widths: number[] = [];
  let quoted = false;
  let separators = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted && char === "\\") { i++; continue; }
    if (char === '"') quoted = !quoted;
    if (quoted) continue;
    if (char === "[" || char === "{") widths.push(1);
    if (char === "]" || char === "}") widths.pop();
    if (char === "," && widths.length) {
      separators++;
      widths[widths.length - 1]++;
    }
    if (widths.length > 32 || separators > 400_000 || widths[widths.length - 1] > 10_000)
      throw new Error("Backup structure is too complex. Nothing was imported.");
  }
}

export function restoreProjectBackup(text: string, storage = getDefaultStorage()) {
  if (!storage) throw new Error("Browser storage is unavailable.");
  checkSize(text);
  checkBackupStructure(text);
  let input: unknown;
  try { input = JSON.parse(text); } catch { throw new Error("Invalid JSON. Choose a BriefReady backup."); }
  const parsed = backupEnvelope.safeParse(input);
  if (!parsed.success) throw new Error("Unsupported backup version or format. Choose a BriefReady v1 or v2 file.");
  const { version, projects } = parsed.data;
  const incoming = new Map<string, ProjectRecord>();
  let skipped = 0;
  let conflicting = 0;
  const invalidRows: number[] = [];
  for (const [index, value] of projects.entries()) {
    const canonical = version === 2 ? projectRecordSchema.safeParse(value) : null;
    const record = canonical ? (canonical.success ? canonical.data : null) : migrateBackupRow(value);
    // A canonical file must be lossless. Do not default missing arrays or strip future fields.
    if (!record || !consistent(record) || (canonical && comparable(record) !== comparable(value))) {
      invalidRows.push(index + 1);
      continue;
    }
    const prior = incoming.get(record.id);
    if (!prior) incoming.set(record.id, record);
    else if (comparable(prior) === comparable(record)) skipped++;
    else throw new Error("Conflicting duplicate IDs in the backup. No projects were imported.");
  }
  if (invalidRows.length) {
    const reason = version === 1 ? "Legacy records need complete analysis data and matching original text." :
      "Invalid or inconsistent project records.";
    throw new Error("Rejected " + invalidRows.length + " of " + projects.length +
      " (rows " + invalidRows.slice(0, 10).join(", ") + "). " + reason + " Nothing was imported.");
  }
  const { raw, records } = checkedCollection(storage);
  const existing = new Map(records.map(r => [r.id, r]));
  const added: ProjectRecord[] = [];
  for (const record of incoming.values()) {
    const saved = existing.get(record.id);
    if (!saved) added.push(record);
    else if (comparable(record) === comparable(saved)) skipped++;
    else conflicting++;
  }
  const next = [...added, ...raw];
  const entries = visibleProjects(next);
  if (added.length) storage.setItem(HISTORY_KEY, JSON.stringify(next));
  return { entries, version, summary: { added: added.length, skipped, conflicting, rejected: 0 } };
}

export function deleteSavedBrief(
  id: string,
  storage: StorageLike | null = getDefaultStorage()
): SavedBriefEntry[] {
  if (!storage) throw new Error("Browser storage is unavailable.");
  const next = readProjectEntries(storage).filter((entry) => parseProject(entry)?.id !== id);
  storage.setItem(HISTORY_KEY, JSON.stringify(next));
  if (loadActiveProjectId(storage) === id) clearActiveProjectId(storage);
  return visibleProjects(next);
}

export function clearSavedBriefs(
  storage: StorageLike | null = getDefaultStorage()
): SavedBriefEntry[] {
  if (!storage) throw new Error("Browser storage is unavailable.");
  storage.removeItem(HISTORY_KEY);
  clearActiveProjectId(storage);
  return [];
}

export function loadContacts(
  storage: StorageLike | null = getDefaultStorage()
): ClientContact[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(CONTACTS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (c): c is ClientContact =>
        typeof c === "object" &&
        c !== null &&
        typeof (c as ClientContact).id === "string" &&
        typeof (c as ClientContact).name === "string"
    );
  } catch {
    return [];
  }
}

export function saveContact(
  contact: Omit<ClientContact, "id" | "createdAt">,
  storage: StorageLike | null = getDefaultStorage()
): ClientContact[] {
  const existing = loadContacts(storage);
  const next: ClientContact[] = [
    {
      ...contact,
      id: `contact-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    },
    ...existing,
  ];
  if (!storage) throw new Error("Browser storage unavailable.");
  storage.setItem(CONTACTS_KEY, JSON.stringify(next));
  return next;
}

export function deleteContact(
  id: string,
  storage: StorageLike | null = getDefaultStorage()
): ClientContact[] {
  const next = loadContacts(storage).filter((c) => c.id !== id);
  if (!storage) throw new Error("Browser storage unavailable.");
  storage.setItem(CONTACTS_KEY, JSON.stringify(next));
  return next;
}

export function loadWorkspaceSettings(
  storage: StorageLike | null = getDefaultStorage()
): WorkspaceSettings {
  if (!storage) return DEFAULT_SETTINGS;
  try {
    const raw = storage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<WorkspaceSettings>;
    const langCheck = OutputLanguageSchema.safeParse(
      parsed.defaultOutputLanguage
    );
    return {
      displayName:
        typeof parsed.displayName === "string" && parsed.displayName.trim()
          ? parsed.displayName
          : DEFAULT_SETTINGS.displayName,
      studioName:
        typeof parsed.studioName === "string" && parsed.studioName.trim()
          ? parsed.studioName
          : DEFAULT_SETTINGS.studioName,
      tierLabel:
        typeof parsed.tierLabel === "string" && parsed.tierLabel.trim()
          ? parsed.tierLabel
          : DEFAULT_SETTINGS.tierLabel,
      defaultOutputLanguage: langCheck.success
        ? langCheck.data
        : DEFAULT_SETTINGS.defaultOutputLanguage,
      showSplashOnBoot:
        typeof parsed.showSplashOnBoot === "boolean"
          ? parsed.showSplashOnBoot
          : DEFAULT_SETTINGS.showSplashOnBoot,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveWorkspaceSettings(
  settings: WorkspaceSettings,
  storage: StorageLike | null = getDefaultStorage()
): WorkspaceSettings {
  if (!storage) throw new Error("Browser storage unavailable.");
  storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  return settings;
}

export function loadStoredTheme(
  storage: StorageLike | null = getDefaultStorage()
): ThemeMode | null {
  if (!storage) return null;
  try {
    const val = storage.getItem(THEME_KEY);
    if (val === "editorial" || val === "minimal" || val === "dark") {
      return val;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveStoredTheme(
  theme: ThemeMode,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}
