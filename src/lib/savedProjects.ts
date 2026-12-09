import { z } from "zod";

const STORAGE_KEY = "briefready_saved_projects_v1";

const savedProjectSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  updatedAt: z.string(),
  originalRequest: z.string(),
  briefData: z.unknown(),
});

const savedProjectsFileSchema = z.object({
  version: z.literal(1),
  projects: z.array(savedProjectSchema),
});

export type SavedProject = z.infer<typeof savedProjectSchema>;

let memoryFallback: SavedProject[] = [];

function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadSavedProjects(): SavedProject[] {
  const storage = getStorage();
  if (!storage) return memoryFallback;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = z.array(savedProjectSchema).safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

export function saveProjectLocally(project: SavedProject): void {
  const storage = getStorage();
  if (!storage) {
    memoryFallback = [project, ...memoryFallback.filter((item) => item.id !== project.id)];
    return;
  }
  try {
    const next = [project, ...loadSavedProjects().filter((item) => item.id !== project.id)];
    storage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Browser storage can be unavailable or full; keep the app usable.
  }
}

export function deleteAllSavedProjects(): void {
  const storage = getStorage();
  if (!storage) {
    memoryFallback = [];
    return;
  }
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage restrictions.
  }
}

export function serializeProjectsForExport(projects: SavedProject[]): string {
  const validated = savedProjectsFileSchema.parse({ version: 1, projects });
  return JSON.stringify(validated, null, 2);
}

export function parseImportedProjectsJson(
  text: string
): { ok: true; projects: SavedProject[] } | { ok: false; error: string } {
  try {
    const parsed = savedProjectsFileSchema.safeParse(JSON.parse(text));
    return parsed.success
      ? { ok: true, projects: parsed.data.projects }
      : { ok: false, error: "This project export is not valid." };
  } catch {
    return { ok: false, error: "This project export is not valid JSON." };
  }
}

export function mergeImportedProjects(projects: SavedProject[]): SavedProject[] {
  const merged = new Map(loadSavedProjects().map((project) => [project.id, project]));
  for (const project of projects) merged.set(project.id, project);
  const result = [...merged.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(result));
    } catch {
      // Ignore storage restrictions.
    }
  } else {
    memoryFallback = result;
  }
  return result;
}
