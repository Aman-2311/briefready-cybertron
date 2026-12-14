import { describe, expect, it, vi } from "vitest";
import { AuditResultSchema } from "../schema";
import { clearSavedBriefs, createSavedBrief, exportProjectBackup, loadSavedBriefs,
  MAX_BACKUP_BYTES, restoreProjectBackup, updateSavedBrief } from "../workspaceStore";

const result = AuditResultSchema.parse({
  originalText: "मराठी website", projectType: "website", mode: "rule-only", warning: null,
  items: [], questions: [], brief: { projectType: "Website", summary: "Example",
    confirmedDeliverables: ["Website"], clientResponsibilities: [], timeline: "April",
    budget: "INR 45,000", openQuestions: [] },
});

function memory() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: vi.fn((key: string, value: string) => { values.set(key, value); }),
    removeItem: vi.fn((key: string) => { values.delete(key); }),
  };
}

describe("canonical backup", () => {
  it("adds missing projects in one write, skips duplicates and keeps conflicts isolated", () => {
    const source = memory();
    const dest = memory();
    const [first] = createSavedBrief(result, "First", source);
    restoreProjectBackup(exportProjectBackup(source), dest);
    const [local] = updateSavedBrief(first.id, { notes: "Local edit" }, dest);
    const [second] = createSavedBrief(result, "Second", source);
    const [third] = createSavedBrief(result, "Third", source);
    const text = exportProjectBackup(source);
    dest.setItem.mockClear();
    const restored = restoreProjectBackup(text, dest);
    expect(restored.summary).toEqual({ added: 2, skipped: 0, conflicting: 1, rejected: 0 });
    expect(restored.entries).toEqual([third, second, local]);
    expect(loadSavedBriefs(dest)).toEqual(restored.entries);
    expect(restoreProjectBackup(text, dest).summary).toMatchObject({ added: 0, skipped: 2, conflicting: 1 });
    expect(dest.setItem).toHaveBeenCalledTimes(1);
    expect(exportProjectBackup(source)).toBe(text);
  });

  it("deduplicates identical rows but rejects ambiguous duplicates", () => {
    const source = memory();
    createSavedBrief(result, "One", source);
    const [row] = JSON.parse(exportProjectBackup(source)).projects;
    const file = (other: unknown) => JSON.stringify({ version: 2, projects: [row, other] });
    const dest = memory();
    expect(() => restoreProjectBackup(file({ ...row, notes: "different" }), dest)).toThrow(/duplicate/);
    expect(dest.setItem).not.toHaveBeenCalled();
    expect(restoreProjectBackup(file(row), dest).summary).toMatchObject({ added: 1, skipped: 1 });
  });

  it("rejects malformed, unsupported, oversized and partially corrupt files atomically", () => {
    const source = memory();
    const dest = memory();
    createSavedBrief(result, "Keep", dest);
    createSavedBrief(result, "New", source);
    const before = exportProjectBackup(dest);
    const [row] = JSON.parse(exportProjectBackup(source)).projects;
    dest.setItem.mockClear();
    for (const text of ["{", "null", " ".repeat(MAX_BACKUP_BYTES + 1),
      JSON.stringify({ version: 42, projects: [] }),
      ...[{ deliverableCompletion: [] }, { proposals: undefined }, { originalAnalysis: {} },
        { schemaVersion: 99 }, { savedAt: "bad" }].map(patch =>
          JSON.stringify({ version: 2, projects: [row, { ...row, id: "bad", ...patch }] }))]) {
      expect(() => restoreProjectBackup(text, dest)).toThrow();
    }
    expect(dest.setItem).not.toHaveBeenCalled();
    expect(exportProjectBackup(dest)).toBe(before);
  });

  it("recovers actual old analysis exports without inventing approvals or touching legacy storage", () => {
    const dest = memory();
    const legacyKey = "briefready_saved_projects_v1";
    dest.setItem(legacyKey, "untouched");
    const row = { id: "old", title: "Original", updatedAt: "2026-12-01T00:00:00Z",
      originalRequest: result.originalText, briefData: result };
    const file = (briefData: unknown) => JSON.stringify({ version: 1, projects: [{ ...row, briefData }] });
    expect(() => restoreProjectBackup(file({ status: "draft" }), dest)).toThrow(/Legacy/);
    expect(() => restoreProjectBackup(file({ ...result, originalText: "different" }), dest)).toThrow();
    expect(restoreProjectBackup(file(result), dest).entries[0]).toMatchObject({
      id: "old", title: "Original", savedAt: row.updatedAt, originalAnalysis: result, result,
      scopeVersions: [], proposals: [], decisions: [],
    });
    clearSavedBriefs(dest);
    expect(dest.getItem(legacyKey)).toBe("untouched");
  });

  it("propagates quota and deletion failures and preserves the original collection", () => {
    const source = memory();
    const dest = memory();
    createSavedBrief(result, "Local", dest);
    createSavedBrief(result, "Imported", source);
    const before = exportProjectBackup(dest);
    dest.setItem.mockImplementationOnce(() => { throw new Error("Quota"); });
    expect(() => restoreProjectBackup(exportProjectBackup(source), dest)).toThrow("Quota");
    dest.removeItem.mockImplementationOnce(() => { throw new Error("Denied"); });
    expect(() => clearSavedBriefs(dest)).toThrow("Denied");
    expect(exportProjectBackup(dest)).toBe(before);
  });
});
