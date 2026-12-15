# BriefReady R5 verification

**Team Cybertron · 15 December 2026 · local candidate**

Implementation [80efc68](https://github.com/Aman-2311/briefready-cybertron/commit/80efc68928a616cfd73eb2b58ff6040ea53da6f5) on `round3-dev`. Local checks passed. Deployment verification, production reconciliation and final submission approval are pending.

## Evidence index

| Question | Evidence | Related checks |
| --- | --- | --- |
| What does the product do? | [Product screenshots](#product-screenshots) · [Engineering report](ROUND3_REPORT.md) | [Landing tests](../src/lib/__tests__/landing.test.ts) |
| Did cold loading improve? | [Medians and runs](#performance) · [All 36 runs and medians](assets/r5/lighthouse.csv) | [Theme contracts](../src/lib/__tests__/themeStyles.test.ts) |
| What was tested in browsers? | [Responsive layout](#responsive-layout) · [Accessibility](#accessibility) | [Motion tests](../src/lib/__tests__/landingMotion.test.ts) |
| What protects client data? | [Security and themes](#security-and-themes) · [S1 review](S1_SECURITY.md) | [Request protections](../src/lib/__tests__/security.test.ts) |
| Did the original agreement survive? | [Workspace integrity](#workspace-integrity) | [Scope workflow](../src/lib/__tests__/scopeWorkflow.test.ts) · [Backup](../src/lib/__tests__/projectBackup.test.ts) |
| What remains? | [Release checklist](#release-checklist) · [Progress](ROUND3_PROGRESS.md) | [Test directory](../src/lib/__tests__) |

## Product screenshots

These are Chromium captures of the final local production build. Desktop used a 1440 × 900 viewport with full-page workspace captures. Mobile used 390 × 844. Open any link for the full-resolution WebP. The existing R4 images remain in [the parent asset directory](assets/).

| View | What to inspect |
| --- | --- |
| Landing · [Minimal](assets/r5/landing-minimal.webp) · [Dark](assets/r5/landing-dark.webp) · [Mobile](assets/r5/landing-mobile.webp) | The built-in bike-shop example illustrates the product. Its analysis and approval are simulated. |
| Audit · [Minimal](assets/r5/audit.webp) · [Dark](assets/r5/audit-dark.webp) | The same bakery message, confirmed deliverables, vague terms and missing information |
| [Clarification](assets/r5/clarify.webp) · [Public answer form](assets/r5/questions.webp) | Five questions and the choices presented to the client |
| [Confirmed baseline](assets/r5/baseline.webp) | The freelancer saved v1 before reviewing the follow-up |
| [Scope comparison](assets/r5/comparison.webp) | Razorpay payments appear as an addition |
| [Commercial proposal](assets/r5/proposal.webp) | INR 10,000 extra, no deadline change and approval still pending |
| [History](assets/r5/history.webp) | Recorded approval and comparison of v1 with v2 |
| [Final brief](assets/r5/finalbrief.webp) | The new deliverable, recorded reply and remaining open decisions |

The workspace used the built-in **Bakery website** fixture in an isolated browser profile. Its Gemini label comes from the fixture. The follow-up response was intercepted in the browser. The reply and approval were simulated. No real client, paid provider request or WhatsApp delivery was involved.

## Verification timeline

| Stage | Evidence boundary |
| --- | --- |
| R5-B through R5-E | Earlier local captures show the foundation, stories and FAQ, product gallery and walkthrough. They describe earlier builds. |
| R5-F · `d7453bd` | 288 tests in 25 files passed. Lint, type check and build passed. Repaired the short menu, long demo token, Zod CSP probe and workspace imports. Confirmed the synthetic approval and export path. Two cold Dark mobile performance scores were 85 and 87. |
| R5-F.1 · before the final CSS adjustment | Repeated the browser matrix, theme and storage checks, interactive demos and six axe scans after server-aware theme initialization. Pixel sampling identified a low-contrast label. |
| R5-F.1 · final `80efc68` | The last change used a darker existing token for Minimal mobile labels. Repeated contrast sampling, all twelve Lighthouse measurements, server checks, 290 tests in 25 files, lint, type check and build. |
| R5-G · documentation | Rebuilt `80efc68` locally, reran the automated checks, captured the gallery and repeated the synthetic workspace path. Recomputed archived metrics and checked links and rendered Markdown. |

## Responsive layout

Chromium 153.0.8010.12, Firefox 162.0 and WebKit 27.2 each exercised Minimal and Dark across 17 viewports. The logged selector checks found no horizontal containment failures in **102 configurations**. They covered buttons, links, inputs, textareas, summaries, headings and paragraphs. Cropped screenshot previews use separate full-size links.

| Group | CSS pixels |
| --- | --- |
| Phones and landscape | 320×640, 375×812, 390×844, 430×932, 640×300 |
| Tablets and laptops | 768×1024, 820×1180, 1024×768, 1100×860, 1366×768 |
| Larger and short windows | 1440×900, 1920×1080, 2560×1440, 1200×450 |
| Reflow sizes | 1152×720, 960×600, 720×450 |

R5-F also exercised real Chromium tab zoom at 125%, 150% and 200%. At 320px a 500-character unbroken request previously widened the textarea to 4,406px. After wrapping it measured 246px. In a 260px-high window the last focused menu item ended at 258px after repair, previously 299px. R5-F.1 repeated keyboard and reduced-motion checks, manual and automatic stages, reverse progression and JavaScript-disabled content visibility. WebKit here is an automated browser engine. Physical Safari and mobile devices remain untested.

## Accessibility

Axe-core 4.14.1 reported zero violations in six scans covering the page, open menu and open privacy dialog in both themes. Incomplete checks included gradient backgrounds and arrow glyphs with descriptive accessible names. Keyboard checks covered Escape, dialog focus cycling and return to the opener. No claim of WCAG certification or screen-reader coverage follows from these results.

At 390px the Minimal “Traceable requirements” label measured **4.30:1** before correction and **8.40:1** afterward. The final review sampled 730 text-line regions across both themes at widths 320, 375, 390, 430, 620, 621, 768, 1024 and 1440px. With motion reduced, the harness measured text bounds and computed foreground colours, made text fill transparent and sampled the rendered background pixels within each line. The lowest ratios were as follows.

| Surface | Minimal | Dark |
| --- | ---: | ---: |
| Hero | 5.40:1 | 5.59:1 |
| Closing action | 6.26:1 | 8.24:1 |
| Underlined quotations | 12.23:1 | 7.05:1 |

## Security and themes

R5-F disabled Zod's dynamic compilation probe in [client startup](../src/instrumentation-client.ts). R5-F.1 retained nonce-based CSP without script `unsafe-inline` or `unsafe-eval`. Twenty final HTTP cases combined four routes with five cookie states and a conflicting incoming theme header. The proxy overwrote the header, issued unique nonces and left the answer document unthemed. The three browser workflow logs recorded no console errors. Chromium separately flagged lazy images and synchronous cookie access during preference changes.

The server accepts only Minimal or Dark for the landing, welcome and workspace routes. The host-only cookie contains a theme string, lasts one year, uses SameSite Lax and adds Secure over HTTPS. Readable localStorage takes precedence after hydration. Editorial migrates to Minimal. Missing or invalid storage values select Minimal. Blocked reads retain the server hint. Storage events synchronize tabs. A legacy Dark preference with no matching cookie can still trigger an initial correction and two image requests. Expired or blocked cookies can cause this again.

## Workspace integrity

R5-F exercised a real generated answer link, manually returned a choice and applied the reviewed reply. The synthetic scope response identified an added deliverable. Recording the simulated approval produced two snapshots with the first unchanged. Theme switching left the saved project data unchanged. Duplicate restore skipped one existing record. A fresh profile added one record and reopened v2.

R5-G repeated the path through approval, compared the serialized first snapshot, checked project storage across a theme change and downloaded PDF (7,790 bytes), Markdown (925 bytes) and JSON (23,141 bytes). Duplicate restore skipped the existing record. Fresh-profile restore evidence comes from R5-F. A downloaded PDF does not establish complete visual or multilingual rendering fidelity.

## Performance

Lighthouse 13.8.0 used Chromium 153.0.8010.12, simulated mobile and desktop presets, fresh browser profiles and the local production server. Each run set the preference before measurement, navigated away, cleared the HTTP cache and preserved browser storage. The [CSV](assets/r5/lighthouse.csv) includes three series. `release` combines the original two R5-F runs with a third run on the same checkpoint. `after` covers the optimization before the contrast correction. `final` covers the corrected build. Each median uses three observations per theme and preset. The earlier Dark score of 86 was a two-run mean.

These are local laboratory results. Deployed Vercel performance, field Core Web Vitals and real-user INP remain unmeasured.

| Configuration | Before score | Final score | Before LCP | Final LCP | Before TBT | Final TBT |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Minimal mobile | 95 | 99 | 1.819s | 1.811s | 236.5ms | 94ms |
| Dark mobile | 85 | 99 | 2.803s | 1.811s | 434.5ms | 90.5ms |
| Minimal desktop | 100 | 100 | 0.397s | 0.390s | 5.5ms | 0ms |
| Dark desktop | 100 | 100 | 0.606s | 0.390s | 4ms | 0ms |

### Individual final runs

Values in each cell follow run order 1, 2, 3. All twelve runs scored 100 for Accessibility, Best Practices and SEO, with CLS 0.

| Configuration | Performance | LCP in ms | TBT in ms |
| --- | --- | --- | --- |
| Minimal mobile | 99 / 100 / 99 | 1814.15 / 1735.65 / 1810.78 | 94 / 23.5 / 122 |
| Dark mobile | 94 / 99 / 100 | 1822.35 / 1811.36 / 1809.34 | **278** / 90.5 / 33.5 |
| Minimal desktop | 100 / 100 / 100 | 411.70 / 389.86 / 388.36 | 35.5 / 0 / 0 |
| Dark desktop | 100 / 100 / 100 | 390.02 / 390.90 / 389.92 | 0 / 0 / 0 |

The first Dark mobile run exceeded the preferred 200ms TBT. Median JavaScript boot time fell from 888ms to 263ms on Dark mobile. Timing varies with local load.

The LCP element on Dark mobile was the requirements image under `#product`. Previously the server sent Minimal and hydration requested Dark. Separate unthrottled traces showed Dark discovery at 354ms before and 33ms after optimization. Theme replacement also incurred extra style and paint work. The server now chooses the initial image and React starts with that theme. The redundant image-load fade was removed. All twelve final network reports recorded one matching hero request. Dark mobile median transfer fell from 468,894 to 425,985 bytes.

## Reproduction

1. Follow [local setup](../README.md#run-locally). Run the test, lint, type-check and build commands. Start the production server and use a clean browser profile.
2. Set each theme with the UI. Reload, inspect initial HTML and filter the network panel for `requirements.webp`. Repeat with localStorage only, a second tab and a generated answer link. Compare the script nonce across fresh responses.
3. Use the viewport matrix above. Compare visible element rectangles and scroll widths, operate the menu and dialog by keyboard and exercise the walkthrough in both directions. Run axe on each of the three listed states in both themes.
4. Load **Bakery website**, create the answer link and return the first choice. Confirm the baseline. In isolated browser automation intercept the scope response for “Add Razorpay payments to the bakery website”. Bind the synthetic addition to the current baseline and message using the [scope contract](../src/lib/scopeContract.ts). Enter the fee and timing shown in the gallery, record simulated approval and compare both snapshots. Check downloads and restore in a separate profile.
5. For Lighthouse, preserve storage after setting the theme, clear the HTTP cache, and use the stated versions and default simulated presets. Run each configuration three times and take the middle value for each metric. Raw reports, traces, recordings, test profiles and harnesses stay outside this repository.

## Release checklist

- [x] Local tests, ESLint, TypeScript, production build and whitespace check
- [x] Responsive matrix, sampled accessibility checks and theme persistence
- [x] Local CSP, preference validation and public route isolation
- [x] Synthetic workspace regression, version integrity and export checks
- [x] Current screenshots, evidence reconciliation, documentation and link review
- [ ] Review the CI Node 20 setting against the installed Vitest engine requirement
- [ ] Confirm team AI disclosure and obtain the separate research report
- [ ] Reconcile the approved candidate with production through the release process
- [ ] Verify the deployed revision, public routes, headers and provider behaviour
- [ ] Review physical device, microphone, screen-reader, WhatsApp and rendered PDF coverage
- [ ] Obtain final submission sign-off
