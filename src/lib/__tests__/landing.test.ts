import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const page = readFileSync("src/components/landing/LandingPage.tsx", "utf8");
const css = readFileSync("src/components/landing/landing.module.css", "utf8");

it("connects hero actions and each local navigation link to a destination", () => {
  expect(page).toMatch(/href="\/workspace">\s*Create your first brief/);
  expect(page).toContain('href="#try-live">Explore live demo');
  for (const id of ["product", "workflow", "use-cases", "try-live"]) {
    expect(page).toContain('href="#' + id + '"');
    expect(page).toContain('id="' + id + '"');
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
