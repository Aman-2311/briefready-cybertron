import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const workspacePage = readFileSync(resolve(process.cwd(), "src/app/workspace/page.tsx"), "utf8");
const landingPage = readFileSync(resolve(process.cwd(), "src/components/landing/LandingPage.tsx"), "utf8");

describe("workspace route and active project wiring", () => {
  it("mounts the workspace directly and keeps landing CTAs as ordinary links", () => {
    const entryPoint = workspacePage.match(/export default function HomePage\(\)\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(entryPoint).toContain("return <WorkspaceApp />;");
    expect(workspacePage).not.toContain("hasWorkspaceEntry");
    expect(landingPage.match(/href="\/workspace"/g)).toHaveLength(3);
    expect(landingPage).not.toContain("grantWorkspaceEntry");
  });

  it("hydrates the selected canonical project without analysis or project writes", () => {
    const hydration = workspacePage.slice(
      workspacePage.indexOf("const storedBriefs = loadSavedBriefs();"),
      workspacePage.indexOf("if (!storedSettings.showSplashOnBoot)")
    );
    expect(hydration).toContain("resolveActiveSavedProject(storedBriefs)");
    expect(hydration).toContain("setProject(activeProject)");
    expect(hydration).toContain("setInputText(activeProject?.result.originalText ?? \"\")");
    expect(hydration).toContain("activeProject?.result.outputLanguage");
    expect(hydration).not.toContain("startAnalysis(");
    expect(hydration).not.toContain("createNextSnapshot(");
  });

  it("clears the pointer for a blank request and activates opened saved projects", () => {
    const reset = workspacePage.match(/function resetEditor\(\)\s*\{([\s\S]*?)\n  \}/)?.[1] ?? "";
    const openSaved = workspacePage.match(/function handleOpenSavedBrief\(entry: SavedBriefEntry\)\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(reset).toContain("clearActiveProjectId();");
    expect(openSaved).toContain("setActiveProjectId(entry.id);");
    expect(openSaved).toContain("setActiveTab(\"Requirements\");");
  });
});
