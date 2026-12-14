import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");
const settings = read("src/components/SettingsAndIntegrations.tsx");
const backdrop = read("src/components/ThemeBackdrop.css");
const artPalette = read("src/components/ThemeBackdrop.tsx");
const workspace = read("src/app/workspace/page.tsx");
const pasteBox = read("src/components/PasteBox.tsx");
const replyPanel = read("src/components/RecordReplyPanel.tsx");
const scopeReview = read("src/components/ScopeReview.tsx");
const answerPage = read("src/app/answer/page.tsx");

function themeCard(id: string): string {
  return settings.match(new RegExp(`id: "${id}"([\\s\\S]*?)(?=\\n  \\},|\\n\\];)`))?.[1] ?? "";
}

describe("F4.3 usability contracts", () => {
  it("describes each theme with swatches from its existing palette", () => {
    expect(themeCard("editorial")).toContain("Ivory canvas, cool blue accents, and navy controls.");
    expect(themeCard("editorial")).toContain('["#FAF7F2", "#DCE8F2", "#1E3A5F"]');
    expect(artPalette).toContain('skyTop: "#DCE8F2"');
    expect(themeCard("minimal")).toContain("Cream canvas, a peach backdrop, and terracotta accents.");
    expect(themeCard("minimal")).toContain('["#FDFCFA", "#F4E8E1", "#C85A32"]');
    expect(backdrop.toLowerCase()).toContain("#f4e8e1");
    expect(themeCard("dark")).toContain("Warm charcoal surfaces with high-contrast orange controls.");
    expect(themeCard("dark")).toContain('["#14110F", "#241B17", "#FB923C"]');
    expect(backdrop.toLowerCase()).toContain("#241b17");
  });

  it("clears stale request validation for edits and replacement paths while retaining independent errors", () => {
    const updateHandler = workspace.match(/function handleRequestTextChange\(next: string\)\s*\{([\s\S]*?)\n  \}/)?.[1] ?? "";
    expect(updateHandler).toContain("setRequestValidationError(null)");
    expect(updateHandler).toContain("setInputText(next)");
    expect(workspace).toContain('onChange={text => { setImportNotice(""); handleRequestTextChange(text); }}');
    expect(workspace).toContain("handleRequestTextChange(revised)");
    expect(workspace).toContain("errorMessage={errorMessage}");
    expect(pasteBox).toContain("onChange={(e) => voice.edit(e.target.value)}");
    expect(pasteBox).toContain("aria-invalid={Boolean(requestValidationError) || isOverLimit}");
    expect(pasteBox).toContain('id="request-validation-error" role="alert"');
    expect(pasteBox).toContain('" request-validation-error"');
  });

  it("provides action-specific success messages and a shared failure-safe feedback owner", () => {
    expect(workspace).toContain('runExport(handleExportPdf, "PDF download requested.")');
    expect(workspace).toContain('runExport(handleExportAgreedBriefPdf, "Agreed PDF download requested.")');
    expect(workspace).toContain('runExport(handleExportMarkdown, "Markdown download requested.")');
    expect(workspace).toContain("runExportWithFeedback(action, setExportFeedback, exportFeedbackTimer, successMessage)");
    expect(workspace).toContain("clearExportFeedbackTimer(exportFeedbackTimer)");
    expect(workspace).toContain('role={exportFeedback.kind === "error" ? "alert" : "status"}');
    expect(workspace).not.toContain("pdfSaved");
    expect(workspace).not.toContain("saved to disk");
  });

  it("labels reply inputs and repeated per-question controls with unique IDs", () => {
    expect(replyPanel).toContain("const fieldIdPrefix = useId().replace(/:/g, \"\")");
    for (const control of ["sourceId", "dateId", "replyTextId"]) {
      expect(replyPanel).toContain(`htmlFor={${control}}`);
      expect(replyPanel).toContain(`id={${control}}`);
    }
    expect(replyPanel).toContain("htmlFor={answerId}");
    expect(replyPanel).toContain("id={answerId}");
    expect(replyPanel).toContain("Selected answer for question {row.n}: {row.question}");
  });

  it("associates scope approval controls and retains answer-page label associations", () => {
    for (const control of ["messageId", "feeId", "timelineId", "approvalSourceId", "approvalDateId", "approvalEvidenceId", "approvalConfirmedId"]) {
      expect(scopeReview).toContain(`htmlFor={${control}}`);
      expect(scopeReview).toContain(`id={${control}}`);
    }
    expect(answerPage).toContain("htmlFor={inputId}");
    expect(answerPage).toContain("id={inputId}");
    expect(answerPage).toContain("htmlFor={`note-${item.n}`}");
  });
});
