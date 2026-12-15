# BriefReady R6 verification

[Product guide](../README.md) · [Engineering report](ROUND3_REPORT.md) · [Progress log](ROUND3_PROGRESS.md) · [R5 archive](R5_VERIFICATION.md)

## Release evidence

The [application release](https://github.com/Aman-2311/briefready-cybertron/commit/eb41296d36aa2722a94b27ead3fc69ac9d229e2d) was `eb41296` on both `round3-dev` and `main`. GitHub Actions [#44 on round3-dev](https://github.com/Aman-2311/briefready-cybertron/actions/runs/49537860409) and [#45 on main](https://github.com/Aman-2311/briefready-cybertron/actions/runs/49538548834) both passed. The owner confirmed the [production deployment](https://briefready-cybertron.vercel.app/) was **Ready**.

This summary uses the existing 15 December 2026 R6 evidence bundle. All browser and performance results below come from local builds. The bundle contains no production performance measurements. File names below identify records in the original bundle, which remains outside the repository.

## Local checks

| Evidence | Result |
| --- | --- |
| `node.txt`, `tests.txt` | Node.js 24 LTS (24.24.0), 294 tests across 26 files passed |
| `lint.txt`, `tsc.txt`, `build.txt`, `diff.txt` | ESLint, TypeScript, production build and Git whitespace checks exited successfully |
| `inputs.txt`, `extra6.txt` | Document drop, local PDF extraction, MD and EML import, screenshot paste, simulated microphone denial and unsupported recognition |
| `after/flow.txt`, `inputs.txt` | The bakery sample exercised the public answer route, reply review, baseline, proposal, recorded approval and exports. The original baseline survived. Duplicate restore skipped one record. A fresh profile restored and reopened one project. |
| `demo3.txt`, `manifest.json` | Demo Cycles retained its deadline and dashboard exclusion. The ₹10,000 Razorpay addition raised the ₹45,000 budget to ₹55,000. All 16 runtime WebPs matched the captured files byte for byte. |

## Responsive layout and accessibility

- **88 Chromium result-screen checks** in `deep.txt` covered Requirements, Clarify, Changes and Brief in two themes at 11 sizes. The final rows recorded zero document overflow and no flagged clipped controls. The checks followed repairs to reply actions and project-title wrapping.
- The sizes were 320×640, 375×812, 390×844, 430×932, 768×1024, 1024×768, 1366×768, 1440×900, 1920×1080, 844×390 and 1280×500 CSS pixels.
- Separate checks in `finalmatrix.txt` covered the landing page, Workbench, Projects, Settings and Import & Export in Chromium, with Firefox and WebKit samples at widths of 320, 768 and 1440 pixels. The landing and workspace zoom logs include 200% Chromium zoom in both themes.
- **20 representative axe scans** reported zero violations. The landing page, Workbench and Settings at 320 and 1440 pixels in two themes account for 12 scans in `finalmatrix.txt`. Four project screens at 1440 pixels in two themes account for eight in `deep.txt`.
- The evidence drawer restored keyboard focus in both themes. Sampled Review request button contrast measured 5.88:1 in Minimal and 8.63:1 in Dark. The lowest sampled hero text contrast was 5.40:1 and 5.50:1 respectively (`contrast.json`).

## Local Lighthouse results

Lighthouse 13.8.0 measured the landing page in Chromium on loopback. Each run used a fresh context with the theme selected and browser cache cleared. The table summarizes the 12 runs in `lighthouse.csv`. LCP measures largest contentful paint and TBT measures total blocking time.

| Theme | Preset | Performance runs | Median performance | Median LCP | Median TBT |
| --- | --- | --- | ---: | ---: | ---: |
| Minimal | Mobile | 100, 100, 99 | 100 | 1.808 s | 25.5 ms |
| Minimal | Desktop | 100, 100, 100 | 100 | 0.407 s | 0 ms |
| Dark | Mobile | 100, 99, 100 | 100 | 1.882 s | 28 ms |
| Dark | Desktop | 100, 100, 100 | 100 | 0.408 s | 0 ms |

Every run scored 100 for Accessibility, Best Practices and SEO, recorded cumulative layout shift (CLS) of 0 and transferred one product image during initial loading.

## Product screenshots

The eight documentation images below are WebP conversions of the final theme-specific PNGs in the evidence bundle’s `after` folder. They retain their original dimensions.

| View | Minimal | Dark |
| --- | --- | --- |
| Full landing page | [Minimal](assets/r6/landing-minimal.webp) | [Dark](assets/r6/landing-dark.webp) |
| Desktop composer | [Minimal](assets/r6/workbench-minimal.webp) | [Dark](assets/r6/workbench-dark.webp) |
| Mobile composer | [Minimal](assets/r6/mobile-minimal.webp) | [Dark](assets/r6/mobile-dark.webp) |
| Bakery requirements | [Minimal](assets/r6/requirements-minimal.webp) | [Dark](assets/r6/requirements-dark.webp) |

The following links open the application’s existing Demo Cycles screenshots. The proposal shows a pending request. The history view shows the separate recorded approval and retained v1.

| Demo Cycles stage | Minimal | Dark |
| --- | --- | --- |
| Requirements audit | [Minimal](../public/product/minimal/requirements.webp) | [Dark](../public/product/dark/requirements.webp) |
| Question review | [Minimal](../public/product/minimal/clarify.webp) | [Dark](../public/product/dark/clarify.webp) |
| Recorded reply | [Minimal](../public/product/minimal/reply.webp) | [Dark](../public/product/dark/reply.webp) |
| Baseline v1 | [Minimal](../public/product/minimal/baseline.webp) | [Dark](../public/product/dark/baseline.webp) |
| Scope comparison | [Minimal](../public/product/minimal/comparison.webp) | [Dark](../public/product/dark/comparison.webp) |
| Pending proposal | [Minimal](../public/product/minimal/proposal.webp) | [Dark](../public/product/dark/proposal.webp) |
| Approval history | [Minimal](../public/product/minimal/history.webp) | [Dark](../public/product/dark/history.webp) |
| Brief v2 | [Minimal](../public/product/minimal/brief.webp) | [Dark](../public/product/dark/brief.webp) |

## Limits of the evidence

The examples use synthetic requests. AI analysis and screenshot extraction were mocked. Speech recognition, client replies and approval were simulated. The tests did not verify live-provider behavior, physical microphone capture or real client delivery. Representative axe and keyboard checks do not establish WCAG conformance or screen-reader compatibility. Deployment readiness comes from the owner, and local scores cannot predict real-user performance.
