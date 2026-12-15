import { loadStoredTheme, saveStoredTheme, THEME_KEY } from "../workspaceStore";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { isThemedRoute, mirrorTheme, validTheme } from "../browserPreferences";

const styles = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");
const workspace = readFileSync(resolve(process.cwd(), "src/app/workspace/page.tsx"), "utf8");

describe("workspace document theme contract", () => {
  it("keeps the dark document background solid without changing the transparent page token", () => {
    const darkBodyRule = styles.match(/\[data-theme="dark"\]\s+body\s*\{([^}]*)\}/);
    const darkThemeTokens = styles.match(/\[data-theme="dark"\]\s*\{([^}]*)\}/);

    expect(darkBodyRule?.[1]).toMatch(/background-color:\s*#14110f/i);
    expect(darkThemeTokens?.[1]).toContain("--color-page: transparent");
    expect(styles).not.toMatch(/^body\s*\{[^}]*background-color:\s*#14110f/im);
  });

  it("shares document ownership across the landing and workspace routes", () => {
    const read = (file: string) => readFileSync(resolve("src", file), "utf8");
    const provider = read("components/ThemeProvider.tsx");
    expect(read("app/layout.tsx")).toContain("<ThemeProvider initialTheme={initialTheme}>");
    for (const page of [workspace, read("components/landing/LandingPage.tsx")]) {
      expect(page).toContain("useTheme()");
      expect(page).not.toMatch(/data-theme|dataset\.theme/);
    }
    expect(provider).not.toContain("@/lib/workspaceStore");
    expect(provider).toContain("isThemedRoute(pathname)");
    expect(["/", "/welcome", "/workspace"].every(isThemedRoute)).toBe(true);
    expect(isThemedRoute("/answer")).toBe(false);
    expect(provider).toContain("delete root.dataset.theme");
    expect(provider).toContain('removeEventListener("storage"');
    expect(styles).toContain("--color-canvas: #191411");
    expect(styles).toContain("--color-page: var(--color-surface-subtle)");
  });
});

describe("shared theme persistence", () => {
  it("limits server hints to supported themes and prioritizes readable storage", () => {
    for (const value of ["editorial", "dark; path=/", "DARK", null, undefined])
      expect(validTheme(value)).toBeUndefined();
    expect(validTheme("dark")).toBe("dark");
    expect(loadStoredTheme(null, "dark")).toBe("dark");
    expect(loadStoredTheme({ ...store(), getItem: () => { throw Error(); } }, "dark")).toBe("dark");
    for (const value of [undefined, "editorial", "invalid", "minimal"])
      expect(loadStoredTheme(store(value), "dark")).toBe("minimal");
    expect(loadStoredTheme(store("dark"), "minimal")).toBe("dark");
  });

  it("mirrors only the preference and tolerates cookie restrictions", () => {
    try {
      const doc = { cookie: "" };
      vi.stubGlobal("document", doc);
      vi.stubGlobal("location", { protocol: "https:" });
      mirrorTheme("dark");
      expect(doc.cookie).toBe(THEME_KEY + "=dark; Path=/; SameSite=Lax; Max-Age=31536000; Secure");
      vi.stubGlobal("document", { get cookie() { throw Error("blocked"); } });
      expect(() => mirrorTheme("minimal")).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
  });
  function store(initial?: string) {
    const data = new Map([["project", "unchanged"]]);
    if (initial) data.set(THEME_KEY, initial);
    return { data, getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => data.set(k, v), removeItem: (k: string) => data.delete(k) };
  }

  it.each(["minimal", "dark"] as const)("round trips %s", mode => {
    const storage = store();
    saveStoredTheme(mode, storage);
    expect(storage.getItem("briefready_theme_v1")).toBe(mode);
    expect(loadStoredTheme(storage)).toBe(mode);
  });

  it("migrates only the legacy theme key", () => {
    const storage = store("editorial");
    expect(loadStoredTheme(storage)).toBe("minimal");
    expect([...storage.data]).toEqual([["project", "unchanged"], [THEME_KEY, "minimal"]]);
  });

  it("defaults safely for missing, invalid and blocked storage", () => {
    const fail = () => { throw new Error("blocked"); };
    for (const storage of [null, store(), store("unknown"), { ...store(), getItem: fail },
      { ...store("editorial"), setItem: fail }]) {
      expect(loadStoredTheme(storage)).toBe("minimal");
      expect(() => saveStoredTheme("dark", storage)).not.toThrow();
    }
  });
});
