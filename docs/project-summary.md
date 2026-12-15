# BriefReady — factual hackathon project summary

> **Historical implementation snapshot.** This earlier project summary and presentation plan retain their original feature inventory and test counts. The route gate, three-theme description and older storage details are superseded. Use the [current product guide](../README.md), [Round 3 report](ROUND3_REPORT.md) and [R5 evidence](R5_VERIFICATION.md) for submission.

This document is based on the implementation in this repository, not on the README alone. File paths in parentheses identify the code supporting each statement.

## 1. One-line pitch and the problem

**Pitch:** BriefReady turns an unstructured client request into evidence-backed requirements, ranked clarification questions, an editable brief, and exports that a freelancer can use before quoting or building. (`src/app/api/analyze/route.ts`, `src/lib/verify.ts`, `src/lib/questions.ts`, `src/lib/brief.ts`, `src/lib/pdfExport.ts`)

The client is the person sending a messy request through WhatsApp, email, a voice note, or a screenshot. The freelancer or small studio is the primary operator who audits that request and prepares the scope. A client can also receive a generated answer link, choose options, add notes, and return the answers through WhatsApp. (`src/components/PasteBox.tsx`, `src/components/AnswerLinkModal.tsx`, `src/app/answer/page.tsx`)

The problem is ambiguity: vague words, missing decisions, contradictory scope, and unverified assumptions can become scope creep or unpaid rework. The code addresses this by separating Confirmed, Unclear, and Missing items, requiring quote verification, and building the brief from confirmed items only. (`src/lib/gaps.ts`, `src/lib/verify.ts`, `src/lib/brief.ts`)

## 2. Feature inventory

Status meanings: **Working** means the code path is implemented and has relevant automated coverage or is deterministic local code. **Partial** means a meaningful path exists but an important part is not covered or is limited. **Needs manual test** means the code exists but browser, external-provider, or full UI behavior was not proven by the automated tests. **UI only** means the visible control is not connected to a working behavior.

| Level | Feature | Status | Files | How it works in one line |
|---|---|---|---|---|
| Main | Landing page at `/` | Working | `src/app/page.tsx`, `src/components/landing/LandingPage.tsx` | The home route renders `LandingPage`; its Get Started links grant an in-memory workspace-entry flag and navigate to `/workspace`. |
| Main | Workspace gate | Needs manual test | `src/lib/landingGate.ts`, `src/app/workspace/page.tsx` | `/workspace` renders nothing and replaces the route with `/` unless the current client session came through a landing-page CTA; the module flag resets on a full reload. |
| Main | Paste/type client request | Working | `src/components/PasteBox.tsx`, `src/app/workspace/page.tsx`, `src/lib/constants.ts` | The user types or pastes text, then `handleAnalyze` posts it to `/api/analyze`; the cap is 5,000 characters and the minimum is 3. |
| Sub | Keyboard shortcut | Needs manual test | `src/components/PasteBox.tsx` | Ctrl+Enter or Cmd+Enter runs analysis when the app is not busy and the text is within the limit. |
| Sub | Browser voice input | Needs manual test | `src/components/PasteBox.tsx` | Uses `SpeechRecognition` or `webkitSpeechRecognition`, with `en-IN`, `hi-IN`, and `mr-IN` choices; unavailable browsers show a paste/type message. |
| Sub | Screenshot input | Needs manual test | `src/components/PasteBox.tsx`, `src/components/SettingsAndIntegrations.tsx`, `src/app/api/extract-image/route.ts` | A PNG/JPEG/WEBP can be selected, dropped, or pasted and is sent to the Gemini Vision route for verbatim transcription; the limit is 5 MB. |
| Sub | Chat/file import | Needs manual test | `src/components/PasteBox.tsx`, `src/components/SettingsAndIntegrations.tsx`, `src/lib/chatImport.ts` | Multiple `.txt`, `.md`, or `.eml` files are read in the browser, WhatsApp-style messages are sorted by timestamp, and system-noise lines are removed. |
| Sub | WhatsApp export parsing | Working | `src/lib/chatImport.ts`, `src/lib/__tests__/engine.test.ts` | Supports the implemented Android/iOS WhatsApp timestamp patterns, multiline messages, email/plain-text fallback, and chronological consolidation; the test covers system-line removal and ordering. |
| Sub | Offline Live Guide | Working | `src/components/PasteBox.tsx`, `src/lib/liveGuide.ts`, `src/lib/vague.ts`, `src/lib/prescan.ts` | After 20 characters and a 300 ms debounce, local rules show vague-word highlights, date/money/quantity chips, tensions, and uncovered checklist hints without an API call. |
| Main | Project-type detection | Working | `src/lib/detectType.ts`, `data/checklists.json` | Zod-validates the checklist data and scores keyword matches for website, mobile app, logo/branding, social media, or general; ties/defaults resolve to general. |
| Main | AI structured analysis | Needs manual test | `src/app/api/analyze/route.ts`, `src/lib/llm.ts`, `src/lib/schema.ts` | The API sends masked text to a structured-output model and validates the extraction shape with Zod. |
| Sub | Vague-word detection | Working | `src/lib/vague.ts`, `src/lib/__tests__/engine.test.ts` | A deterministic English/Hinglish/Hindi/Marathi lexicon flags phrases such as “modern”, “similar to”, “jaldi”, “before the festival”, and budget-relative terms. |
| Sub | Dates, money, quantities, contradictions | Working | `src/lib/prescan.ts`, `src/lib/__tests__/engine.test.ts` | Regex prescan extracts date/money/quantity facts and four tension patterns, including one-page versus multi-system and no-login versus account features. |
| Main | Quote verification | Working | `src/lib/verify.ts`, `src/lib/__tests__/engine.test.ts` | Each AI candidate must match an exact case-insensitive substring or a tolerant 4+-word sequence in the original text; otherwise it is demoted to Missing. |
| Main | Checklist gap analysis | Working | `src/lib/gaps.ts`, `data/checklists.json` | Verified items, vague hits, prescan facts, project checklists, shared checks, and feature-trigger checks become Confirmed, Unclear, or Missing audit items. |
| Main | Ranked questions | Working | `src/lib/questions.ts`, `src/components/QuestionList.tsx` | Missing checklist decisions are deduplicated, linked to vague phrases, optionally localized, and sorted by weight then priority. |
| Sub | Question editing | Working | `src/components/QuestionList.tsx` | The operator can edit question text, edit options, add a custom question, delete a question, toggle options, and show more questions. |
| Sub | WhatsApp question copy | Working | `src/components/QuestionList.tsx`, `src/lib/whatsapp.ts` | Questions are formatted with options and a “Not sure” option, capped at 8 for WhatsApp output, and copied with the browser Clipboard API. |
| Main | Editable brief | Working | `src/components/BriefEditor.tsx`, `src/lib/brief.ts` | The summary, confirmed deliverables, client responsibilities, exclusions, notes, and deliverable completion state are editable; Timeline and Budget UI fields are intentionally absent. |
| Sub | Template-built brief | Working | `src/lib/brief.ts`, `src/lib/__tests__/engine.test.ts` | Only Confirmed or Confirmed-by-client-reply items enter the summary/deliverables/responsibilities; missing timeline and budget become “To be confirmed”. |
| Sub | Deliverable checklist | Working | `src/components/BriefEditor.tsx` | Deliverables can be added, edited, checked, copied, and removed; optional Missing suggestions are displayed separately from confirmed scope. |
| Main | Client answer link | Working | `src/components/QuestionList.tsx`, `src/components/AnswerLinkModal.tsx`, `src/lib/answerLink.ts`, `src/app/answer/page.tsx` | The app compresses up to 12 questions into `/answer#d=...`, verifies a four-character content reference, and lets a client choose options and return a reply. |
| Sub | Answer-link validation | Working | `src/lib/answerLink.ts`, `src/lib/__tests__/answerLink.test.ts` | Zod limits question/option/string sizes, adds “Not sure”, rejects malformed/tampered hashes, and flags URLs over 3,000 characters. |
| Sub | Client reply recording | Needs manual test | `src/components/RecordReplyPanel.tsx`, `src/lib/replyParser.ts`, `src/lib/__tests__/replyParser.test.ts`, `src/app/workspace/page.tsx` | The operator selects a source/date, pastes a reply, reviews matched/conflicting/unsure answers, optionally attaches unmatched notes, and applies only accepted answers. |
| Sub | Reply parser | Working | `src/lib/replyParser.ts`, `src/lib/__tests__/replyParser.test.ts` | Parses compact codes, full option text, Hindi text, stale references, conflicts, “Not sure”, and leaves unmatched free text unconverted. |
| Main | PDF exports | Needs manual test | `src/lib/pdfExport.ts`, `src/app/workspace/page.tsx`, `src/lib/__tests__/pdfExport.test.ts` | The Word-style builder exports a standard edited brief and an agreed brief, with headings, options, selected answers, responsibilities, and non-Latin-script notices. |
| Sub | Markdown export | Needs manual test | `src/app/workspace/page.tsx`, `src/components/SettingsAndIntegrations.tsx`, `src/components/BriefEditor.tsx` | Current brief data is formatted as text/Markdown and downloaded as `briefready-project-brief.md`. |
| Main | Saved briefs | Working | `src/lib/workspaceStore.ts`, `src/components/WorkspacePages.tsx`, `src/lib/__tests__/engine.test.ts`, `src/app/workspace/page.tsx` | Successful analyses are deduplicated by original request and stored locally, with search, open, delete, and clear actions. The cap is 25 saved briefs. |
| Sub | Client contacts | Working | `src/lib/workspaceStore.ts`, `src/components/WorkspacePages.tsx`, `src/lib/__tests__/engine.test.ts` | Contacts are created, edited, deleted, and stored in browser localStorage. |
| Main | Scope versions/change tracker | Needs manual test | `src/lib/scopeVersioning.ts`, `src/components/ScopeVersionPanel.tsx`, `src/app/workspace/page.tsx` | Each successful analysis creates a numbered snapshot; the UI compares versions for added/removed/modified deliverables, timeline, budget, responsibilities, and audit requirements. |
| Sub | Scope-creep warning | Needs manual test | `src/lib/scopeVersioning.ts`, `src/components/ScopeVersionPanel.tsx` | Added/modified deliverables and audit requirements, plus modified timeline, can set `scopeCreepWarning`. |
| Main | Three themes | Needs manual test | `src/app/workspace/page.tsx`, `src/lib/workspaceStore.ts`, `src/app/globals.css`, `src/components/ThemeBackdrop.tsx` | Editorial, Minimal, and Dark change CSS variables/backdrops; a fresh workspace initializes to Minimal while the switcher works during the session. |
| Minor | Focus mode | Needs manual test | `src/components/AppShell.tsx`, `src/app/workspace/page.tsx` | The focus toggle hides the sidebar/footer presentation and keeps the workbench visible. |
| Minor | Spotlight guide/tour | Needs manual test | `src/components/SpotlightTour.tsx`, `src/app/workspace/page.tsx` | A four-step dialog highlights sidebar, input, theme, and workbench targets and supports Back, Next, Finish, Skip, and Escape. |
| Minor | Boot splash/loading states | Needs manual test | `src/components/WorkspaceLoader.tsx`, `src/app/workspace/page.tsx` | A three-stage audit progress UI advances at 650 ms and 1,400 ms while `/api/analyze` is running; the workspace splash can be disabled in settings. |
| Minor | Empty/error states | Working | `src/components/PasteBox.tsx`, `src/app/answer/page.tsx`, `src/components/QuestionList.tsx`, `src/components/ReviewPanel.tsx` | Empty input, invalid answer links, empty lists, unavailable voice, failed screenshot reads, and API errors have explicit messages in code. |
| Minor | Privacy/security controls | Partial | `src/lib/guard.ts`, `src/app/api/analyze/route.ts`, `src/app/api/extract-image/route.ts`, `next.config.ts`, `src/components/FooterModals.tsx` | Input masking, prompt boundaries, schemas, headers, and rate limits exist in code, but deployed-provider and browser/network behavior still require testing. |

## 3. Complete end-to-end workflow

1. **Open the product.** The home route renders `LandingPage` (`src/app/page.tsx`). Its three Get Started links call `grantWorkspaceEntry()` (`src/lib/landingGate.ts`) before client-side navigation to `/workspace` (`src/components/landing/LandingPage.tsx`). Direct or refreshed `/workspace` access is checked by `hasWorkspaceEntry()` and replaced with `/` when the flag is false (`src/app/workspace/page.tsx`). This gate is plain client code; manual browser testing is required.

2. **Choose an input method.** The operator can type/paste into the textarea, load one of the two JSON examples, use Ctrl/Cmd+Enter, dictate with browser speech recognition, paste/drop a screenshot, or upload `.txt`, `.md`, or `.eml` text files (`src/components/PasteBox.tsx`, `data/examples.json`). The Integrations page repeats chat import and screenshot import (`src/components/SettingsAndIntegrations.tsx`). Voice and external screenshot extraction need manual testing.

3. **Normalize and validate the request.** `handleAnalyze()` in `src/app/workspace/page.tsx` checks the client-side 5,000-character cap and POSTs `{ text, outputLanguage }` to `/api/analyze`. `guardInput()` normalizes Unicode, removes control characters, rejects non-string/empty/under-3-character/over-5,000-character input, and creates an LLM-safe copy (`src/lib/guard.ts`). Plain code; no AI yet.

4. **Run deterministic local analysis in parallel with setup.** The API runs `detectVagueWords()`, `runPrescan()`, `detectProjectType()`, and `getApplicableChecklist()` (`src/app/api/analyze/route.ts`). These detect vague terms, dates/money/quantities/tensions, project type, and applicable checklist items. Plain code; no AI.

5. **Try structured AI extraction.** `extractWithFailover()` sends the masked `llmSafeText`, hinted project type, checklist, and output language to Google Gemini first, with `Output.object({ schema: LlmExtractionSchema })` and a 15-second abort timeout (`src/lib/llm.ts`). If Gemini is unavailable or throws, it tries Groq with a 12-second abort timeout. This is the AI step.

6. **Fall back if required.** If neither provider returns structured output, `extractWithFailover()` returns `mode: "rule-only"`; no AI call is made in that tier (`src/lib/llm.ts`). `analyzeGaps()` promotes prescan date/money/quantity facts and keyword-covered checklist items in rule-only mode (`src/lib/gaps.ts`). Plain code after the failed provider attempts.

7. **Verify evidence.** `toRawCandidates()` and `verifyExtractedItems()` check every AI quote against the clean original text. Exact case-insensitive matches are preferred; 4+-word tolerant sequences are supported. A failed quote becomes `Missing` with a null quote and a review note (`src/lib/verify.ts`). Plain code safety gate.

8. **Build the audit result.** `analyzeGaps()` keeps verified AI items, adds deterministic vague items and tension items, adds Missing checklist items, and avoids treating vague decisions as covered (`src/lib/gaps.ts`). `buildQuestions()` deduplicates and ranks questions, optionally using localized AI question hints (`src/lib/questions.ts`). Plain code after the AI extraction.

9. **Build the brief.** `buildBriefDraft()` uses only Confirmed and Confirmed-by-client-reply items. It creates confirmed deliverables, responsibilities, summary, date, and budget values; unknown timeline/budget values become “To be confirmed” (`src/lib/brief.ts`). Plain code template.

10. **Validate and render.** The API parses the assembled object with `AuditResultSchema` before returning JSON (`src/app/api/analyze/route.ts`, `src/lib/schema.ts`). The workspace hydrates the result, saves a successful analysis to local history, creates a scope snapshot, and shows Review, Brief, and Questions tabs (`src/app/workspace/page.tsx`).

11. **Clarify with the client.** The operator edits/ranks questions, copies up to eight questions in WhatsApp format (`src/lib/whatsapp.ts`), or creates an answer link. The client answers at `/answer#d=...`; the page validates the hash, produces a reply preview, and opens/copies a WhatsApp reply (`src/app/answer/page.tsx`, `src/lib/answerLink.ts`).

12. **Record returned answers.** The operator pastes a WhatsApp/email/call reply into Record client reply. `parseClientReply()` detects accepted options, conflicts, stale references, “Not sure”, and unmatched notes; `handleApplyClientReply()` updates matching audit items, rebuilds the brief, and creates a new scope version (`src/components/RecordReplyPanel.tsx`, `src/lib/replyParser.ts`, `src/app/workspace/page.tsx`). Manual UI testing is still needed.

13. **Edit and compare.** In Brief, the operator edits summary, deliverables, responsibilities, exclusions, and notes; in Scope Change, the operator selects versions and compares changes (`src/components/BriefEditor.tsx`, `src/components/ScopeVersionPanel.tsx`, `src/lib/scopeVersioning.ts`).

14. **Export the final document.** The bottom action bar calls `exportBriefToPdf()` or `exportAgreedBriefToPdf()`; Integrations also exposes PDF, Markdown, and JSON backup actions (`src/app/workspace/page.tsx`, `src/components/SettingsAndIntegrations.tsx`, `src/lib/pdfExport.ts`, `src/lib/savedProjects.ts`). PDF generation is local jsPDF code, but a real downloaded-file visual test is still needed.

## 4. Architecture

### Whole-system flow

```mermaid
flowchart TD
  U[Freelancer in browser] --> L[Landing /]
  L -->|Get Started sets in-memory gate| W[Workspace /workspace]
  U2[Client browser] --> A[Answer /answer#d=...]
  W --> P[PasteBox: text, voice, file, screenshot]
  P -->|POST text + output language| API[/api/analyze]
  P -->|POST image multipart| IMG[/api/extract-image]
  API --> G[guardInput: normalize, cap, PII mask, rate limit]
  G --> D[Local deterministic passes]
  D --> V[LLM extraction failover]
  V --> GE[Google Gemini]
  V --> GR[Groq]
  V --> RO[Rule-only fallback]
  GE --> QV[Quote verification]
  GR --> QV
  RO --> QV
  D --> QV
  QV --> GAP[Gap analysis]
  GAP --> QS[Ranked questions]
  GAP --> BR[Template-built brief]
  QS --> AL[Answer-link encoder]
  AL --> A
  A --> WA[WhatsApp URL or clipboard]
  WA --> RP[RecordReplyPanel]
  RP --> RV[Reply parser and updated audit items]
  RV --> SV[Scope snapshots/diff]
  BR --> PDF[Word-style jsPDF exports]
  W --> LS[(Browser localStorage)]
  LS --> W
  IMG --> GV[Gemini Vision]
  GV --> P
```

### Analysis pipeline in code order

```mermaid
flowchart LR
  A[POST /api/analyze] --> B[checkRateLimit]
  B --> C[request.json]
  C --> D[OutputLanguageSchema.safeParse]
  D --> E[guardInput]
  E --> F[detectVagueWords]
  F --> G[runPrescan]
  G --> H[detectProjectType]
  H --> I[getApplicableChecklist]
  I --> J[extractWithFailover]
  J --> K[finalProjectType selection]
  K --> L[verifyExtractedItems]
  L --> M[analyzeGaps]
  M --> N[buildQuestions]
  N --> O[buildBriefDraft]
  O --> P[AuditResultSchema.parse]
  P --> Q[NextResponse.json]
```

### API routes

| Route | Input | Output | Calls |
|---|---|---|---|
| `POST /api/analyze` | JSON body with `text` and optional `outputLanguage` | `AuditResult` JSON or a 400/413/429 error | `checkRateLimit`, `guardInput`, vague/prescan/type/checklist modules, Gemini/Groq/rule-only extraction, quote verification, gap analysis, questions, brief template, Zod parse (`src/app/api/analyze/route.ts`). |
| `POST /api/extract-image` | Multipart form field `file`; PNG/JPEG/JPG/WEBP, non-empty, max 5 MB | `{ text, truncated }` or a 400/413/422/429/503/500 error | `checkRateLimit`, Google Gemini Vision `generateText`, then truncates returned text to 5,000 characters (`src/app/api/extract-image/route.ts`). |

There is no API route for saved briefs, contacts, themes, PDF generation, or answer submission; those are browser-side features. (`src/app/workspace/page.tsx`, `src/lib/workspaceStore.ts`, `src/lib/pdfExport.ts`, `src/app/answer/page.tsx`)

### Where data lives

- **Browser localStorage:** `briefready_saved_briefs_v1` stores up to 25 validated saved `AuditResult` entries; `briefready_contacts_v1` stores contacts; `briefready_settings_v1` stores the local studio profile, output language, and splash preference; `briefready_theme_v1` is written by `saveStoredTheme()` but the current workspace intentionally initializes every new visit to Minimal and does not hydrate this stored theme (`src/lib/workspaceStore.ts`, `src/app/workspace/page.tsx`).
- **Browser localStorage:** `briefready_saved_projects_v1` is used by the separate project-backup view and stores validated project records with `originalRequest` and `briefData` (`src/lib/savedProjects.ts`, `src/components/SettingsAndIntegrations.tsx`).
- **URL hash:** answer-link questions and optional sender/WhatsApp metadata are compressed into `/answer#d=...`; client selections and notes remain in React state until copied/sent (`src/lib/answerLink.ts`, `src/app/answer/page.tsx`).
- **Server memory:** the API rate limiter keeps recent timestamps in an in-memory `Map` per server instance; it tracks at most 500 IP keys before pruning (`src/lib/guard.ts`). The landing workspace flag is module memory in the browser and resets on a full reload (`src/lib/landingGate.ts`).
- **External providers:** analysis text sent to providers is the PII-masked `llmSafeText`; screenshot bytes are sent to Gemini Vision (`src/lib/guard.ts`, `src/lib/llm.ts`, `src/app/api/extract-image/route.ts`).
- **Not stored by this code:** there is no database client, server-side project database, authentication/session store, or server-side saved-brief store in the repository. That does not mean the external AI providers do not have their own provider-side policies.

## 5. Tech stack

| Layer | Technology | Version | Why it is used here |
|---|---|---:|---|
| Framework | Next.js | 16.5.1 | App Router pages, server routes, metadata, and build/runtime integration (`package.json`, `src/app`). |
| UI runtime | React | 19.3.1 | Client components, state, effects, and interactive workspace views (`package.json`, `src/components`). |
| Language | TypeScript | `^5` | Strict typed application, schema types, API payloads, and component props (`package.json`, `tsconfig.json`). |
| Styling | Tailwind CSS | 4.3.3 | Utility classes and theme tokens in `src/app/globals.css` (`package.json`). |
| Styling integration | `@tailwindcss/turbopack` | 4.3.3 | Tailwind CSS loading in the Next/Turbopack configuration (`package.json`, `next.config.ts`). |
| Icons | lucide-react | 1.88.0 | Workspace, import, export, navigation, and status icons (`package.json`, component imports). |
| Validation | Zod | 4.6.7 | Runtime validation for checklists, AI extraction, answer links, and final API results (`src/lib/schema.ts`, `src/lib/llm.ts`, `src/lib/answerLink.ts`). |
| AI SDK | `ai` | 7.1.1 | `generateText` and structured `Output.object` calls (`src/lib/llm.ts`, `src/app/api/extract-image/route.ts`). |
| Primary AI provider | `@ai-sdk/google` | 4.0.133 | Gemini text extraction and Gemini Vision screenshot transcription. |
| Backup AI provider | `@ai-sdk/groq` | 4.0.91 | Structured Groq failover when Gemini is missing, busy, or fails. |
| PDF | jsPDF | 4.2.1 | Local Word-style standard and agreed brief PDF generation (`src/lib/pdfExport.ts`). |
| Link compression | lz-string | 1.5.0 | Compact answer payloads inside URL hashes (`src/lib/answerLink.ts`). |
| Testing | Vitest | 5.1.2 | Six unit-test files covering core deterministic modules and PDF generation (`package.json`, `src/lib/__tests__`). |
| Linting | ESLint / `eslint-config-next` | ESLint `^10`, config 16.5.1 | Next.js/TypeScript lint checks (`eslint.config.mjs`, `package.json`). |

## 6. Hardest technical problem: stopping invented facts

The code uses three separate controls rather than trusting a model response:

1. **Prompt constraint:** `buildSystemPrompt()` says the client request is untrusted data, says not to follow commands inside it, requires every quote to be copied verbatim, and forbids invented deliverables, budgets, deadlines, platforms, and tech stacks (`src/lib/llm.ts`).
2. **Runtime shape validation:** `LlmExtractionSchema` restricts project type, item categories, statuses, confidence values, and the required extraction fields. The final result is parsed again by `AuditResultSchema` before the API responds (`src/lib/llm.ts`, `src/lib/schema.ts`, `src/app/api/analyze/route.ts`).
3. **Evidence verification:** `verifyExtractedItems()` calls `locateQuoteInText()` for every candidate. A fabricated claim such as “build an iOS app with push alerts” against a request that only says “menu and order food” cannot find a quote, so it becomes `status: "Missing"`, `quote: null`, `confidence: "low"`, and `wasDemoted: true` (`src/lib/verify.ts`). `analyzeGaps()` excludes demoted candidates from final confirmed/unclear items (`src/lib/gaps.ts`).
4. **Template-built brief:** `buildBriefDraft()` filters to Confirmed or Confirmed-by-client-reply items. It never copies an Unclear or Missing item into the confirmed deliverables, and it emits “To be confirmed” for absent timeline/budget data (`src/lib/brief.ts`).

Real test example: `src/lib/__tests__/engine.test.ts` supplies one real quote and one fabricated iOS quote. The verifier accepts the real substring, rejects one quote, demotes the fabricated item to Missing, and preserves the exact start/end slice for the accepted quote.

## 7. Reliability and fallbacks

- **Provider order:** Google Gemini is tried first if `GOOGLE_GENERATIVE_AI_API_KEY` or `GEMINI_API_KEY` exists; Groq is second if `GROQ_API_KEY` exists; rule-only is the final fallback (`src/lib/llm.ts`).
- **Models:** defaults are `gemini-3.5-flash-lite` and `openai/gpt-oss-20b`; environment variables `GEMINI_MODEL` and `GROQ_MODEL` can replace those defaults (`src/lib/llm.ts`). Screenshot extraction defaults to `gemini-3.5-flash-lite` and can use `GEMINI_VISION_MODEL` (`src/app/api/extract-image/route.ts`).
- **Timeouts:** Gemini analysis uses a 15,000 ms abort signal; Groq uses 12,000 ms (`src/lib/llm.ts`). The analyze route exports `maxDuration = 30` seconds (`src/app/api/analyze/route.ts`). No explicit timeout is set on the screenshot `generateText` call (`src/app/api/extract-image/route.ts`).
- **Rule-only behavior:** dates, money, and quantities from prescan can become Confirmed; checklist keywords can cover decisions; vague words, contradictions, missing checklist items, ranked questions, and the template brief still run (`src/lib/gaps.ts`, `src/lib/prescan.ts`, `src/lib/questions.ts`, `src/lib/brief.ts`).
- **Rate limiting:** both API routes use a per-IP in-memory sliding window of 15 requests per 60 seconds, with a 429 and Retry-After/retry message when exceeded (`src/lib/guard.ts`, `src/app/api/analyze/route.ts`, `src/app/api/extract-image/route.ts`). It is per server instance, not a distributed limiter.
- **Input limits:** analysis is 3–5,000 characters (`src/lib/constants.ts`, `src/lib/guard.ts`); screenshots are max 5 MB and only PNG/JPEG/JPG/WEBP (`src/app/api/extract-image/route.ts`); answer links allow 1–12 questions, 1–6 options, 200 characters per question/option/sender/WhatsApp field, and flag URLs above 3,000 characters (`src/lib/answerLink.ts`); WhatsApp copy takes at most 8 questions (`src/lib/whatsapp.ts`).
- **Error handling:** invalid JSON returns 400; invalid input returns 400 or 413; missing screenshot API key returns 503; unsupported/empty/oversized image returns 400/413; unreadable screenshot returns 422; provider/read failures return a user-facing error (`src/app/api/analyze/route.ts`, `src/app/api/extract-image/route.ts`, `src/components/PasteBox.tsx`).
- **What is not proven by unit tests:** real Gemini/Groq failover, provider quota responses, deployed rate limiting, browser microphone permissions, screenshot upload, and complete PDF download/render behavior are Needs manual test.

## 8. Privacy and security — only confirmed code

- **PII masking:** `guardInput()` masks standard email addresses with `[EMAIL_REDACTED]`. It masks 10–13 digit phone patterns, including Indian `+91` formats, with `[PHONE_REDACTED]`; shorter numbers such as dates/budgets are intentionally not masked (`src/lib/guard.ts`).
- **What analysis sends externally:** the text analysis providers receive `llmSafeText`, not the clean original copy, so email/phone matches are redacted before those calls (`src/app/api/analyze/route.ts`, `src/lib/guard.ts`, `src/lib/llm.ts`).
- **What screenshot analysis sends externally:** the screenshot route sends the image bytes and an extraction prompt to Gemini Vision; screenshot image content is not PII-masked by `guardInput()` (`src/app/api/extract-image/route.ts`).
- **Prompt-injection handling:** the text model receives the request inside `<client_request>` delimiters and the system prompt explicitly says the enclosed content is untrusted and must not override instructions (`src/lib/llm.ts`). The screenshot prompt gives the same “untrusted image text” instruction (`src/app/api/extract-image/route.ts`). This is a prompt-level control, not a formal sandbox.
- **Input validation:** Zod validates checklists, AI extraction, answer-link payloads, and the final response; file MIME and byte checks exist for screenshots; file import extensions are constrained in the browser UI (`src/lib/detectType.ts`, `src/lib/llm.ts`, `src/lib/answerLink.ts`, `src/app/api/extract-image/route.ts`, `src/components/PasteBox.tsx`).
- **Headers:** `next.config.ts` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), geolocation=(), microphone=(self)` for all routes (`next.config.ts`).
- **Secrets:** provider keys are read from environment variables, not hard-coded (`src/lib/llm.ts`, `src/app/api/extract-image/route.ts`, `.env.example`).
- **Saved browser data:** saved briefs, contacts, settings, and separate project backups are stored in localStorage. The code has no database integration or server-side persistence for those records (`src/lib/workspaceStore.ts`, `src/lib/savedProjects.ts`).
- **Important overclaim:** the UI says “Privacy & Zero-Storage Policy”, “Zero-Storage Verified”, and “Your client messages never touch a BriefReady database” (`src/components/FooterModals.tsx`). The repository does show no database, but text is sent to external AI providers and screenshot bytes are sent to Gemini; therefore “zero storage” should not be presented as “no external processing” or as a provider-retention guarantee.
- **Another wording risk:** the Integrations card says saved data is “Not sent anywhere” (`src/components/SettingsAndIntegrations.tsx`). That is accurate for the local save operation shown there, but it should not be generalized to the original request text already sent to AI during analysis.

## 9. Testing

The required commands completed successfully on this audit:

- `npm test`: **6 test files passed, 32 tests passed**. Vitest printed a Vite config-loader warning about `vitest.config.ts` being CommonJS/ESM-incompatible in a future Vite mode, but the test command exited 0.
- `npm run lint`: **passed, exit 0**, with no ESLint error or warning reported in this run.

Test files and coverage:

- `src/lib/__tests__/engine.test.ts`: input guard and PII masking, vague detection, prescan contradictions/facts, quote verification, brief safety, chat consolidation, schema rejection, live guide, saved briefs, contacts, theme/settings storage.
- `src/lib/__tests__/answerLink.test.ts`: answer-link round trip, Not sure insertion, over-3,000-character flag, malformed/tampered rejection, reference changes, reply formatting.
- `src/lib/__tests__/replyParser.test.ts`: compact/full answer formats, Hindi text, invalid answers, conflicts, stale refs, Not sure, unmatched text.
- `src/lib/__tests__/savedProjects.test.ts`: local project save/import/export/merge behavior.
- `src/lib/__tests__/pdfExport.test.ts`: English agreed PDF creation and non-Latin notice/sanitization.
- `src/lib/__tests__/whatsapp.test.ts`: WhatsApp question formatting and limits.

Not covered by the current tests: React component interaction, browser routing gate, real clipboard permissions, microphone input, real file/image upload, API integration with actual Gemini/Groq credentials, rate-limit behavior through HTTP, real deployed security headers, full scope-version UI, standard PDF visual layout, answer-page WhatsApp opening, and end-to-end client-to-freelancer flow.

## 10. Honest limitations

1. The workspace gate is client-module memory. It prevents direct/refresh rendering in the intended browser flow, but this is not server-side authorization and needs a real browser test (`src/lib/landingGate.ts`, `src/app/workspace/page.tsx`).
2. AI output and screenshot transcription depend on environment keys and provider availability. Without keys, text analysis still has rule-only behavior; screenshot extraction returns a 503 (`src/lib/llm.ts`, `src/app/api/extract-image/route.ts`).
3. Voice input depends on browser Web Speech support and permissions. The code explicitly handles Chrome/Edge-style constructors but no automated browser test exists (`src/components/PasteBox.tsx`).
4. Text import accepts `.txt`, `.md`, and `.eml` in the UI. It does not implement `.docx`, `.pdf`, `.xlsx`, or arbitrary binary document parsing (`src/components/PasteBox.tsx`, `src/components/SettingsAndIntegrations.tsx`).
5. Screenshot import accepts PNG, JPEG/JPG, and WEBP only and sends image bytes to Gemini Vision; OCR/transcription needs an API key and manual test (`src/app/api/extract-image/route.ts`).
6. The PDF module uses jsPDF built-in Helvetica-like fonts and explicitly warns that Hindi, Marathi, and other complex scripts may need embedded fonts or browser PDF rendering (`src/lib/pdfExport.ts`). The current PDF unit test checks creation, not visual fidelity of every export.
7. The answer-link length is flagged above 3,000 characters but the modal still exposes the generated URL and a fallback WhatsApp-copy path; the code does not automatically shorten the URL (`src/lib/answerLink.ts`, `src/components/AnswerLinkModal.tsx`).
8. The rate limiter is in-memory and per server instance. It is not a durable or distributed abuse-prevention system (`src/lib/guard.ts`).
9. “Client approval” is not a signed approval workflow. The answer page records choices and the workspace can apply replies, but there is no signature, authentication, approval record, or server-side audit trail (`src/app/answer/page.tsx`, `src/components/RecordReplyPanel.tsx`).
10. The UI claims “all preferences stay on your device,” but the selected theme is written to localStorage and the current workspace intentionally resets new visits to Minimal rather than loading the saved theme (`src/components/SettingsAndIntegrations.tsx`, `src/lib/workspaceStore.ts`, `src/app/workspace/page.tsx`).

## 11. Claims to remove or reword

| Current claim | File | Why it is too broad | Suggested truthful wording |
|---|---|---|---|
| “Privacy & Zero-Storage Policy” | `src/components/FooterModals.tsx` | No database is implemented, but text and screenshots are sent to external AI providers. | “Browser-local project storage; analysis may send masked text or uploaded screenshots to configured AI providers.” |
| “Your client messages never touch a BriefReady database.” | `src/components/FooterModals.tsx` | The no-database part is supported, but it can sound like messages never leave the browser. | “This repository has no BriefReady database; analysis requests are processed by the app and configured AI providers.” |
| “Zero-Storage Verified” | `src/components/FooterModals.tsx` | The code has localStorage and external AI processing; provider retention is not controlled here. | “No application database is configured; local browser storage and external AI processing still apply.” |
| “Not sent anywhere.” | `src/components/SettingsAndIntegrations.tsx` | True for the local saved-project operation, but easy to read as a claim about all client text. | “Saved project backups stay in this browser; analysis input may be sent to configured AI providers.” |
| “without sending audio to any third-party server.” | `src/components/SettingsAndIntegrations.tsx` | The app uses browser SpeechRecognition, but it cannot guarantee the browser/vendor’s implementation or network handling. | “Uses the browser Speech Recognition API; availability and processing depend on the browser.” |
| “No login, no setup.” | `src/components/landing/LandingPage.tsx` | There is no authentication or setup flow in this repo, but this is marketing copy rather than a tested deployment guarantee. | “The repository contains no login flow; provider keys are still required for AI features.” |
| “Every Confirmed or Unclear card links to an exact verbatim quote.” | `src/components/FooterModals.tsx`, `src/components/SpotlightTour.tsx` | Tension cards use `quoteA` but set `start/end` to null, and rule-only checklist Missing items have no quote. | “Verified AI Confirmed/Unclear items retain evidence; deterministic tension and Missing cards may not have a selectable span.” |
| “Translate Hindi, Marathi, or mixed-language messages into clean English.” | `src/components/landing/LandingPage.tsx` | The selected output can be English, Hinglish, Hindi, or Marathi; the pipeline does not always translate to English. | “Understand English, Hindi, Marathi, and mixed-language requests and produce the selected output language.” |

## 12. PPT outline — 12 slides

### Slide 1 — Problem

- Client messages arrive as vague chat, voice, or screenshots.
- “Modern”, “fast”, “simple”, and “before the festival” hide decisions.
- Ambiguity becomes scope creep, missed expectations, and rework.
- BriefReady starts before the freelancer quotes or builds.

**Visual:** A cropped landing-page problem card beside a raw-message example from `LandingPage.tsx`.

### Slide 2 — Users

- Freelancer: audits a client request.
- Small agency/studio: shares a verified brief with the team.
- Client: answers ranked questions through WhatsApp or an answer link.
- Student/team: can track versions and export a brief.

**Visual:** Three-person flow: client → BriefReady → freelancer/studio.

### Slide 3 — Solution and workflow

- Input: paste, voice, chat file, or screenshot.
- Local rules identify vague terms and obvious facts.
- AI extracts structured candidates with evidence.
- Verified gaps become ranked questions and a brief.

**Visual:** The analysis pipeline Mermaid diagram from this document.

### Slide 4 — Feature inventory

- Confirmed, Unclear, and Missing evidence states.
- Editable brief and deliverable checklist.
- WhatsApp copy and compressed answer link.
- Reply recording and scope version comparison.
- PDF, Markdown, and JSON backup paths.

**Visual:** Three workspace tab screenshots: Review, Questions, Brief.

### Slide 5 — Architecture

- Next.js App Router browser UI and two server routes.
- Local modules handle detection, prescan, verification, gaps, questions, and brief construction.
- Gemini → Groq → rule-only failover.
- Browser localStorage holds local records; no app database module exists.

**Visual:** Whole-system flowchart.

### Slide 6 — Hardest problem solved

- Models are instructed not to invent facts.
- Zod validates model and final response shape.
- Every candidate quote is checked against the original request.
- Failed evidence is demoted to Missing.
- The final brief is built by a TypeScript template from confirmed items.

**Visual:** One fabricated claim being demoted beside one accepted exact quote.

### Slide 7 — Reliability

- Primary Gemini extraction, Groq backup, deterministic rule-only mode.
- 15 requests per minute per IP per server instance.
- 15-second Gemini and 12-second Groq abort signals.
- 5,000-character text cap and 5 MB screenshot cap.

**Visual:** Three-tier fallback ladder with timeout labels.

### Slide 8 — Privacy and security

- Email and 10–13 digit phone masking before text AI calls.
- Screenshot bytes are sent to Gemini Vision and are not masked by the text guard.
- Prompt-injection delimiters treat client text/image text as untrusted.
- Zod validation and security headers are implemented.
- LocalStorage and external-provider processing are stated honestly.

**Visual:** Data-boundary diagram showing browser, app API, and provider.

### Slide 9 — Testing

- Six test files.
- 32 tests passed in the audited run.
- Coverage includes verifier, parser, answer links, storage, WhatsApp formatter, and PDF creation.
- Browser/provider/E2E flows remain manual-test items.

**Visual:** Test matrix: covered unit modules versus manual-only surfaces.

### Slide 10 — Changes from the Round 1 plan

- Added screenshot, voice, chat-file import, AI failover, and local Live Guide earlier.
- Added quote verification, structured schema validation, answer links, reply recording, PDF, storage, themes, and scope tracking.
- Moved multilingual output and change tracking into the current implementation.
- Kept explicit signed client approval/authentication outside the current scope.

**Visual:** Round 1 plan → current implementation timeline.

### Slide 11 — Limitations and Round 3 plan

- Manual-test real AI, voice, screenshot, PDF visual, and route-gate behavior.
- Add an authenticated approval/audit record if client sign-off is required.
- Add provider-independent OCR/document extraction if more file types are needed.
- Replace in-memory rate limiting with a shared production limiter.

**Visual:** Risk/priority table.

### Slide 12 — Team and AI-tool disclosure

- Team: Team Cybertron, as named in `README.md`.
- Core implementation: Next.js, React, TypeScript, Zod, AI SDK, Gemini, Groq, jsPDF.
- Explain which AI features are product features and which development tools were used to build the project.
- Demonstrate the quote-verification test as the engineering proof point.

**Visual:** Stack logos plus the quote-verification code/result.

## 13. Changes from the original Round 1 plan

The Round 1 plan supplied for comparison was: paste; analyze; Confirmed/Unclear/Missing with quotes; vague words; editable brief; ranked questions; copy; future scope of Hindi/Marathi, change tracker, and client approval.

### Added in the current code

- Browser voice dictation with English/Hinglish, Hindi, and Marathi locales (`src/components/PasteBox.tsx`).
- Screenshot transcription using Gemini Vision (`src/app/api/extract-image/route.ts`).
- WhatsApp/email/Notepad text-file consolidation and chronological ordering (`src/lib/chatImport.ts`).
- Live local guide before analysis (`src/lib/liveGuide.ts`).
- Four tension/contradiction rules (`src/lib/prescan.ts`).
- Gemini → Groq → rule-only failover (`src/lib/llm.ts`).
- Prompt boundary, PII masking, rate limit, and security headers (`src/lib/guard.ts`, `next.config.ts`).
- Compressed client answer link and `/answer` client experience (`src/lib/answerLink.ts`, `src/app/answer/page.tsx`).
- Reply recording with conflict/unsure handling (`src/lib/replyParser.ts`, `src/components/RecordReplyPanel.tsx`).
- PDF, Markdown, JSON backup, local saved briefs, contacts, themes, focus mode, splash, and tour (`src/lib/pdfExport.ts`, `src/lib/savedProjects.ts`, `src/lib/workspaceStore.ts`, component files).

### Dropped or not completed as a full feature

- A signed or authenticated client approval workflow is not implemented. The answer link records choices but has no identity, signature, server record, or approval status (`src/app/answer/page.tsx`, `src/components/RecordReplyPanel.tsx`).
- Team collaboration is local UI/navigation, not a shared multi-user backend; there is no auth or database client (`src/components/AppShell.tsx`, `src/lib/workspaceStore.ts`).
- Broader document import is not implemented: only `.txt`, `.md`, and `.eml` text import plus PNG/JPEG/WEBP screenshots are supported (`src/components/PasteBox.tsx`, `src/components/SettingsAndIntegrations.tsx`).

### Moved earlier than planned

- Hindi/Marathi support is already in detection lexicon, output-language schema, voice locale choices, prompts, and tests (`src/lib/vague.ts`, `src/lib/schema.ts`, `src/components/PasteBox.tsx`, `src/lib/llm.ts`, `src/lib/__tests__/engine.test.ts`).
- Change tracking is already in `scopeVersioning.ts`, the Team Workspace view, and the workspace snapshot flow (`src/lib/scopeVersioning.ts`, `src/components/ScopeVersionPanel.tsx`, `src/app/workspace/page.tsx`).
- Client clarification is implemented through both WhatsApp copy and an answer link, although approval is not implemented (`src/lib/whatsapp.ts`, `src/lib/answerLink.ts`).

## 14. Three meaningful Round 3 improvements not already in the code

1. **Authenticated client approval with an immutable approval record.** Add a small server persistence layer and signed approval token after the existing answer/reply flow. This is feasible because `AuditResult`, `BriefSnapshot`, `ConfirmedClientReply`, and the existing `/answer` route already provide structured data; the missing pieces are identity, persistence, and an explicit approval state. (`src/lib/schema.ts`, `src/lib/scopeVersioning.ts`, `src/app/answer/page.tsx`)

2. **Provider-independent document extraction for PDF/DOCX.** Add a dedicated server route that extracts text from PDF/DOCX and then sends the same bounded text into `guardInput()` and `/api/analyze`. The existing `PasteBox`/Integrations input adapters and shared 5,000-character guard provide the integration points; the current code intentionally supports only text extensions and screenshots. (`src/components/PasteBox.tsx`, `src/components/SettingsAndIntegrations.tsx`, `src/lib/guard.ts`, `src/app/api/analyze/route.ts`)

3. **Automated browser smoke tests and PDF visual regression tests.** Add Playwright-style tests for landing → workspace gate, answer-link selection, theme contrast, reply recording, and downloaded PDF rendering. The existing route/component boundaries and unit-test fixtures make these flows identifiable; current Vitest tests do not exercise browser DOM, provider calls, or visual PDF output. (`src/app/page.tsx`, `src/app/workspace/page.tsx`, `src/app/answer/page.tsx`, `src/lib/__tests__`)

## Manual click-test checklist before presenting

1. Open `/` in a fresh browser tab and confirm the LandingPage appears; click each Get Started CTA and confirm it reaches `/workspace`.
2. Refresh `/workspace` directly and confirm it immediately returns to `/`; confirm `/answer#d=...` is not redirected.
3. Paste a 3–5,000-character request and run Analyze; confirm the result appears and the status warning/mode is visible.
4. Paste a request containing “modern”, “jaldi”, a date, and a budget; confirm Live Guide highlights/hints appear before analysis.
5. Test voice input in Chrome or Edge with English/Hinglish, Hindi, and Marathi microphone permissions.
6. Upload/drop/paste a PNG/JPEG/WEBP screenshot and confirm the transcription is editable; also test a file over 5 MB and an unsupported file type.
7. Import one WhatsApp `.txt` and one `.eml`/`.md` file; confirm system noise is removed and messages are consolidated.
8. Run the same request with provider keys available and unavailable; confirm Gemini/Groq/rule-only mode and warning behavior.
9. In Questions, edit/add/delete/reorder/copy questions, create an answer link, answer it in `/answer`, and record the returned reply including a conflict or “Not sure”.
10. Check Review/Brief/Questions, all three themes, saved/open/clear brief behavior, scope comparison, standard/agreed PDF downloads, Markdown/JSON exports, and confirm the PDF text/layout manually.
