# Round 3 engineering report

## R6 implementation and production release

**15 December 2026 · Team Cybertron** · [R6 release `eb41296`](https://github.com/Aman-2311/briefready-cybertron/commit/eb41296d36aa2722a94b27ead3fc69ac9d229e2d)

The production reconciliation at `2f9731a` aligned the repository on Node.js 24 LTS. The R6 application release follows that merge. GitHub Actions passed for both branches, and the project owner confirmed the deployment was **Ready**. The [verification record](R6_VERIFICATION.md) separates release evidence from local measurements.

### From conversation to review

[PasteBox](../src/components/PasteBox.tsx) keeps one editable request. Local document import replaces the draft with a preview, while screenshot extraction appends text. The dictation controls expose recognition language and listening state separately from the output language. The composer keeps the relevant privacy notices visible and preserves keyboard submission.

[AppShell](../src/components/AppShell.tsx) groups workspace navigation and uses the shared theme provider. Minimal and Dark share typography, action hierarchy and focus treatments with the landing page. Static artwork remains behind the workspace. Removing the animated petal canvas eliminates its continuous redraw loop. Project cards use the existing version label so working edits remain distinguishable from approved changes.

### Evidence and approval

The requirements view emphasizes quoted evidence. Clarification keeps the proposed interpretation beside the original reply. On narrow screens the reply table stacks, and long project titles wrap. Scope review separates previous and proposed values. Accepting an item for a proposal leaves the baseline intact. Recording explicit approval with evidence creates the next version.

In the synthetic Demo Cycles case, the website and repair booking started at ₹45,000. Razorpay added ₹10,000, bringing the revised total to ₹55,000. Delivery stayed on 15 February 2027 and the dashboard stayed excluded. Simulated approval created v2 while retaining v1. The [runtime gallery](R6_VERIFICATION.md#product-screenshots) shows each step in both themes.

### Verified outcomes

The local suite passed 294 tests in 26 files, including four new composer and layout regressions. Lint, type checking, production build and whitespace checks passed. Across 88 result-screen configurations, the final checks flagged no overflow or clipped controls. Twenty representative axe scans reported zero violations. Local Lighthouse medians were 100 in each category across both themes and device presets, with CLS 0.

These results cover the local production build. AI analysis and screenshot extraction were mocked, speech recognition was simulated, and live-provider behavior and production performance remain unverified. The scans do not establish WCAG certification.

---

The following entries preserve earlier milestones and their status at the time.

## R5 executive summary

**15 December 2026 · Team Cybertron · local candidate `80efc68`.** A fixed-price quote can become ambiguous when new requests arrive in the same chat as the original agreement. BriefReady helps a freelancer identify what the client said, ask about missing decisions and document what changed. R5 explains that workflow through a five-stage landing page and uses the same two themes in the workspace.

In the [captured bakery example](R5_VERIFICATION.md#product-screenshots), v1 covers a menu page and contact form. The follow-up adds Razorpay payments. The operator proposes INR 10,000 extra with no deadline change. Recording simulated approval creates v2 while v1 stays unchanged. The final brief still shows unresolved questions. Approval of this change does not settle unrelated decisions.

The current build passed 290 automated tests. Dark mobile median LCP fell from 2.803 to 1.811 seconds in local Lighthouse measurements. [R5 verification](R5_VERIFICATION.md) separates the measured results from outstanding production work. The R4 and earlier sections below are historical records.

## R5 architecture

The Next.js App Router serves the landing page, workspace and public answer form. The browser extracts supported document text, stores project records and creates exports. The three [server routes](../README.md#api-overview) handle initial analysis, incremental comparison and screenshot transcription. Gemini and Groq can process submitted text. Gemini handles screenshots. Deterministic checks supplement provider output, and initial analysis can fall back to rules.

1. **Audit.** The operator checks imported or typed text. The [verifier](../src/lib/verify.ts) locates proposed quotes and stores original text spans. It demotes unmatched claims to Missing and clears the unverified evidence. A matching quote establishes provenance, but the interpretation can still be wrong.
2. **Clarify.** Sent question snapshots preserve identifiers, numbering and option order. The client can open a compressed link and return a response manually. The operator reviews the mapping before applying it. Ambiguous references require selection of the sent set. A “Not sure” response leaves the question open.
3. **Agree.** The operator edits deliverables, budget, deadline and exclusions, then confirms a baseline for comparison. A freelancer baseline alone does not establish client consent.
4. **Compare.** The [scope workflow](../src/lib/scopeWorkflow.ts) checks the active project, version, baseline fingerprint and supporting evidence. An omitted requirement stays in scope. The freelancer can reject an item, request clarification or include it in a proposal. Explicit approval requires a source, date, evidence and confirmation. Recording it creates a new version. Prior snapshots remain available for comparison.
5. **Deliver.** The operator checks the current brief, outstanding decisions and reply evidence before exporting PDF or Markdown. JSON transfers saved projects between browser profiles. Restore checks records and preserves existing projects on ID conflicts. Manual edits to the working brief are distinct from recorded approval.

### User experience and performance

The landing page uses illustrative client messages, a local rule-based demo, a question ranker, a comparison slider and real product previews with simulated data. Manual walkthrough selection holds until the user restores scroll following. Short screens can scroll the menu, long inputs wrap and reduced motion disables sticky progression. The FAQ uses native disclosures.

The original Dark mobile hero was discovered only after hydration replaced the Minimal image. The server now chooses the initial theme using a validated preference cookie. React starts with the same value and reconciles browser storage. The hero retains its entrance animation without a second image-load fade. The [performance measurements](R5_VERIFICATION.md#performance) show earlier image discovery and lower median blocking time. The first visit with only a legacy local preference may still correct the theme during hydration.

### Privacy and security

The [request guard](../src/lib/apiGuard.ts) checks browser origin and applies per-instance limits. Body limits, schema validation, evidence checks and best-effort contact masking reduce risk. Images leave the browser without text masking. Browser speech processing may use a separate provider. The production [proxy](../src/proxy.ts) preserves per-request script nonces. Client-side Zod runs without dynamic compilation. Public answers ignore the application theme.

Anyone with access to the browser profile can read or alter records. Backups are unencrypted. Anyone with an answer link can read its questions. A manual approval entry cannot authenticate a signature. See the [historical S1 review](S1_SECURITY.md) for scope and residual risks.

## Research traceability

The [business hypothesis](../README.md#research-and-supporting-documentation) concerns whether small teams value a record tying a change to its cost and approval. The separate research report and original study sources were unavailable in the repository. The table traces project observations and engineering findings to implementation. It does not establish findings from external literature, customer demand or willingness to pay.

| Documented basis | Design response and source | Automated coverage | Browser evidence | Remaining limit |
| --- | --- | --- | --- | --- |
| [Original problem](../README.md#why-briefready) and [earlier quote example](project-summary.md) — a plausible extraction can lack support | [Verify exact wording](../src/lib/verify.ts) and expose missing evidence | [Fabricated and mixed-language quotes](../src/lib/__tests__/engine.test.ts) | [Audit](assets/r5/audit.webp) shows a sample record | The capture does not measure live extraction accuracy |
| Phase 1C.3 found that numbered replies can refer to an older question set | [Keep sent sets](../src/lib/workspaceStore.ts) and [review mappings](../src/components/RecordReplyPanel.tsx) | [Reply parsing](../src/lib/__tests__/replyParser.test.ts) | [Questions](assets/r5/clarify.webp) and [client view](assets/r5/questions.webp) | Short references can collide. The sender is unverified |
| F5.1 documented false changes when page lists differed in representation | [Compare snapshots](../src/lib/scopeVersioning.ts) separately from [follow-ups](../src/lib/scopeAnalysis.ts) | [Version comparisons](../src/lib/__tests__/scopeVersioning.test.ts) | [Version history](assets/r5/history.webp) illustrates an addition | The bakery run did not exercise page removal |
| Fixed-price team hypothesis and F5.2 approval review | [Separate proposal and recorded approval](../src/components/ScopeReview.tsx) | [Approval integrity](../src/lib/__tests__/scopeWorkflow.test.ts) | [Proposal](assets/r5/proposal.webp) and [v2 brief](assets/r5/finalbrief.webp) | Simulated consent cannot validate commercial demand |
| R5-F found a late Dark hero request and extra rendering work | [Server theme selection](../src/proxy.ts) and [preference reconciliation](../src/components/ThemeProvider.tsx) | [Theme tests](../src/lib/__tests__/themeStyles.test.ts) | [Three-run results](assets/r5/lighthouse.csv) | Local lab only. First-visit correction remains possible |

## R5 validation and next steps

Vitest covers deterministic behaviour and mocked provider paths. Isolated browser exercises check rendered interactions and stored data. Six axe scans reported zero violations. A separate pixel review found a 4.30:1 mobile label and confirmed 8.40:1 after correction. These checks do not establish full accessibility compliance. See the [evidence index and methods](R5_VERIFICATION.md#evidence-index).

Before submission, reconcile the candidate with production, verify the deployed revision and headers, and review live provider, physical device, screen-reader and PDF behaviour. Confirm team disclosures and obtain the final research sources before attributing external findings. Future evaluation should measure field performance and test the pricing hypothesis with intended users.

## R4 release candidate · 15 December 2026

The team reports a Ready protected preview for [round3-dev at fa49311](https://briefready-cybertron-git-round3-dev-amans-projects-e941c7b1.vercel.app/). [Production](https://briefready-cybertron.vercel.app/) remains separate. The [submission guide](../README.md) shows fresh local screenshots with synthetic data.

- Round 3 adds incremental scope proposals and approved versions, manual chat and document import, and multilingual text and speech workflows.
- F1–F5 repaired persistence, clarification and evidence handling, import and export behavior, proposal completeness, approval safety and brief presentation. F6 improved responsive layouts, contrast, keyboard focus and readability. The local F6 folders contain 49 before, 77 iteration and 136 after captures, totaling 262 with 49 matched pairs. The four-stage matrix covered 72 combinations.
- [S1](S1_SECURITY.md) hardened request boundaries, privacy masking, import limits and production headers. Both S1 npm audits had zero known findings. Selected local Chromium checks passed. S1 found no confirmed exposed configured keys or Critical or High issues. Local storage and approvals remain editable, and quotas remain per instance.
- R4 repeated the 270 tests across 23 files, lint, type checking, production build and whitespace checks successfully. CI selects Node 20 while the installed Vitest engine range excludes it. Review CI compatibility separately. No workflow change was made.

**External evidence supplied by the team.** SSL Labs graded the two tested preview endpoints A+ and A for TLS. Mozilla Observatory (B, 75/100) and SecurityHeaders.com (A) followed the protected redirect to Vercel login. Those scores and warnings describe the login destination and establish no BriefReady application-header result.

**Release boundary.** The owner removed the final independent live regression and remaining manual checks from active tasks without marking them passed. Deployed AI regression, physical microphone, complete rendered PDF review, WhatsApp transmission, Safari, Firefox, screen readers and production HTTP headers remain unverified. Reconcile the candidate with main, confirm the public deployment and rescan the actual application headers. Confirm team AI attribution and attach the separate research report only when finalized.

---

The records below describe earlier milestones. In particular, the independent 20-case baseline (3 passed, 6 partial, 1 failed, 10 blocked) and its additional partial snapshot check remain historical evidence. Earlier counts and task lists apply to their original milestones.

## F6 — Workspace readability and accessibility polish

Local changes on `round3-dev` at base `02793592e0374b0a6d1e7f6d86d6ed3cbf9f6e77`. Production screenshots confirmed that the wallpaper was visible behind scope requests, commercial fields, supporting text and project navigation. Opaque workspace surfaces now keep artwork at the edges. The update also covers typography, form controls, change comparisons, approval previews, the public routes and keyboard access to overlays. Storage, provider calls, approval eligibility and PDF content were unchanged.

**Automated checks.** 261 tests passed across 22 files, including the existing 260 and a drawer initial-focus regression. Lint, TypeScript, production build and Git whitespace checks passed. The existing Vite config-loader warning remains.

**Local browser checks.** Headless Chromium exercised all four stages at six widths in three themes using synthetic data and mocked analysis. Reviewed representative screenshots and corrected mobile search, landing navigation, reply labels and history selectors. Local evidence is outside the repository under `%TEMP%/BriefReady-F6/`. This does not establish full WCAG compliance or independent release verification.

### Audit and implementation

The document's transparent page token exposed the fixed theme canvas through inner controls. Glass card defaults, translucent status fills and Editorial overrides competed with semantic colors. Some headings and fee inputs had no backing. The workspace now scopes the page token to an opaque inset inside the content area, with solid themed surfaces, stronger muted text and borders, larger fields and consistent focus treatment. Artwork remains visible in surrounding gutters. Loading blocks background interaction while the splash is shown.

Requirements distinguishes categories and original evidence. Clarify uses clearer selected options and stacks reply comparisons on narrow screens. Changes separates prior and proposed values, records the freelancer's selection in text and places the exact client request in a document preview with its copy action. Only eligible requests reach the preview. Version selectors use short labels while timeline entries retain full labels. The Brief emphasizes existing budget and timeline values. Project filters, import controls, settings, landing navigation and public answer controls received scoped adjustments. Shared native modal focus handling covers the answer link, details drawer and footer dialogs.

### Chromium evidence

The local production build used isolated synthetic saved records, mocked initial analysis and mocked scope responses. No live provider calls were required. The four-stage matrix passed the navigation and horizontal overflow checks in Minimal, Editorial and Midnight Focus at 320, 360, 390, 768, 1024 and 1440 CSS pixels. This represents 72 stage/size/theme combinations. Representative contact sheets were inspected across all three themes and all widths. Individual pixels and every interaction in every combination were not reviewed. No console errors were observed in the instrumented workspace runs.

The first iteration exposed a squeezed project search, an overflowing history selector and clipped landing navigation. After correction the 320 px captures showed both selectors inside the history card, a full-width search field and both header actions. Long evidence, mixed scripts, long project names, pending and unresolved proposals, acceptance, rejection, pause, resume and recorded history were exercised. The mocked request was approved through the local form. History was rechecked at 320 and 1440. Empty workspace, splash, loading, initial results, projects, settings, import/export, privacy dialog, evidence drawer, answer link, landing and public answer routes received representative 320 and 1440 checks. The shared /welcome route, expanded guide, conflicting reply and TXT import were also checked at 320. Chromium returned successful download events for the two PDFs, Markdown and JSON backup. Rendered PDF layout and backup restoration were outside this visual check.

| Computed foreground against opaque surface | Minimal | Editorial | Midnight Focus |
| --- | ---: | ---: | ---: |
| Request preview | 13.50 | 12.56 | 12.97 |
| Pending status | 6.85 | 6.85 | 11.08 |
| Proposed value | 14.17 | 13.51 | 12.97 |
| Selected action | 5.20 | 9.69 | 5.93 |
| Primary action | 6.26 | 11.50 | 8.69 |
| Input placeholder | 6.64 | 6.43 | 9.25 |
| Input border against field | 4.04 | 3.89 | 5.73 |

Ratios are relative luminance comparisons to 1 using settled Chromium computed colors for representative elements. The original glass screenshots establish visual interference without a single stable background ratio. The checks do not certify all states or focus indicators.

Keyboard checks included stage arrows, Tab, drawer return, modal focus containment in both directions, skipped disabled controls, long-link fallback, repeated closing by Escape, backdrop and close button, and missing-trigger recovery. Chromium visual viewport scaling reached 2×. A separate 200% CSS zoom probe at 1024 px found no document overflow across the four stages. Desktop browser menu zoom, physical devices, Safari, Firefox, assistive technology, complete layout-shift measurement and exhaustive accessibility testing remain unverified.

Local screenshot folders are `before`, `iteration` and `after` under `%TEMP%/BriefReady-F6/`. Open `index.html` there to compare matching captures. These files are temporary, local and untracked.

## F5.4 — Final UX clarity and accessibility repairs

Local work on `round3-dev` at base `e89cf3e0af276475eff857b9767a39ba318227af`. The handoff reports that F5.1–F5.3 were committed, pushed and independently source-reviewed. F5.4 covers only LQA-04, LQA-05, LQA-10 and LQA-11. No dependency or persisted schema changes.

**Automated checks.** All 260 tests in 22 files passed, along with lint, TypeScript, production build and Git whitespace checks. Vitest retained its Vite config-loader warning. The suite includes server-rendered Brief markup, approval coverage across versions, PDF commands and focus controller tests with DOM doubles.

**Local browser verification.** Headless Chromium ran the production build on localhost with isolated synthetic saved projects. Checked clarification and approval states, historical warning behavior, modal focus and dismissal, long-link fallback, preview and header layout in all three themes. The clipboard was mocked. Independent release QA, real-device and assistive technology checks remain pending.

### LQA-04 and LQA-05

The Brief previously used an empty clarification list to say there were no client decisions. It now names clarification replies and shows recorded approval versions separately. Copy, Markdown and PDF clarification headings agree. The agreed PDF separates approval evidence from replies and retains the older general agreement input. A page list updated from recorded page-removal evidence stays in the website deliverable without appearing as an extra clarification. Revision deduplication remains covered.

The comparison previously treated every expansion as pending. Historical coverage now checks project identity, a confirmed baseline, consecutive saved version references, a unique recorded approval with request and evidence, and accepted work. Each expansion must match the accepted value, prior value and exclusion reversal for that step. For longer comparisons every intermediate version and approval must exist and expansion must be traceable. A mismatch retains the warning. The underlying diff, counts, expansion flags and pending proposal warnings are unchanged. This checks consistency of local records and cannot authenticate a client signature.

Chromium checked a baseline alone, a recorded v2 approval without replies, an approval plus a clarification, and a snapshot labeled as approved without a corresponding record. Vitest additionally covered missing intermediate approvals, rejected work, unrelated projects, empty evidence and the F5.1 website reduction.

### LQA-10

The former portal handled Escape only. The portal now opens a native modal dialog, which makes background content inert. Focus enters Close. The Tab handler queries currently enabled visible buttons and links on each keypress. Cleanup closes the dialog, removes the handler and returns focus to the trigger or the selected workspace tab.

Chromium checked forward and reverse wrapping, background focus prevention, Escape, close button and backdrop dismissal over repeated openings. Both ordinary and overlong questions were tested. The long link disabled Copy link, enabled the WhatsApp alternative and scrolled internally at 360 × 520. Removing the trigger restored focus to Clarify. A saved question snapshot remained after reopening. The mocked copy payload matched the preview URL and the actual preview opened with the fixture question. No WhatsApp message was sent.

### LQA-11

The project heading previously sat directly over theme artwork. Only this heading receives an opaque theme-specific backing, a mobile action row, 44 px minimum button heights and a 3 px focus outline. Chromium checked dark, editorial and minimal at 360 × 800, 390 × 844 and 1440 × 900 CSS pixels. Header content fit without horizontal document overflow. At 390 × 844 in Midnight Focus both buttons measured 166 × 44. Computed foreground and opaque background colors gave contrast ratios of 12.74:1 for saved status and 15.89:1 for New project and its focus outline. These measurements cover the tested states only.

### Remaining release checks

Check keyboard behavior in Safari and Firefox, screen-reader announcements, physical-device touch interaction, zoom, system clipboard permissions, real project restore and downloaded PDF layout. Run independent end-to-end release regression. The browser fixtures do not establish WCAG compliance or verify live providers.

## F5.3 — Confirmed brief completeness and multilingual presentation

Local changes on `round3-dev` at base `58a8d8b114f038a9fa90201190ed99f1a8823ccc`. F5.1 and F5.2 were committed, pushed and independently source-reviewed according to the handoff. Live regression remains pending.

LQA-02 adds confirmed revision limits to the Brief, copy, Markdown and both PDF models. LQA-07 uses shared English presentation for verified budget amounts and common online payment exclusions. A first-version restriction remains limited to V1. No stored field, migration, dependency or provider call was added.

Automated checks passed with 251 tests across 22 files, lint, TypeScript, the production build and Git whitespace checks. Vitest retained its Vite config-loader warning. Tests inspect PDF data and drawing commands. Browser interactions, live extraction and rendered PDF correctness remain unverified.

### LQA-02

The audit and scope baseline could retain a revision constraint while the editable draft had no place for it. The shared presentation reads current confirmed audit evidence, accepted scope changes and recorded replies. A confirmed “Include two revision rounds.” appears under Confirmed Scope Terms. A corresponding client decision appears once with its source attribution. An approved change to “3 revisions” supersedes the old displayed limit while keeping previous replies, approval evidence and snapshots. Missing, unclear or conflicting limits are withheld. Revision limits stay separate from deliverables, fees and exclusions.

Other constraint-only evidence, such as payment schedules or deposits, can also lack a dedicated Brief field. These have no general commercial agreement model here. They remain outside this repair.

### LQA-07

The draft and exclusions previously passed source sentences directly to the editor and exports. The new presentation checks the saved output language and whether fields still match their generated values. In English the Hindi, Marathi and Hinglish fixtures show ₹45,000 and “No online payments in V1”. PDF currency sanitization uses INR 45,000. The agreed PDF keeps original evidence separate from its budget metadata. Unsupported wording, manual edits and other output languages retain their values.

Short payment quotes can recover an exact first-version sentence during initial verification using its original offsets. Presentation never writes translations into the stored evidence. Scope reversal recognizes the original qualified exclusion and distinguishes an explicit V2 request from V1. No external translation is used.

### Live verification still required

Repeat the Kothrud audit, confirm a baseline, approve a revision change, reload and compare current and historical values. Check all three multilingual fixtures in English and a non-English output, edit the budget and exclusions, and approve a payment reversal. Compare the visible Brief with the clipboard and downloaded Markdown. Open both PDFs to inspect section layout, page breaks, INR amounts, evidence and non-Latin warnings. Run the outstanding F5.1 and F5.2 browser regressions separately.

## F5.2 — Scope proposal completeness and approval safety

Local work on `round3-dev` at base `88cb517f7479942371eb3a70e31c316452e511fe`. LQA-08 covers combined Razorpay and total-budget reconciliation, unresolved evidence and approval gating. LQA-09 separates the active review from saved proposals. No new dependency, provider call, storage field or backup migration.

The independent baseline browser QA report was received. Numbered cases had 3 passes, 6 partial passes, 1 failure and 10 blocked cases. Historical snapshot verification was an additional partial pass. This baseline does not verify F5.1 or F5.2.

Local automated verification passed with 230 tests across 22 files, lint, TypeScript, production build and Git whitespace checks. Vitest retained the Vite config-loader warning. The tests include F5.1 website version history. No live provider or browser verification was performed for F5.2.

### Findings and behavior

The route passes guarded input to a single extraction workflow. Provider omissions and candidates discarded during evidence checks previously left only a general warning. Exact combined Razorpay additions and currency-denominated budget totals now pass through the same evidence verifier before grouping. Payment exclusion reversals, preserved deadlines and conflicting targets remain subject to existing reconciliation. The original live provider output was unavailable.

The workflow derives missing instructions from the saved message and evidence on each check. An advisory warning alone permits approval. Missing material requires clarification and a new complete analysis. Unclear entries can be rejected explicitly. Pending clarification blocks both request text and direct approval. Accepted changes apply to the next version and rejected ones appear separately in the request. Existing approval records are preserved.

Previously the first stored proposal remained actionable after unsuccessful analysis. A new message or analysis now suspends it. A successful save activates the reviewed proposal. Failures leave history paused. Refresh and project remount start paused, while workspace tab changes preserve the mounted review. Resume shows the source and validates identity, version, fingerprint and evidence. Obsolete async completions are discarded. Backup restore retains decisions without restoring actionability.

### Remaining live checks

Repeat Kothrud analysis with the live provider, inspect the exact request and verify V2 and V3. Exercise rejection, clarification, contradictory instructions and omitted work. Test timeouts, empty responses, storage failures, delayed responses across project changes, tab switches, refresh, clipboard, explicit resume and stale baseline rejection. Clause matching is conservative and cannot establish semantic completeness for arbitrary phrasing or languages.

## F5.1 — Scope integrity and historical comparison repair

The F5.1 changes were initially prepared locally on `round3-dev`, based on requested HEAD `4577fbd` (full HEAD `4577fbdb1e63056327b086f735be2ac2c5d72065`). At inspection the branch was one commit ahead of `origin/round3-dev`. No staging, commit, push, merge, or deployment was performed.

- **Root causes.** Brief generation rendered a verified website page count and its separate generic `Specific pages` item as independent deliverables. Scope approval changed the current deliverable list without refreshing a still-generated summary, and left the current generic page-list audit answer stale. Historical snapshot comparison matched normalized labels and generic token similarity; a written count and a numeric count with a page list did not match, so a page reduction could appear as an add/remove pair and trigger a false creep warning.
- **Implementation.** `buildBriefDraft()` now combines a single count-qualified website and one exact-count verified `Specific pages` list into one website deliverable containing the client-provided page names. It preserves separate WhatsApp booking, Razorpay and other features; ambiguous or multi-website cases remain separate. When approving a verified page removal, the current `Specific pages` answer is updated only when its original list exactly matches the page rows and differs by that one approved removal. Its audit item ID and original quote/offsets remain; the approval date and reply evidence are recorded, and the source field is updated only when the approval source matches the existing source enum. Existing snapshots are copied unchanged. A generated summary is refreshed from the effective deliverable count only when it still matches the prior generated summary; manual summary edits and current open questions remain intact. Standard text exports and the standard PDF read that saved current brief. The Agreed PDF continues to present approval evidence and does not contain a separate overview summary.
- **Narrow version matching.** Version comparison pairs written/numeric page-count descriptions as one modified website deliverable only when each complete snapshot has exactly one count-qualified website and the normalized site identity matches. Page-list audit changes are suppressed only when they are specifically labeled `Specific pages` and their old/new verified list lengths agree with the modified website counts. Page-count increases remain scope creep; reductions do not. Unrelated named sites remain add/remove changes. The generic similarity threshold and stored historical snapshots were not changed.
- **Regression results.** The Kothrud Cycles fixture records V1 as `Five-page website (Home, Bikes, Repairs, About, Contact)` plus WhatsApp repair booking (2 deliverables). V2 adds Razorpay payments and raises the budget to INR 55,000; the generated overview reports 3 deliverables, and V1 remains unchanged. V3 removes Bikes and records `4-page website (Home, Repairs, About, Contact)`, retaining WhatsApp and Razorpay. The current page-list answer reflects the approved list while its original quote remains intact. V2→V3 compares as 0 additions, 0 removals and 1 modified deliverable, with no scope-creep warning. Tests also cover ambiguous multiple-site input, manual summary preservation, copy/Markdown text, standard PDF overview and the existing approval/history flows.
- **Verification.** `npm test` passed 217 tests across 22 files. `npm run lint`, `npx tsc --noEmit`, `npm run build` and `git diff --check` passed. Vitest emitted the existing Vite config-loader compatibility warning. Build completed on Next.js 16.5.1 and listed `/api/scope-analysis` as a dynamic route.
- **Limits and QA state.** Automated tests exercise deterministic scope fixtures, persisted project/snapshot state and export document data. No browser was used in this F5.1 implementation run; the tests do not establish live rendering or user interaction correctness. See F5.2 for the subsequent baseline QA report. The matcher intentionally handles a single unambiguous website with a written or numeric two-to-ten page count; unclear or larger page-count cases do not receive this special match.

## D1 documentation preparation and release status (historical baseline)

The earlier documentation-only D1 update was prepared on `round3-dev` at HEAD `66a761792e3c7d42d2cc7d11f20dd40485e75ba7`. The verified F4.3 implementation commit is `66a761792e3c7d42d2cc7d11f20dd40485e75ba7` (`fix: improve export feedback validation and accessibility`). The current F5.1 working-tree state is recorded above.

- **Automated verification:** F4.3's implementation record reports 212 passing tests across 22 files, plus passing lint, TypeScript, production build, and `git diff --check`. Those historical results are preserved below; this documentation-only task did not rerun application checks.
- **Independent source review:** F4.1 and F4.2 were reported as independently source-reviewed in the QA handoff. No independent-source-review result for F4.3 is recorded here.
- **Live browser QA:** See F5.2 for the subsequent baseline QA report. The earlier F4.3 implementation verification did not run a browser session.
- **Release status:** Reconciliation of `round3-dev` with `main`, a production deployment, and post-deployment verification remain outstanding. The production URL in the README is distinct from the development preview; the preview URL was not available in the repository documentation and is not guessed here.
- **Screenshots:** `docs/assets/screenshot-home.png`, `screenshot-home-dark.png`, `screenshot-review.png`, and `screenshot-review-dark.png` are retained. They show the older navigation and theme controls, including the obsolete “Zero-Storage Verified” badge, and are not current Round 3 workflow captures. No replacement screenshots were fabricated.

The README also separates runtime AI from development assistance and flags disclosure completeness for team confirmation.

## QA repair batch F4.3 - BUG-13

Implemented on `round3-dev` in commit `66a761792e3c7d42d2cc7d11f20dd40485e75ba7`.

- **Theme descriptions.** Updated only the `THEME_CARDS` descriptions and swatches to match Editorial's ivory, cool blue and navy palette; Minimal's cream, peach and terracotta palette; and Midnight Focus's warm charcoal and orange palette. Theme IDs, theme variables, artwork and stored preferences are unchanged.
- **Request validation.** Split request-validation feedback from operational errors. Editing the request clears only the stale validation message; text input, dictation, imports, sample requests, saved requests and revised requests use the same clearing path. Submission validation and over-limit guidance remain; active validation alerts now have IDs referenced by the request field. Server/network and upload/storage notices remain separate.
- **Export feedback and Markdown downloads.** All PDF, Agreed PDF and Markdown actions use a shared feedback helper. Each reports an action-specific "download requested" message through a live region; thrown export errors use an alert and never report success. A single owned timer replaces any earlier feedback timer and is cleared on workspace unmount. Markdown retains the blob URL for one second after clicking, then revokes it; its temporary anchor is removed immediately after the click. Existing exported document content and evidence arguments are unchanged.
- **Form labels.** Record-reply source, date, reply text, question-set verification, repeated answer selectors and note checkboxes now have stable unique IDs and accessible label associations. Scope-review message, fee, deadline impact and approval fields also have explicit associations. The client answer page and scope-version selectors already provided their own associations/names and were left intact.
- **Files and tests.** Updated `src/app/workspace/page.tsx`, `src/components/PasteBox.tsx`, `src/components/RecordReplyPanel.tsx`, `src/components/ScopeReview.tsx`, and `src/components/SettingsAndIntegrations.tsx`. Added `src/lib/exportFeedback.ts`, `src/lib/__tests__/exportFeedback.test.ts`, and `src/lib/__tests__/f43Usability.test.ts`. Updated the README test count and both Round 3 documents. Ten targeted tests cover theme palette contracts, validation clearing and control association, export success/failure, timer ownership/cleanup, and delayed URL revocation with anchor cleanup.
- **Verification.** `npm test` passed 212 tests across 22 files. `npm run lint`, `npx tsc --noEmit`, `npm run build` and `git diff --check` passed. Vitest emitted its existing Vite config-loader compatibility warning.
- **Limits and manual browser checks.** At implementation verification time, no browser session was run. The automated tests check source wiring and use mocked timers/DOM download elements; they do not establish actual theme rendering, screen-reader announcements, native download prompts, or browser URL lifetime. See F5.2 for the subsequent baseline QA report. Manually verify the three theme cards against their rendered backdrops; submit an invalid request then correct it by typing, paste, dictation and replacement while confirming operational errors remain; keyboard through reply and scope-approval forms; and trigger each export in a browser to inspect live feedback and actual downloads. Successful messages describe a download request, not saved-file persistence.

## QA repair batch F4.2 — BUG-08

Implemented on `round3-dev` at `500249a` (the cleanup descendant of F4.1). `/workspace` previously depended on a module-memory flag granted by landing-page click handlers. A reload resets that flag, so the workspace page redirected to `/`. The workspace also loaded the saved collection without restoring the active record.

- Removed the module-memory route gate and its landing CTA handlers; the existing `/workspace` links remain unchanged and the route renders directly.
- Added `briefready_active_project_id_v1` as a separate browser-storage key. The workspace sets it after a successful canonical project save/create and when opening a validated saved project. A failed project write cannot set it; active-pointer storage errors are contained.
- Hydration resolves the stored ID only against `loadSavedBriefs` validated records. It restores the complete saved record, original request text and its output language, keeping the Requirements tab default. Missing IDs leave the workbench empty; malformed or stale pointers are safely cleared. Hydration reads the saved record without running analysis, generating snapshots or rewriting project history.
- Starting a new blank request clears the pointer. Deleting the active record or clearing all records clears it in storage helpers; deleting an unrelated record preserves it. The pointer does not change the project or backup schemas.
- Added regression tests for activation/restoration, project switching, pointer clearing, active versus unrelated deletion, absent/invalid/stale IDs, unavailable storage, failed saves and approved V2 restoration. The approved-project test compares the original V1 snapshot and backup before and after resolution to confirm no record or snapshot duplication.
- **Verification.** `npm test` passed 202 tests across 20 files. `npm run lint`, `npx tsc --noEmit`, `npm run build` and `git diff --check` passed. The existing Vite config-loader compatibility warning appeared during Vitest.
- **Limits.** The browser automation helper failed to initialize (native pipe unavailable), so direct navigation, refresh restoration and route transitions were not browser-verified. The automated tests cover storage resolution and state invariants, not the rendered client workflow.

## QA repair batch F4.1 — BUG-07

Started on `round3-dev` at `014ba0b`. In Midnight Focus (`data-theme="dark"`), `--color-page` is intentionally transparent and the decorative `ThemeBackdrop` is fixed to the viewport. The document canvas could therefore show its default white background beyond the backdrop during long-page rendering.

- Added a solid dark `background-color` (`#14110f`, matching the existing dark backdrop's bottom tone) to the body under the dark theme selector. This gives the document canvas a theme-matched fallback independent of the fixed decorative layer. Existing `--color-page` tokens remain transparent; gradients, glass effects, animation and component colors are unchanged.
- Added workspace unmount cleanup for the root `data-theme` attribute. Theme selectors therefore stop matching after leaving the workspace and do not carry over to the landing or client answer routes.
- Added source-contract regression tests for the dark-only body background, unchanged transparent token and workspace theme cleanup.
- **Verification.** `npm test` passed 194 tests across 19 files. `npm run lint`, `npx tsc --noEmit`, `npm run build` and `git diff --check` passed. Vitest emitted its existing Vite config-loader compatibility warning.
- **Limits.** No browser rendering or full-page screenshot verification was performed. The CSS source test checks declarations and cleanup wiring; it does not establish the rendered background or route-transition appearance in a browser.

## QA repair batch F3

Started on `round3-dev` at `d28b5af`. The work repairs BUG-09 through BUG-12 using the existing project record and decision model.

- **BUG-09 — Brief completeness.** Confirmed context now uses its original evidence or answer rather than a generic audit label. The Brief lists every missing or unclear requirement. Canonical `project.decisions` appear in a separate **Confirmed Client Decisions** section in the Brief UI, copy, standard PDF, agreed PDF and Markdown. Legacy reply-confirmed audit items remain available as a fallback and are omitted when their linked canonical decision is already represented. Decisions stay separate from deliverables; agreed PDF scope approvals remain in their own approval section. No saved manual brief is rewritten.
- **BUG-10 — Uncertainty options.** New WhatsApp and answer-link question sets collapse equivalent options beginning with “Not sure” to one final `Not sure`. Answer-link decoding does not normalize historical payloads, preserving their option indices and mappings. Existing saved sent-question snapshots are not modified.
- **BUG-11 — Reply notes.** Reply note appending skips exact repeated text while preserving existing manual notes and distinct notes. A reply with no new answers or notes returns the same project and causes no write. Successfully applied note selections are cleared; failed saves retain them for retry.
- **BUG-12 — Reply evidence.** Confirmed-by-reply review cards use keyboard-accessible buttons even when original offsets are null. Selecting one opens the existing item drawer, which shows the saved answer, actual reply quote when captured, source and date. It does not highlight text in the original request when no valid offsets exist.
- **Files and tests.** Updated brief generation/editor, workspace reply and export paths, question normalization, persistence helpers, reply review cards and PDF export. Added regressions for confirmed context, all unresolved items, decision exports/classification, uncertainty normalization with historical mapping preservation, idempotent/distinct notes, persistence of reply evidence and null-offset card access.
- **Verification.** `npm test` passed 192 tests across 18 files, including the existing F1/F2, scope approval, backup and persistence coverage. `npm run lint`, `npx tsc --noEmit`, `npm run build` and `git diff --check` passed. Vitest emitted its existing Vite config-loader compatibility warning. Git reported a line-ending conversion warning for the new answer-link test.
- **Limits.** Browser interaction, keyboard use with assistive technology, localStorage in a real browser, live providers and downloaded PDF appearance were not manually tested. Existing drafts are not bulk regenerated. Standard PDF Unicode font support retains its existing limitation for complex scripts.

## QA repair batch F2

Started on round3-dev at 5ec0cca. Regression fixtures replay the incorrect Gemini area values reported by browser QA. They use mocked provider responses and exercise the real analysis, review, approval, snapshot and storage functions.

- **BUG-02 and BUG-04** Gemini returned Razorpay online payments in V1 as a generic requirement. Shared evidence rules recognize implementation requests before grouping, preserve identifiable preferences as requirements and route uncertain classifications to clarification. Approved work enters the brief, checklist, audit and V2. Audit labels describe the work or project field. Tests verify a single payment addition and a single budget modification from INR 45,000 to INR 55,000, with 15 February 2027 unchanged. Matching English, Hinglish, Hindi and Marathi payment exclusions are lifted only on approval.
- **BUG-05** A counted website can expose individual page references in its fingerprinted baseline. Page lists come from the original request, recorded answers or the current explicit website list. AI notes provide no authority. A verified Bikes removal updates the parent to a four-page website listing Home, Repairs, About and Contact. The initial decision and prior snapshot survive. The revised list takes precedence in subsequent analysis. A missing or inconsistent list produces a clarification for the tested removal wording. A forged whole-site removal fails validation.
- **BUG-06** Keeping the payment exclusion while requesting Stripe produces an unclear change. The UI disables acceptance. Review and approval independently check the message, including when the stored change or unchanged array has been altered.
- **Files** Added src/lib/scopeEvidence.ts. Updated src/lib/scopeAnalysis.ts, src/lib/scopeWorkflow.ts, src/lib/scopeVersioning.ts, src/components/ScopeReview.tsx, src/lib/__tests__/scopeWorkflow.test.ts and both Round 3 reports. Existing project and backup schemas are unchanged. No approved history is rewritten. Pending proposals with changed baseline fingerprints need fresh analysis.
- **Verification** npm test passed 181 tests across 17 files, including nine new cases. npm run lint, npx tsc --noEmit, npm run build and git diff --check passed. Git gave line-ending warnings and Vite warned about future config loading.
- **Limits** Component handling is conservative and specific to one counted website with a recognizable page list and explicit English removal wording. Multiple edits targeting the same parent can require separate reviews. Other component types and unfamiliar multilingual expressions may need clarification. Live Gemini, interactive review controls and browser persistence were not retested in this batch.

## QA repair batch F1

Started on round3-dev at 6ec83be. Replayed the browser QA failure with Gemini-shaped candidates through quote verification, gap analysis and brief generation. These tests use fixed provider output. No live Gemini call or browser session was run for F1.

- **BUG-01** The first date candidate could put “Budget is ₹45,000” in Timeline and suppress the real deadline. Both checklist coverage and brief generation now check the evidence. The fixture retains the budget and 15 February 2027 even when the provider omits the explicitly anchored deadline. Product prices and meeting dates do not resolve those fields. Conflicting values require review. Confirmed answers take precedence over extracted values. Budget and timeline are editable through the existing project save path. Tests cover reopening after edits and subsequent audit changes.
- **BUG-03** Positive feature labels could turn negative payment requests into deliverables. The four English, Hinglish, Hindi and Marathi examples now retain the original exclusion text in the project and scope baseline. For recognized short feature quotes the verifier's source offsets allow recovery of adjacent negation. Mixed requests can require clarification. The agreed PDF omits exclusions from its confirmed evidence list and retains the separate exclusion section. Standard PDF, copy and Markdown use the edited project fields.
- **Files** Updated workspace/page.tsx, BriefEditor.tsx, brief.ts, exclusions.ts, gaps.ts, llm.ts and workspaceStore.ts. Added briefFields.ts and qaBrief.test.ts. Scope approval and incremental reconciliation remain unchanged for F2.
- **Verification** npm test passed 172 tests across 17 files, including 17 new cases and the existing scope workflow suite. An initial rule-only failure for “Launch the website by 15 February 2027” was fixed and retested. npm run lint, npx tsc --noEmit, npm run build and git diff --check passed. Vite emitted its existing future config-loader warning.
- **Limits** Cue and negation rules cover specific phrases. Unusual date formats, ambiguous amounts, repeated fragments and unsupported language variants still need human review. Equivalent values written differently may trigger review. Existing saved drafts are not bulk rewritten. Browser editing, live provider behavior and multilingual PDF glyph rendering were not verified in this pass.

## Security and reliability hardening

- All three POST routes check media type and count streamed bytes before parsing. Analysis allows 32 KiB, scope requests 256 KiB and screenshots 5 MiB plus 16 KiB multipart overhead. Uploads have a five-second read deadline. The 30-second route budgets allow one 11-second Gemini and one 9-second Groq attempt for text, or one 20-second Gemini Vision attempt. SDK retries are disabled. Application logs omit raw provider errors. Hosting and provider logs were outside this review.
- Screenshot MIME must match PNG, JPEG or WebP signatures. Signature checks do not fully decode images. Incomplete provider responses and previews over 100,000 characters are rejected. Complete text stays editable above the 5,000-character analysis limit. Slow uploads may need a smaller image.
- The in-memory limiter caps keys at 500 and rejects new identities at capacity until expiry. This can affect legitimate traffic. Limits are per instance and depend on trustworthy proxy headers. Currency-aware masking remains best-effort. Screenshots bypass masking and speech may use browser services. Backups contain unencrypted local data.
- JSON quoting and untrusted-data instructions reduce instruction confusion. Recognizable override attempts in follow-ups require review. Contiguous quote matching prevents skipped negations but can miss punctuation variants. Matching evidence does not guarantee correct interpretation. Existing scope checks revalidate baseline, evidence and explicit recorded approval. Manual records do not authenticate clients. Link length, canonical compression, decoded size and duplicate question numbers are checked. The reference checksum is not authentication.
- Navigation and unmount invalidate analysis ownership. Late results cannot clear newer loading states. Screenshot callbacks check ownership. Failed settings and contact writes surface errors. Clipboard and export errors are handled. A download request cannot establish disk persistence.
- Files changed include the three API routes, workspace and answer pages, AnswerLinkModal, BriefEditor, FooterModals, PasteBox, QuestionList, SettingsAndIntegrations, WorkspacePages, requestBody, latestRequest, guard, llm, verify, scopeAnalysis, answerLink, fileImport, workspaceStore, hardening and scopeAnalysis tests, README and both Round 3 reports.
- The tracked tree and reachable history scan found no matching Google or Groq key patterns or private key markers. Root environment history contained only .env.example with placeholder keys. Git ignores .env.local. Pattern checks cannot exclude other credentials. No history or credential changes were made.
- npm audit reported zero known vulnerabilities. npm test passed 155 tests in 16 files. npm run lint, npx tsc --noEmit, npm run build and git diff --check passed. Vite warned about future native configuration loading. Regression tests use synthetic requests, a signature fixture, mocked AI and controlled promises. Live provider latency, deployed limits, browser switching, clipboard permissions and download completion were not tested.

## Project-centric workspace

The same four navigation items serve desktop and mobile. Projects includes search and a collapsed contact list. Settings retains saved preferences and replaces the floating tour with an inline guide. The workspace no longer presents a subscription, sample profile or zero-storage guarantee.

The active project owns four keyboard-navigable tabs. Switching tabs keeps their panels mounted to retain in-progress edits. Switching project IDs remounts the panels. Requirements pairs the source request with audit evidence. Clarify keeps question sharing, snapshots and reply recording together. Changes contains scope review, explicit client approval, history and the optional two-message comparison. Brief groups editing with copy, standard PDF, agreed PDF and Markdown actions. The header uses the existing version label and persistence result. No storage migration, provider change or dependency was needed.

### Changed files

- `src/app/workspace/page.tsx`, `src/app/globals.css` and `README.md`
- In `src/components/`, updated `AppShell.tsx`, `WorkspacePages.tsx`, `WorkspaceLoader.tsx`, `SettingsAndIntegrations.tsx`, `SpotlightTour.tsx`, `FooterModals.tsx`, `PasteBox.tsx`, `ScopeReview.tsx`, `ScopeVersionPanel.tsx` and `BriefEditor.tsx`
- `docs/ROUND3_PROGRESS.md` and `docs/ROUND3_REPORT.md`

### Verification and limits

- `npm test` passed all 146 tests in 15 files. Vite warned about future native config loading. The existing suite does not exercise the new tab layout in a browser.
- `npm run lint`, `npx tsc --noEmit`, `npm run build` and `git diff --check` passed. Git reported a line-ending warning for ScopeReview.
- The browser access host was unavailable. Desktop and mobile layout, keyboard focus, theme rendering, evidence selection, recording, imports, sharing and replies, approval, project reopening, backup restoration and document downloads were not interactively verified in this pass.

## Canonical project backup and restoration

### Decisions and changed files

- `src/lib/workspaceStore.ts` owns backup and restore. Version 2 JSON contains a `version` number and a `projects` array of validated canonical records. Derived UI counters are recalculated. The file includes original and current analysis, editor fields, answers, sent question sets, decisions, completion flags, exclusions, notes, confirmed baseline, proposals, approval evidence and scope history.
- The 10 MiB limit applies to UTF-8 backup files. The importer checks the version, required fields, snapshot alignment, question numbering, project and change references, decisions and approval versions before writing. Invalid records or conflicting duplicate IDs within a file abort the batch. Identical duplicates are skipped. Existing same-ID conflicts keep the local record. New records are written together once. No-op restores do not write.
- Version 1 exports can supply a complete canonical record or a validated analysis in `briefData` matching the original request. For analysis-only exports, the available analysis initializes both analysis fields, the legacy timestamp supplies creation and save time, and editor-only fields use empty defaults. Missing decisions, history and approvals cannot be recovered. Unsupported legacy rows are reported by position. The disconnected `savedProjects` storage key remains untouched.
- `src/components/SettingsAndIntegrations.tsx` replaces the legacy controls with canonical download, restore, summary and a sensitive-data warning. `src/app/workspace/page.tsx` refreshes saved and active records and checks the previous saved state on editor writes. Restoration is unavailable while analysis or unsaved changes are pending. `src/components/WorkspacePages.tsx` shares confirmed deletion with Settings. Failed deletions leave the UI intact. Existing PDF and Markdown handlers are unchanged.
- `README.md`, `docs/ROUND3_PROGRESS.md` and `docs/ROUND3_REPORT.md` document storage, privacy and restoration behavior.

### Verification and limitations

`src/lib/__tests__/projectBackup.test.ts` covers additions, isolation, duplicate and conflicting IDs, one-write restoration, rejected files, excessive size, legacy recovery, quota failure and deletion failure. `src/lib/__tests__/scopeWorkflow.test.ts` round-trips a reviewed and approved V2 project through separate stores, compares the entire record and serialized backup, and rejects inconsistent or missing approval history.

`npm test` passed 146 tests in 15 files, including six new backup cases. `npm run lint`, `npx tsc --noEmit`, `npm run build` and `git diff --check` passed. Vite warned about future native configuration loading. Git warned about line-ending conversion for the scope workflow test.

Tests used in-memory storage and mocked scope provider output. Browser downloads, picker interactions, confirmation dialogs and actual browser quotas were not manually tested. JSON is unencrypted and unauthenticated. Structural validation cannot verify client identity or prove evidence authenticity. Contacts, settings, themes and unsaved changes are outside project backups. Browser storage capacity may be below the file limit. Concurrent tabs do not share a transaction lock.

## Multilingual voice input and transcript language suggestions

### Changes and decisions

- `src/lib/voiceInput.ts` handles idle, starting, listening, stopping and error transitions for standard and prefixed browser recognition. It consumes each finalized result index once per session, allowing deliberately repeated words. Stop accepts remaining final results until the end event. Disposal invalidates callbacks before aborting. Startup and stop time out after 20 and five seconds respectively.
- `src/components/useVoiceInput.ts` keeps manual edits and recognition callbacks synchronized, updates the editable draft and disposes the controller when the input unmounts. `src/components/PasteBox.tsx` exposes accessible controls and status, locks locale changes during a session and prevents overlapping imports or analysis. `src/components/useDocumentImport.ts` exposes the existing synchronous import lock.
- `src/app/workspace/page.tsx` gives new drafts a fresh input instance and shows the existing analysis language when available. `src/app/api/analyze/route.ts` reports uncertainty for missing language output. Rule-only results are marked unverified. No schema migration is required.
- `README.md`, `src/components/SettingsAndIntegrations.tsx` and `src/components/FooterModals.tsx` explain browser-provider audio processing, browser availability and transcript handling. BriefReady does not directly store audio recordings. Explicitly submitted text can reach configured analysis providers and local saved history.
- `src/lib/__tests__/voiceInput.test.ts` covers mocked recognition and local suggestions. This update also changes `docs/ROUND3_PROGRESS.md` and `docs/ROUND3_REPORT.md`.

### Verification

`npm test` passed 140 tests across 14 files. Twelve mocked recognition cases cover repeated sessions, duplicate events, interim results, late callbacks, simulated project disposal, manual edits, locale changes, unsupported browsers, permission and device failures, network and speech errors, unexpected termination, timeouts and transcript bounds. Six text examples cover English, Hinglish, Hindi, Marathi and uncertainty. `npm run lint`, `npx tsc --noEmit`, `npm run build` and `git diff --check` passed. Vite warned about future configuration loading and Git reported line-ending conversion for the document hook.

### Limitations

No real microphone, browser permission dialog, screen reader, browser navigation or provider accuracy tests were performed. Recognition availability depends on the browser, device and speech service. Locale selection guides transcription. Local suggestions check words in the most recent 1,500 characters of finalized session text and may miss short, transliterated or mixed phrases. Unfinalized speech can be lost when exiting. A segment that would exceed 100,000 draft characters stops recognition with a warning and must be repeated after editing. The analysis limit remains 5,000 characters. No new dependencies, keys or audio backend were added.

## PDF chat import and unified document extraction

### Implementation and dependencies

- `package.json` and `package-lock.json` pin `pdfjs-dist` 6.5.438. The installed package supports the workspace Node 26.14.0 runtime. Checked its README, worker options and [Mozilla usage example](https://mozilla.github.io/pdf.js/examples/). The legacy build supports a wider range of browser JavaScript features. The browser loads the parser only when a PDF is selected. Turbopack emits the matching module worker from the same package as a local hashed asset. No runtime CDN is needed.
- `src/lib/fileImport.ts` validates the entire selection, reads files sequentially and streams PDF text one page at a time. It uses line endings and position changes, preserves PDF page order and flags blank or unreadable pages. Text-only selections use the existing chat consolidation and chronological sorting. Mixed PDF selections retain file order with text exports consolidated individually. Page cleanup, reader release and loading-task destruction run on completion and errors.
- `src/components/useDocumentImport.ts`, `src/components/PasteBox.tsx` and `src/components/SettingsAndIntegrations.tsx` share document handling, prevent duplicate reads and cancel obsolete imports on unmount. Unsupported mixed batches fail together. Screenshots use the existing separate flow.
- `src/app/workspace/page.tsx` opens a fresh editable request after success, clears old validation errors and preserves saved projects. Importing does not trigger AI analysis. The preview displays the full character count and blocks analysis above 5,000 characters. `src/components/FooterModals.tsx` and importer copy explain local PDF extraction and potential provider processing after submission.
- The selection allows five files of up to 10 MiB each, 100 pages per PDF and 100,000 characters in total. These bounds constrain browser work and preview size. Excess content raises an error instead of being clipped. Scans need a selectable-text export. Password-protected PDFs need an unlocked copy.

### Verification and limitations

`src/lib/__tests__/fileImport.test.ts` adds 14 tests. Nine use actual PDF.js parsing of synthetic jsPDF documents or deliberately corrupt PDF bytes under Node. They cover accented Unicode, ordered pages and lines, partial extraction, graphics and image-only pages, encrypted files, broken data, page limits, long previews, extraction bounds and mixed documents with Hindi and Marathi text. Five other tests cover file validation, oversized text, cancellation and the existing API guard. No PDF parser or AI calls were mocked. Node uses PDF.js in-process worker handling. The tests do not exercise a browser worker.

`npm test` passed 122 tests in 13 files. `npm run lint`, `npx tsc --noEmit`, `npm run build` and `git diff --check` passed. A local production HTTP check returned 200 and a JavaScript MIME type for the emitted worker, with identical bytes to the installed legacy worker. npm reported existing ESLint peer warnings. Vite warned about future config loading and Git reported line-ending conversion for the package files.

Browser picker, drag-and-drop, project switching and actual browser worker execution remain unverified. PDF text quality depends on font mappings and layout. Complex columns, missing glyph mappings and mixed scan/text pages can lose content or reading order. No OCR or translation is performed. EML support remains limited to readable UTF-8 exports with basic header cleanup. This update also changes `docs/ROUND3_PROGRESS.md` and `docs/ROUND3_REPORT.md`.

## S3 — Scope review, client approval and versions

### Implementation and changed files

- `src/lib/scopeContract.ts` shares browser-safe Zod contracts and a Web Crypto SHA-256 fingerprint with `src/lib/scopeAnalysis.ts`. Server-only model calls and Node hashing remain outside the client import path. An additional requirement area carries answers outside the named scope fields.
- `src/lib/scopeWorkflow.ts` builds ordered rows from the active brief, exclusions, revision limits and recorded answers. List identities use content and occurrence number. A freelancer confirmation captures the current edited baseline separately from the original audit. It does not establish client approval. A project without history gets a first snapshot on confirmation.
- `src/lib/workspaceStore.ts` defaults missing proposals to an empty array and permits an optional confirmed baseline. Scope saves check the previous stored record before one localStorage write. The workspace publishes the new state only after that write succeeds.
- `src/components/ScopeReview.tsx` and `src/app/workspace/page.tsx` connect the workbench to the S2 route. Each project keeps proposals, evidence, review selections, fee and timeline text. Only accepted changes enter the copyable client request. A fee alongside a revised project total is explicitly included in that total. Changing between additional and included pricing clears the fee. Timeline impact is descriptive. Only an accepted deadline change updates the deadline.
- Approval requires an explicit checkbox, source, date and evidence. The application checks the message identity, project, version, current fingerprint, referenced rows and reversal before applying the accepted subset to a copy. Approval, request, updated record and next snapshot are saved together. `src/lib/brief.ts` retains approved scalar answers when regenerating the brief.
- `src/components/ScopeVersionPanel.tsx` provides read-only viewing and comparison. The confirmed baseline is used for comparison while the original audit remains stored. `src/lib/pdfExport.ts` forwards version labels through the legacy adapter. Standard PDF, agreed PDF, copied brief and Markdown distinguish drafts, working edits, freelancer baseline and recorded client changes. The agreed PDF includes recorded approval evidence.
- `src/lib/__tests__/scopeWorkflow.test.ts` adds nine tests. This update also changes `docs/ROUND3_PROGRESS.md` and `docs/ROUND3_REPORT.md`.

### Verification

The mocked provider and real S2 reconciliation produced the Razorpay addition and INR 45,000 to INR 55,000 budget edit. Review persisted and reopened before approval. V2 retained the project ID, website, WhatsApp booking, 15 February 2027 deadline, checklist state, notes, responsibilities and unrelated decisions. The approved reversal removed the payment exclusion from both current exclusions and audit items. V1 remained unchanged. Other tests cover rejection, clarification, modified deadline, removal, revision and responsibility edits, stable IDs, hash parity, stale and cross-project proposals, missing evidence, duplicate application, invalid reversal and quota failure.

`npm test` passed 108 tests in 12 files. `npm run lint`, `npx tsc --noEmit`, `npm run build` and `git diff --check` passed. Vite warned about future native config loading. Git reported line-ending conversion for the scope analysis file.

### Remaining limitations

Approval is a freelancer-recorded attestation stored in the browser. It does not authenticate the client. Clearing site storage removes local records. The stored-record comparison helps detect stale saves but cannot lock concurrent browser tabs. Web Crypto requires a supported secure context or localhost. Large projects remain subject to S2 input limits and browser storage quotas. S2 evidence matching remains heuristic. Live AI, browser refresh and clipboard behavior, responsive layouts and rendered PDF appearance were not manually verified.

## S2 — Incremental scope change analysis

### Integration and decisions

- `src/app/api/scope-analysis/route.ts` accepts JSON with `message` and `baseline`. Supply `projectId`, integer `version` and an ordered `requirements` array on the baseline. Each row has a unique string `id`, an `area` and a string `value`. Areas are `deliverable`, `exclusion`, `responsibility`, `budget`, `deadline` and `revisions`. The last three allow one row each. Send effective values including recorded client answers.
- `src/lib/scopeAnalysis.ts` reconciles indexed message clauses against supplied rows. It returns proposal and change IDs, a SHA-256 baseline fingerprint, project and version identifiers, `changes`, `unchanged` and `reviewRequired`. S3 should recompute the fingerprint from current rows in the same order before applying anything. The fingerprint detects differences in supplied data only. It does not authenticate a request or establish approval.
- The server derives evidence from the original cleaned clauses and previous values from referenced rows. It checks literal values, field cues, actions and numeric context. Removal requires explicit wording and the normalized previous value. Omission creates no event. Duplicate events share a change, conflicts become unclear and reversals carry their exclusion row. No workspace, decision, version or approval writes occur.
- `src/lib/guard.ts` shares masking between baseline and message. The route uses the existing input guard and IP limiter. `src/lib/llm.ts` shares structured Gemini and Groq failover with 15 and 12 second abort limits. Provider input omits project and row IDs. `src/lib/scopeVersioning.ts` exports existing normalization, placeholder and reversal helpers. Complete snapshot comparison remains separate.

### Verification

`src/lib/__tests__/scopeAnalysis.test.ts` covers the business fixture, explicit removal, omissions, ambiguity, conflicts, unsupported values and targets, stable IDs, duplicates, multilingual messages, field edits, masking, failure and immutability. The five-page site and WhatsApp booking stay untouched. Razorpay reverses the V1 exclusion in one addition. INR 45,000 becomes INR 55,000 in one modification. The 15 February 2027 deadline remains unchanged. There are no removals.

`npm test` passed all 99 tests across 11 files, including 18 S2 cases. Vite warned about future native configuration loading. `npm run lint`, `npx tsc --noEmit`, `npm run build` and `git diff --check` passed. The production build listed the new dynamic route. No live provider or browser testing was performed.

### Remaining limitations

The caller assembles structured baseline rows. Provider failure, invalid extraction or excessive prompt size returns an empty review-required result. Rejected or uncovered clauses also trigger review. Clause splitting and language-specific checks are heuristic. Indirect references, combined instructions, relative amounts, translations and unfamiliar phrasing can be missed or misclassified. Evidence checks cannot prove semantic intent. Even a result without review flags is only a proposal. S3 owns the review interface, stale checks against stored data, client approval and version creation.

This update also changes `docs/ROUND3_PROGRESS.md` and `docs/ROUND3_REPORT.md`.

## S1 — Reliable scope comparison

Changed `src/lib/scopeVersioning.ts`, added `src/lib/__tests__/scopeVersioning.test.ts` and updated `docs/ROUND3_PROGRESS.md` and `docs/ROUND3_REPORT.md`.

### Comparison decisions

- Compare complete structured versions only. Ignore source text, completion flags and ordering. Clone new snapshot inputs to isolate history from subsequent editor changes. Existing snapshot fields and panel counts remain compatible.
- Normalize Unicode letters and marks, Devanagari digits, amount grouping and rupee notation while keeping decimal separators and distinct currencies. Retain original display values.
- Match audit rows by category and normalized label, preferring unchanged values. Use answers, then evidence quotes, then labels. Attach copies of matched audit rows to field changes so reply details remain available without adding another event. Missing legacy exclusions fall back to explicit audit exclusions.
- Treat unresolved values as unknown. A clarification, status transition or date edit alone does not trigger a warning. A requested deliverable that reverses an exclusion carries the reversal in its summary and metadata. Removing exclusion text alone does not establish new work. No changes are approved automatically.

### Verification

The five-page website and WhatsApp booking remain in both versions. Adding Razorpay reverses the V1 online payment exclusion and raises a warning. The budget changes from INR 45,000 to INR 55,000. The 15 February 2027 deadline stays unchanged. Totals are one addition, one modification and zero removals.

`npm test` passed 81 tests in 10 files, including 16 S1 cases. Vite warned about future native config loading. `npm run lint`, `npx tsc --noEmit`, `npm run build` and `git diff --check` passed. Browser interaction was not tested.

### Remaining limitations

Callers must supply complete snapshots. The stored format cannot distinguish an incomplete version from intentional omissions. Message reconciliation and approval remain separate work. List similarity, quantity increases and exclusion matching use heuristics. Different paraphrases, translations, mixed statements and unnamed gateways can be missed or mispaired. Unicode support does not translate text. Question-only decisions outside snapshot audit items are unavailable to the comparator.

## Phase 1C.3 — Reliable question resolution and reply mapping

Changed `workspaceStore.ts`, `replyParser.ts`, `workspace/page.tsx`, `QuestionList.tsx`, `RecordReplyPanel.tsx`, `AnswerLinkModal.tsx`, and `engine.test.ts`, plus these progress documents.

Project records now default missing sent-question snapshots and decisions to empty arrays. Snapshots retain stable question IDs, linked item IDs, normalized question text, option order, numbering and a reference. All workspace outgoing formats use the answer-link normalization and an explicit eight-question batch limit. Locally selected options do not resolve questions. Confirmed decisions and legacy client-confirmed item answers resolve them, except Not sure. Historical questions remain on the record when resolved questions are filtered from the editor and active exports.

Replies select the unique matching snapshot automatically. Missing, unknown or ambiguous references require the user to choose and verify a saved question set. Duplicate decisions record zero new answers. Conflicts preserve the existing decision and display a review count. Custom questions save a question-level decision without confirming an unrelated audit item. Reply feedback reports the recorded count only when persistence succeeds.

Verification: 46 tests passed across seven files. Lint, standalone TypeScript checking and the production build passed. The existing Vite config-loader warning remains. The whitespace check passed.

Limitations: browser copy, link sharing, explicit snapshot selection and storage-failure feedback still require manual verification. Snapshots are saved before copying so failed clipboard attempts can leave unused snapshots. Existing four-character references can collide, requiring manual snapshot verification. A reply without any saved snapshot must first have its original question set reconstructed and explicitly verified. Conflicts are reported for review and do not offer an automatic replacement action. Existing PDF rendering and backup/import limitations remain.

## Follow-up — Item details parsing error

Task ID: Round 3 status-badge syntax repair.

Changed `src/components/ItemDetailsDrawer.tsx` to remove a duplicated confirmed-status return block and its extra closing brace. The function now handles both confirmed statuses before proceeding to the unclear and missing cases.

Actual checks after this repair: `npm.cmd run lint` and `npx.cmd tsc --noEmit` both exited successfully. Tests and the production build were not rerun for this syntax-only repair. Browser rendering of the recent reply-evidence edits remains unverified. The progress and report documents were also updated.

## Phase 1B — Canonical Workspace State and Editor Persistence

Task ID: Round 3 Phase 1B. Implemented on `round3-dev`.

| Changed file | Implementation |
| --- | --- |
| `src/app/workspace/page.tsx` | Uses one active saved-brief record for edits, exports and reopening. The history list reflects successful saves. New requests and text imports start independently. Scope restore and revised input open the request editor. Analyzing an existing project asks for confirmation and creates a separate project. |
| `src/lib/workspaceStore.ts` | Separates allocating a project ID from inserting the record so retry can reuse the ID. Stores checklist text and completion together in each edit. Refreshes generated brief fields that still match their previous generated value. Skips writes for equivalent updates. |
| `src/lib/__tests__/engine.test.ts` | Adds regressions for duplicate checklist rows, reorder and removal, preserving a manual summary during item updates, failed initial save and retry, and isolation of a separate revision. Existing tests cover legacy migration and failed updates. |
| `docs/ROUND3_PROGRESS.md` and `docs/ROUND3_REPORT.md` | Record phase status, verification and remaining work. |

Writes run synchronously on editor changes. A failed write leaves the edited record in React state and displays a retry action. Leaving an unsaved project requires confirmation. The original analysis remains the baseline. Manual editor changes do not create approved scope snapshots.

**Verification.** `npm test` passed all 39 tests across six files with the existing Vite config-loader warning. `npm run lint`, `npx tsc --noEmit`, `npm run build`, and `git diff --check` passed. The build generated nine static pages. Tests exercise record operations using in-memory storage.

**Outstanding verification and limitations.** Browser testing is pending for refresh and reopen, switching while analysis is in flight, new requests, samples, text imports, restoring snapshot text, revised input, and the quota-failure retry and discard prompts. Changed text fields write synchronously on each change. Separate browser tabs can overwrite concurrent edits. Reanalysis starts a separate version history. Phase 5 owns reconciliation between revisions. Manual field preservation uses comparison with the previous generated value. Phase 1C still owns reply evidence semantics and answered-question filtering. PDF rendering and settings backup/import remain separate tasks.

The following sections describe Phase 1A at the time of its implementation.

## Task ID

Round 3 — Phase 1A: Stable Project Identity and Backward-Compatible Persistence Foundation.

## Files modified

- `src/lib/workspaceStore.ts` — versioned record validation, migration, and identity-based storage operations.
- `src/app/workspace/page.tsx` — project identity and project-specific scope versions during analysis and reopening, plus a save-failure message.
- `src/lib/__tests__/engine.test.ts` — persistence regression coverage and updated history expectations.
- `docs/ROUND3_PROGRESS.md` and `docs/ROUND3_REPORT.md` — task status and reviewer handoff.

## Implementation decisions

- Store v2 records under the existing saved-briefs key. Generate a UUID on creation and update by ID. Identical request text can belong to separate projects.
- Preserve legacy IDs and validated analysis on read. Initialize missing editor fields, retain unrecognized rows during create/update, and avoid assigning shared legacy snapshots to a project. An unreadable collection blocks create/update instead of being overwritten.
- Keep the original analysis and current result separately. The current result contains audit items, reply evidence, brief, and questions. Completion flags are indexed against its deliverables. Exclusions, notes, selected answers, and scope versions are stored on the project record.
- Preserve global legacy scope history in storage. The workspace now shows the active project's scope versions.
- Create and update operations propagate validation and storage failures. Analysis remains visible if a save fails.

## Actual verification results

The following checks ran after implementation using Windows `npm.cmd` and `npx.cmd` launchers because PowerShell blocked the script shims.

- `npm test` — passed, 37 tests across 6 files. Vite emitted a warning about future native config-loader compatibility.
- `npm run lint` — passed.
- `npx tsc --noEmit` — passed.
- `npm run build` — passed, including production compilation and static page generation.
- `git diff --check` — passed before these documentation changes.

Tests cover identical request text, ID-preserving updates, a complete record round-trip, legacy migration, invalid storage, write failures, and project-version isolation. These are automated storage-level checks, not a complete browser workflow test.

## Remaining bugs and limitations

- Manual edits, applied client replies, and question changes are still separate React state and are not saved through the new project update API. They can disappear on reopen.
- Reanalysis replaces the current result and selected answers. Reconciliation of previous replies and manual overrides remains for Phase 1B.
- The separate settings backup/import model is not integrated with the new record.
- The remaining reported issues involving missing classification, exclusions in exports, PDF currency, repeated answered questions, evidence attribution, and stale import errors have not been addressed by this phase.
- Completion flags use array positions, so a later integration must handle reordering and duplicate deliverable text carefully. Legacy global versions remain unassigned and are no longer shown as an active project's versions.
- Project history no longer has the former 25-entry cap. Storage quota errors can therefore occur. The create/update APIs report them, while existing deletion and legacy global-version helpers still use their previous error behavior.

## Outstanding verification

- Exercise create, reopen, reanalyze, switch projects, and storage failure in a browser with existing legacy localStorage data.
- After Phase 1B integration, test an end-to-end analyze, edit, reply, reopen, share, and export workflow, including migration and backups.
- Review legacy global-version access and the settings import/export compatibility before treating migration as complete for all workflows.
