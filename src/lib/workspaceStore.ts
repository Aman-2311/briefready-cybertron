import {
  AuditItemSchema,
  BriefDraftSchema,
  AuditResultSchema,
  OutputLanguageSchema,
  type AuditResult,
  type OutputLanguage,
} from "./schema";
import type { BriefSnapshot } from "./scopeVersioning";

export type ThemeMode = "editorial" | "minimal" | "dark";

export interface SavedBriefEntry {
  id: string;
  savedAt: string;
  title: string;
  clientName: string;
  projectType: AuditResult["projectType"];
  confirmedCount: number;
  unclearCount: number;
  missingCount: number;
  result: AuditResult;
}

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
const CONTACTS_KEY = "briefready_contacts_v1";
const SETTINGS_KEY = "briefready_settings_v1";
const THEME_KEY = "briefready_theme_v1";
const SCOPE_VERSIONS_KEY = "briefready_scope_versions_v1";
const MAX_SAVED_BRIEFS = 25;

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

export function loadSavedBriefs(
  storage: StorageLike | null = getDefaultStorage()
): SavedBriefEntry[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const valid: SavedBriefEntry[] = [];
    for (const entry of parsed) {
      if (
        typeof entry === "object" &&
        entry !== null &&
        "id" in entry &&
        "savedAt" in entry &&
        "title" in entry &&
        "result" in entry
      ) {
        const record = entry as Record<string, unknown>;
        const resultCheck = AuditResultSchema.safeParse(record.result);
        if (
          resultCheck.success &&
          typeof record.id === "string" &&
          typeof record.savedAt === "string" &&
          typeof record.title === "string"
        ) {
          const items = resultCheck.data.items;
          valid.push({
            id: record.id,
            savedAt: record.savedAt,
            title: record.title,
            clientName:
              typeof record.clientName === "string" && record.clientName.trim()
                ? record.clientName
                : "Walk-in Client",
            projectType: resultCheck.data.projectType,
            confirmedCount: items.filter(
              (i) =>
                (i.status === "Confirmed" ||
                  i.status === "Confirmed by client reply") &&
                i.category !== "context"
            ).length,
            unclearCount: items.filter((i) => i.status === "Unclear").length,
            missingCount: items.filter((i) => i.status === "Missing").length,
            result: resultCheck.data,
          });
        }
      }
    }
    return valid;
  } catch {
    return [];
  }
}

export function saveBriefToHistory(
  result: AuditResult,
  clientName = "Walk-in Client",
  storage: StorageLike | null = getDefaultStorage()
): SavedBriefEntry[] {
  const existing = loadSavedBriefs(storage);
  const entry: SavedBriefEntry = {
    id: `brief-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    savedAt: new Date().toISOString(),
    title: buildTitleFromText(result.originalText),
    clientName: clientName.trim() || "Walk-in Client",
    projectType: result.projectType,
    confirmedCount: result.items.filter(
      (i) =>
        (i.status === "Confirmed" ||
          i.status === "Confirmed by client reply") &&
        i.category !== "context"
    ).length,
    unclearCount: result.items.filter((i) => i.status === "Unclear").length,
    missingCount: result.items.filter((i) => i.status === "Missing").length,
    result,
  };

  const deduped = existing.filter(
    (item) => item.result.originalText !== result.originalText
  );
  const next = [entry, ...deduped].slice(0, MAX_SAVED_BRIEFS);

  if (storage) {
    try {
      storage.setItem(HISTORY_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  }
  return next;
}

export function deleteSavedBrief(
  id: string,
  storage: StorageLike | null = getDefaultStorage()
): SavedBriefEntry[] {
  const next = loadSavedBriefs(storage).filter((entry) => entry.id !== id);
  if (storage) {
    try {
      storage.setItem(HISTORY_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}

export function clearSavedBriefs(
  storage: StorageLike | null = getDefaultStorage()
): SavedBriefEntry[] {
  if (storage) {
    try {
      storage.removeItem(HISTORY_KEY);
    } catch {
      // Ignore storage errors
    }
  }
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
  if (storage) {
    try {
      storage.setItem(CONTACTS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}

export function deleteContact(
  id: string,
  storage: StorageLike | null = getDefaultStorage()
): ClientContact[] {
  const next = loadContacts(storage).filter((c) => c.id !== id);
  if (storage) {
    try {
      storage.setItem(CONTACTS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }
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
  if (storage) {
    try {
      storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage errors
    }
  }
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
