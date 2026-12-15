"use client";

import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { isThemedRoute, loadStoredTheme, mirrorTheme, saveStoredTheme, THEME_KEY, type ThemeMode } from "@/lib/browserPreferences";

const ThemeContext = createContext<{ theme: ThemeMode; setTheme: (value: ThemeMode) => void } | null>(null);

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("ThemeProvider is missing");
  return context;
}

export function ThemeProvider({ children, initialTheme = "minimal" }: { children: ReactNode; initialTheme?: ThemeMode }) {
  const pathname = usePathname();
  const themed = isThemedRoute(pathname);
  const [theme, update] = useState<ThemeMode>(initialTheme);

  useLayoutEffect(() => {
    if (!themed) return;
    const sync = (storageChanged = false) => {
      const stored = loadStoredTheme(undefined, initialTheme);
      update(stored);
      if (storageChanged || stored !== initialTheme) mirrorTheme(stored);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_KEY || event.key === null) sync(true);
    };
    sync();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [initialTheme, themed]);

  useLayoutEffect(() => {
    if (!themed) return;
    const root = document.documentElement;
    root.dataset.theme = theme;
    return () => { delete root.dataset.theme; };
  }, [theme, themed]);

  const setTheme = useCallback((value: ThemeMode) => {
    update(value);
    saveStoredTheme(value);
    mirrorTheme(value);
  }, []);
  const value = useMemo(() => ({ theme, setTheme }), [theme, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
