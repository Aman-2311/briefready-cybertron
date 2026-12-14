import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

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

  it("removes the workspace-only theme attribute when the workspace unmounts", () => {
    expect(workspace).toMatch(/useEffect\(\(\) => \(\) =>\s*\{\s*document\.documentElement\.removeAttribute\("data-theme"\);\s*\}, \[\]\);/);
  });
});
