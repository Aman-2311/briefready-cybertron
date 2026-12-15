export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type ThemeMode = "minimal" | "dark";

export const THEME_KEY = "briefready_theme_v1";
export const THEME_HEADER = "x-briefready-theme";

export function isThemedRoute(pathname: string) {
  return ["/", "/welcome", "/workspace"].includes(pathname);
}

export function validTheme(value: unknown): ThemeMode | undefined {
  return value === "dark" || value === "minimal" ? value : undefined;
}

// The cookie is only a first-paint hint. Never mirror other storage fields.
export function mirrorTheme(theme: ThemeMode) {
  if (typeof document === "undefined" || !validTheme(theme)) return;
  try {
    const pair = THEME_KEY + "=" + theme;
    if (document.cookie.split(/;\s*/).includes(pair)) return;
    document.cookie = pair + "; Path=/; SameSite=Lax; Max-Age=31536000" +
      (location.protocol === "https:" ? "; Secure" : "");
  } catch {
    // Browser policy can block cookies independently of localStorage.
  }
}

export function getDefaultStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadStoredTheme(
  storage: StorageLike | null = getDefaultStorage(),
  unavailable: ThemeMode = "minimal"
): ThemeMode {
  if (!storage) return unavailable;
  try {
    const value = storage.getItem(THEME_KEY);
    if (value === "editorial") saveStoredTheme("minimal", storage);
    return validTheme(value) ?? "minimal";
  } catch {
    return unavailable;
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
