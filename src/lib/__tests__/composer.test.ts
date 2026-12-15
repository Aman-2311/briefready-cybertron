import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { PasteBox } from "@/components/PasteBox";
import { MAX_INPUT_CHARS } from "@/lib/constants";

function render(value: string, busy = false) {
  return renderToStaticMarkup(
    createElement(PasteBox, {
      value,
      clientName: "Demo Cycles",
      onClientNameChange: vi.fn(),
      onChange: vi.fn(),
      onImport: vi.fn(),
      importNotice: "",
      onAnalyze: vi.fn(),
      onLoadExample: vi.fn(),
      isLoading: busy,
      errorMessage: null,
      requestValidationError: null,
      outputLanguage: "Hindi",
      onOutputLanguageChange: vi.fn(),
    }),
  );
}

it("keeps one editable draft, client and selected language across capture controls", () => {
  for (const busy of [false, true]) {
    const html = render("Book a repair", busy);
    expect(html.match(/<textarea/g)).toHaveLength(1);
    expect(html).toContain(">Book a repair</textarea>");
    expect(html).toContain('value="Demo Cycles"');
    expect(html).toMatch(/<option value="Hindi" selected/);
    expect(html).toContain("Import replaces the current draft");
    expect(html).toContain("Start voice dictation");
    expect(html).toContain("Upload screenshot");
    expect(html).toMatch(
      busy
        ? /disabled="" class="drop-zone/
        : /<button type="button" class="drop-zone/,
    );
  }
});

it("links external processing notices and prevents over-limit submission", () => {
  const html = render("x".repeat(MAX_INPUT_CHARS + 1));
  expect(html).toContain(
    'aria-describedby="image-privacy input-meta request-over-limit-error"',
  );
  expect(html).toContain('aria-describedby="image-privacy"');
  expect(html).toContain("without masking");
  expect(html).toContain('aria-describedby="voice-guidance voice-status"');
  expect(html).toMatch(/disabled="" class="btn-primary[^"]*">Review request/);
});

it("stacks narrow reply tables and keeps review actions readable", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  expect(css).toMatch(
    /@container \(max-width: 740px\)\s*\{\s*\.workspace-shell \.reply-table .*display: block/,
  );
  expect(css).toMatch(
    /\.reply-table td:last-child button \{ white-space: nowrap/,
  );
});

it("wraps the saved title beside the client identity on narrow project screens", () => {
  const page = readFileSync("src/app/workspace/page.tsx", "utf8");
  expect(page).toMatch(
    /<p className="[^"]*wrap-anywhere[^"]*">\{project.title\}<\/p>/,
  );
});
