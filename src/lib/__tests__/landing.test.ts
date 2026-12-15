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
  expect(page + css).not.toMatch(/lpLoader|lpCursor|requestAnimationFrame|IntersectionObserver/);
});

it("reserves the authentic sample image dimensions", () => {
  const file = "/product/hero-requirements.webp";
  expect(page).toContain('src="' + file + '" width={1360} height={880}');
  expect(readFileSync("public" + file).toString("ascii", 8, 12)).toBe("WEBP");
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
