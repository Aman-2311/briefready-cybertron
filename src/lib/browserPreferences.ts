export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type ThemeMode = "minimal" | "dark";

export const THEME_KEY = "briefready_theme_v1";

export function getDefaultStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadStoredTheme(
  storage: StorageLike | null = getDefaultStorage()
): ThemeMode {
  try {
    const value = storage?.getItem(THEME_KEY);
    if (value === "editorial") saveStoredTheme("minimal", storage);
    return value === "dark" ? "dark" : "minimal";
  } catch {
    return "minimal";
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
