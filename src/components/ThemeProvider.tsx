"use client";

import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { loadStoredTheme, saveStoredTheme, THEME_KEY, type ThemeMode } from "@/lib/browserPreferences";

const ThemeContext = createContext<{ theme: ThemeMode; setTheme: (value: ThemeMode) => void } | null>(null);

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("ThemeProvider is missing");
  return context;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const themed = ["/", "/welcome", "/workspace"].includes(pathname);
  const [theme, update] = useState<ThemeMode>("minimal");

  useLayoutEffect(() => {
    const sync = () => update(loadStoredTheme());
    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_KEY || event.key === null) sync();
    };
    sync();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useLayoutEffect(() => {
    if (!themed) return;
    const root = document.documentElement;
    root.dataset.theme = theme;
    return () => { delete root.dataset.theme; };
  }, [theme, themed]);

  const setTheme = useCallback((value: ThemeMode) => {
    update(value);
    saveStoredTheme(value);
  }, []);
  const value = useMemo(() => ({ theme, setTheme }), [theme, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
