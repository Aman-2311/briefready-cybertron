import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const page = readFileSync("src/components/landing/LandingPage.tsx", "utf8");
const stories = readFileSync("src/components/landing/Stories.tsx", "utf8");
const css = readFileSync("src/components/landing/landing.module.css", "utf8");

it("connects hero actions and each local navigation link to a destination", () => {
  expect(page).toMatch(/href="\/workspace">\s*Create your first brief/);
  expect(page).toContain('href="#try-live">Explore live demo');
  for (const id of ["product", "workflow", "use-cases", "try-live", "faq"]) {
    expect(page).toContain('href="#' + id + '"');
    expect(page + stories).toContain('id="' + id + '"');
  }
});

it("keeps shared theme controls and an accessible menu disclosure", () => {
  expect(page).toContain("useTheme()");
  expect(page).toContain('["minimal", "dark"]');
  expect(page).toContain('aria-expanded={open}');
  expect(page).toContain('aria-controls="landing-links"');
  expect(page).toContain('id="landing-links"');
  expect(page).toContain('event.key === "Escape"');
  expect(page).toContain("toggle.current?.focus()");
});

it("renders all demos without decorative loading or cursor gates", () => {
  for (const name of ["QuestionRankerDemo", "BeforeAfterSlider", "LiveVagueDemo"])
    expect(page).toContain("<" + name);
  expect(page + css).not.toMatch(/lpLoader|lpCursor|requestAnimationFrame/);
});

const showcase = readFileSync("src/components/landing/ProductShowcase.tsx", "utf8");

it("uses the shared preference for the hero and all eight sample views", () => {
  expect(page).toContain('<ProductFrame screen="requirements" hero');
  expect(showcase).toContain("useTheme()");
  expect(showcase).toContain("/product/${theme}/${screen}.webp");
  for (const theme of ["minimal", "dark"]) {
    for (const screen of ["requirements", "clarify", "reply", "baseline", "comparison", "proposal", "history", "brief"]) {
      const bytes = readFileSync("public/product/" + theme + "/" + screen + ".webp");
      expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
      expect(bytes.length).toBeLessThan(150 * 1024);
    }
  }
  expect(showcase).toContain("width={950} height={imageHeight} alt={alt}");
});

it("provides manual navigation, expansion and separate proposal and approval views", () => {
  for (const name of ["Audit", "Clarify", "Agree", "Compare", "Deliver"])
    expect(showcase).toContain('["' + name + '"');
  expect(showcase).toContain('aria-label="Previous stage"');
  expect(showcase).toContain('aria-label="Next stage"');
  expect(showcase).toContain("aria-pressed={index === i}");
  expect(showcase).toContain("Open full-size image");
  expect(showcase).toContain('["Review proposal", "proposal"]');
  expect(showcase).toContain('["Inspect approved v2", "history"]');
});

it("keeps long demo tokens and short-screen navigation reachable", () => {
  expect(css).toMatch(/\.lpDemoPane\s*\{[^}]*overflow-wrap: anywhere/);
  const menu = css.split("@media (max-width: 959px)")[1].split(".links {")[1].split("}")[0];
  expect(menu).toContain("max-height: calc(100dvh - var(--nav-height) - 1px)");
  expect(menu).toContain("overflow-y: auto");
  expect(menu).toContain("overflow-wrap: anywhere");
});

it("offers unique questions in native disclosures", () => {
  const faq = stories.split("const questions =")[1];
  const questions = Array.from(faq.matchAll(/\["([^"]+\?)",/g), match => match[1]);
  expect(questions.length).toBeGreaterThanOrEqual(8);
  expect(new Set(questions).size).toBe(questions.length);
  expect(stories).toMatch(/<details[^>]*>\s*<summary>/);
});

it("keeps proposed amounts distinct from recorded approval", () => {
  const scope = stories.split("function ScopeStory")[1].split("const capabilities")[0];
  expect(scope).toMatch(/Approved baseline[\s\S]*₹45,000/);
  expect(scope).toMatch(/Proposed change[\s\S]*₹55,000[\s\S]*₹10,000/);
  expect(scope).toMatch(/explicitly agrees[\s\S]*create v2/);
});

it("links the footer to workspace, resources and the actual repository", () => {
  const footer = page.split("<footer")[1];
  for (const link of ["/workspace", "#faq", "#privacy", "https://github.com/Aman-2311/briefready-cybertron"])
    expect(footer).toContain('href="' + link + '"');
});

it("keeps the sticky track and entrances opt-in for motion", () => {
  expect(css).toMatch(/prefers-reduced-motion: no-preference\)\s*\{\s*\.workflow/);
  expect(css).toContain("prefers-reduced-motion: reduce");
  expect(css).not.toMatch(/opacity:\s*0;[^}]*animation:/);
});
