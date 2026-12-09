import { beforeEach, describe, expect, it } from "vitest";
import {
  deleteAllSavedProjects,
  loadSavedProjects,
  mergeImportedProjects,
  parseImportedProjectsJson,
  saveProjectLocally,
  serializeProjectsForExport,
  type SavedProject,
} from "../savedProjects";

const SAMPLE_PROJECT: SavedProject = {
  id: "proj-1",
  title: "Pune Bakery Website",
  updatedAt: "2026-12-09T10:00:00.000Z",
  originalRequest: "Need a bakery website soon",
  briefData: { status: "draft" },
};

describe("savedProjects", () => {
  beforeEach(() => {
    deleteAllSavedProjects();
  });

  it("saves, loads, and deletes projects", () => {
    saveProjectLocally(SAMPLE_PROJECT);
    expect(loadSavedProjects()).toHaveLength(1);
    expect(loadSavedProjects()[0].title).toBe("Pune Bakery Website");
    deleteAllSavedProjects();
    expect(loadSavedProjects()).toHaveLength(0);
  });

  it("exports and validates imported JSON", () => {
    const parsed = parseImportedProjectsJson(serializeProjectsForExport([SAMPLE_PROJECT]));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(mergeImportedProjects(parsed.projects)).toHaveLength(1);
    expect(parseImportedProjectsJson("{bad json").ok).toBe(false);
    expect(parseImportedProjectsJson(JSON.stringify({ version: 2 })).ok).toBe(false);
  });
});
