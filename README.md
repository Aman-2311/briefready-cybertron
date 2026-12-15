<p align="center">
  <img src="docs/assets/banner.svg" alt="BriefReady banner" width="900">
</p>

<h1 align="center">BriefReady</h1>

<p align="center">Every requirement traced to the client's own words.</p>

<p align="center">
  <a href="https://github.com/Aman-2311/briefready-cybertron/actions/workflows/ci.yml"><img src="https://github.com/Aman-2311/briefready-cybertron/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
  <img src="https://img.shields.io/badge/Next.js-16.5.1-000000" alt="Next.js 16.5.1">
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6" alt="TypeScript 5">
</p>

**Production:** [https://briefready-cybertron.vercel.app/](https://briefready-cybertron.vercel.app/)

**Round 3 development preview:** The independent baseline browser QA report was received. Numbered cases had 3 passes, 6 partial passes, 1 failure and 10 blocked cases. Historical snapshot verification was an additional partial pass. This baseline does not verify F5.1 or F5.2. Its URL is not listed here; the production link above is not the preview.

> The production URL is separate from the Round 3 preview. This README does not claim production contains the latest Round 3 implementation. Confirm reconciliation to `main`, production deployment, and post-deployment verification before advertising those changes as production features.

<p align="center">
  <a href="#workflow">Workflow</a> ·
  <a href="#features">Features</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#privacy-and-security">Privacy</a> ·
  <a href="#run-locally">Run locally</a>
</p>

> [!NOTE]
> **At a glance:** BriefReady audits client requests, verifies evidence, ranks missing decisions, and builds an editable project brief. It is for freelancers and small studios; the client can answer selected questions through a shareable link. Its core rule is: **never present an assumption as a fact.**

## Screenshots

| Legacy dark theme — Home and input | Legacy dark theme — Review result |
|---|---|
| <img src="docs/assets/screenshot-home-dark.png" alt="BriefReady dark theme home screen with a pasted client request" width="420"> | <img src="docs/assets/screenshot-review-dark.png" alt="BriefReady dark theme review showing Confirmed, Unclear and Missing items with quotes" width="420"> |
| Legacy Minimal theme — Home and input | Legacy Minimal theme — Review result |
|---|---|
| <img src="docs/assets/screenshot-home.png" alt="BriefReady Minimal theme home screen with a pasted client request" width="420"> | <img src="docs/assets/screenshot-review.png" alt="BriefReady Minimal theme review showing Confirmed, Unclear and Missing items with quotes" width="420"> |

These existing captures are retained as visual references. They predate the current Round 3 workspace navigation, include an obsolete “Zero-Storage Verified” badge, and should not be read as screenshots of the current preview. See Privacy and security for the actual storage behavior.

## Problem and users

| Person | Role |
|---|---|
| Client | Sends an unstructured request through text, chat, voice, or an image. |
| Freelancer | Audits the request before quoting or building. |
| BriefReady user | Uses the workspace to verify scope, ask questions, record replies, and export a brief. |

| What the client wrote | What BriefReady can show |
|---|---|
| “Make a modern site before the festival.” | `Confirmed` only for evidence found in the request; “modern” and the date become `Unclear` or a question. |
| “Add login and payments.” | A verified deliverable or feature when the quote matches; checklist gaps remain visible when details are missing. |
| “Simple, low budget, like another app.” | Vague wording and scope tension become `Unclear`/`Missing` decisions instead of invented requirements. |

## Workflow

1. Open `/workspace` directly or follow a Get Started CTA from `/`.
2. Paste, type, dictate, import supported text, or add a screenshot.
3. Validate and normalize the request; email and phone patterns are masked for text AI calls.
4. Run local vague-word, fact, project-type, tension, and checklist analysis.
5. Try Gemini, then Groq, then deterministic rule-only analysis.
6. Verify extracted quotes against the original request.
7. Switch freely between Requirements, Clarify, Changes and Brief. Inspect source evidence, share unanswered questions, record client replies and review proposed changes. Analyze a new message or use **Resume previous proposal** to reopen saved work. Resolve missing instructions and accept or reject each change before requesting approval. Recording client approval with evidence creates a new scope version.
8. Review confirmed revision limits under **Confirmed Scope Terms** or the existing clarification reply. Recorded scope approvals are listed separately by version. English briefs show supported budget amounts and payment exclusions with first-version qualifiers. Original evidence remains in the audit.
9. Export the standard or agreed PDF, Markdown, or JSON backup.

```mermaid
flowchart LR
  A[Client request] --> B[Guard and local checks]
  B --> C[Gemini or Groq]
  C --> D[Quote verification]
  D --> E[Questions and brief]
  E --> F[Client answers]
  F --> G[Scope version]
  G --> H[PDF export]
```

## Features

### Main

| Feature | What it does |
|---|---|
| Evidence audit | Separates Confirmed, Unclear, and Missing decisions. |
| Question ranking | Turns missing checklist decisions into prioritized questions. |
| Editable brief | Builds a brief from confirmed items and supports edits to deliverables, responsibilities, exclusions, and notes. |
| Client answer link | Encodes up to 12 questions in `/answer#d=...` and supports returned answers. |
| Scope versions | Stores snapshots and compares deliverables, responsibilities, timeline, budget, and audit items. |
| PDF export | Generates standard and agreed Word-style PDFs from current workspace data. |

<details><summary>How the main features work</summary>

`src/lib/verify.ts` checks every extracted quote against the original request. `src/lib/gaps.ts` combines verified items with deterministic facts, vague terms, tensions, and checklist requirements. `src/lib/questions.ts` ranks missing decisions. `src/lib/brief.ts` includes only Confirmed or Confirmed-by-client-reply items. `src/lib/answerLink.ts` compresses answer data with `lz-string`. `src/lib/scopeVersioning.ts` creates and compares snapshots. `src/lib/pdfExport.ts` uses jsPDF for local PDF creation.

</details>

### Supporting

| Feature | What it does |
|---|---|
| Text input | Accepts 3–5,000 characters. |
| Voice input | Choose English (India) (`en-IN`), Hindi (`hi-IN`) or Marathi (`mr-IN`). Hinglish is best-effort. Stop recording before changing language and restarting. |
| Screenshot reader | Accepts PNG, JPEG/JPG, and WEBP images up to 5 MB. |
| Text/chat import | Preview text PDFs, TXT, MD and EML in Workbench or Import & Export. Edit before submitting. |
| WhatsApp copy | Formats up to 8 questions and adds “Not sure.” |
| Client reply recording | Parses compact codes, full option text, conflicts, stale references, and unsure answers. |
| Saved briefs and contacts | Stores validated records in browser localStorage. Project backups preserve decisions, proposals, approvals and version history. |

<details><summary>Input and client-reply details</summary>

The browser input adapters are in `src/components/PasteBox.tsx` and `src/components/SettingsAndIntegrations.tsx`. Chat consolidation is in `src/lib/chatImport.ts`. Reply parsing is in `src/lib/replyParser.ts`, and the client page is `src/app/answer/page.tsx`.

</details>

### Minor

| Feature | What it does |
|---|---|
| Three themes | Settings offers Warm Editorial, Minimalist Light, and Midnight Focus (Dark); a fresh workspace defaults to Minimalist Light. |
| Live Guide | Runs local hints after 20 characters with a 300 ms debounce. |
| Navigation | Workbench, Projects, Import & Export and Settings share the same layout across project stages. Search saved work and open client contacts in Projects. |
| Workspace guide | Open Settings for themes, preferences and a short guide to the four project tabs. |
| Loading and empty states | Covers analysis progress, invalid links, unavailable voice, upload errors, and empty lists. |

## How it avoids guessing

1. `src/lib/guard.ts` normalizes input, enforces the 3–5,000 character limit, masks email and 10–15 digit phone patterns for text AI calls, and applies an in-memory rate limit.
2. `src/lib/vague.ts`, `src/lib/prescan.ts`, `src/lib/detectType.ts`, and `data/checklists.json` run deterministic local checks.
3. `src/lib/llm.ts` asks Gemini for structured output, then tries Groq if Gemini fails, while treating client content as untrusted.
4. `src/lib/schema.ts` validates the structured extraction shape.
5. `src/lib/verify.ts` checks each returned quote against the original request.
6. `src/lib/gaps.ts` combines verified evidence with local facts, tensions, and checklist gaps.
7. `src/lib/questions.ts` and `src/lib/brief.ts` create ranked questions and a template-built brief.

> [!IMPORTANT]
> The quote verifier does not accept a model statement merely because it sounds plausible. A quote must match the original request as a contiguous span allowing case and whitespace variation; otherwise the item is demoted to `Missing` and is excluded from confirmed brief content.

## Architecture

```mermaid
flowchart TD
  UI[Next.js browser UI] --> Analyze["/api/analyze"]
  UI --> Image["/api/extract-image"]
  UI --> Scope["/api/scope-analysis"]
  Analyze --> Guard[Guard and rate limit]
  Guard --> Local[Local analysis modules]
  Local --> AI[Gemini then Groq]
  AI --> Verify[Quote verification]
  Local --> Verify
  AI --> Rules[Rule-only fallback]
  Rules --> Verify
  Verify --> Brief[Questions and brief]
  Brief --> Store[(Browser localStorage)]
  Brief --> Export[jsPDF and Markdown]
  Store --> Baseline[Confirmed scope baseline]
  Baseline --> Scope
  Scope --> Proposal[Verified incremental proposal and evidence]
  Proposal --> Review[Freelancer proposal review]
  Review -->|reject or clarify| Proposal
  Review -->|explicit approval with source, date and evidence| Apply[Apply approved changes]
  Apply --> Canonical[Updated canonical project]
  Canonical --> Versions[Approved scope snapshot history]
  Canonical --> Store
  UI --> Answer["/answer hash link"]
  Image --> Vision[Gemini Vision]
```

| Route | Input | Output and implementation |
|---|---|---|
| `POST /api/analyze` | JSON `{ text, outputLanguage? }` | `AuditResult` JSON after guard, local analysis, AI failover, quote verification, gap analysis, questions, brief construction, and Zod validation. |
| `POST /api/extract-image` | Multipart `file` | `{ text }` after MIME/size checks and Gemini Vision extraction; incomplete or oversized transcripts are rejected. |
| `POST /api/scope-analysis` | JSON body up to 256 KiB: `{ baseline: { projectId, version, requirements: [{ id, area, value }] }, message }`; baseline has at most 100 unique rows and the guarded message is 3–5,000 characters. | Incremental proposal JSON with project/version identity, fingerprint, proposal ID, `reviewRequired`, evidence-backed `changes` (including unclear entries), and `unchanged` rows. Does not record approval or persist a project version. |

| Layer | Technology | Version |
|---|---|---:|
| Framework | Next.js | 16.5.1 |
| UI | React / React DOM | 19.3.1 |
| Language | TypeScript | `^5` |
| AI SDK | `ai` | `^7.1.1` |
| AI providers | `@ai-sdk/google`, `@ai-sdk/groq` | `^4.0.133`, `^4.0.91` |
| Validation | Zod | `^4.6.7` |
| PDF | jsPDF | `^4.2.1` |
| PDF text parsing | pdfjs-dist | `6.5.438` |
| Compression | lz-string | `^1.5.0` |
| Icons | lucide-react | `^1.88.0` |
| Styling and build integration | Tailwind CSS / `@tailwindcss/turbopack` | `4.3.3` / `4.3.3` |
| Test runner and bundler | Vitest / Vite | `^5.1.2` / `^8.4.1` |
| Linting | ESLint / eslint-config-next | `^10` / `16.5.1` |

## Privacy and security

See the [S1 defensive review](docs/S1_SECURITY.md) for the findings, local production checks and remaining deployment risks. Production HTML uses per-request script nonces and dynamic rendering. The APIs reject foreign browser origins and disable response storage. Outside Vercel, callers share one rate bucket per workload per instance. Check the external scheme and Host at any reverse proxy. Use deployment-level quotas for paid providers.

Anyone with an answer link can read its questions and choices. The short reference helps match replies and cannot authenticate a sender. WhatsApp opens a URL containing the reply. Local projects, exported evidence and manually recorded approvals can be changed by someone with access to the browser or file.

Browser Speech Recognition may transmit audio to the browser provider's speech service. BriefReady does not directly store audio recordings. Finalized speech appends to the editable request; text is sent for analysis only when the user starts an analysis. Submitted transcripts can be saved in local brief history.

The microphone locale guides recognition. A local word-based suggestion uses up to the most recent 1,500 characters of the current session and may report mixed or uncertain text. It cannot identify spoken language from audio. The analysis view uses the AI language result when available. Voice input stops before adding a segment that would take the draft over 100,000 characters and warns you to shorten the draft and repeat that segment. Edit requests to 5,000 characters or fewer before submitting.

> [!IMPORTANT]
> Masking is best-effort. Messages and baseline rows can still identify clients. Check interpretations against original evidence. Approval is a manual record without identity verification.
>
> Text analysis sends the masked text copy to the configured AI providers. Uploaded screenshot bytes are sent to Gemini Vision and are not passed through the text PII masker. Provider retention is not controlled by this repository.

> [!NOTE]
> Projects, contacts, settings and themes use browser localStorage. JSON downloads are unencrypted and may contain sensitive client messages and approval evidence. Keep them private. Restore accepts files up to 10 MiB and preserves existing projects on ID conflicts. Contacts, settings and themes are outside the project backup. The rate limiter is server memory only and is per server instance.

The workspace keeps the active saved project ID in a separate browser storage key and resolves it against validated saved projects on refresh. If there is no valid active ID, the workbench opens empty; it does not choose the latest project automatically.

- Email and 10–15 digit phone patterns are masked before text AI calls (`src/lib/guard.ts`).
- Client text and image text are marked as untrusted in the model prompts (`src/lib/llm.ts`, `src/app/api/extract-image/route.ts`).
- Zod validates checklist data, AI output, answer links, and final results.
- Environment variables provide provider keys; they are not hard-coded.
- `next.config.ts` configures `nosniff`, `DENY`, a no-referrer policy, and a Permissions Policy.

## Testing and CI

The F5.1 working-tree verification, run on 2026-12-15 on `round3-dev` at base HEAD `4577fbd` (changes uncommitted), passed:

```text
npm test           22 test files passed, 261 tests passed
npm run lint       passed
npx tsc --noEmit   passed
npm run build      passed
git diff --check   passed
```

The GitHub Actions workflow also runs TypeScript type checking, linting, tests, and a production build (`.github/workflows/ci.yml`).

## Run locally

From the repository root, install dependencies and copy the example environment file. Configure provider keys in `.env.local` if you want provider-backed analysis.

**Windows PowerShell**

```powershell
npm.cmd install
Copy-Item .env.example .env.local
npm.cmd run dev
```

**macOS and Linux**

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. Add `GOOGLE_GENERATIVE_AI_API_KEY` to `.env.local` to enable Gemini and screenshot extraction; add `GROQ_API_KEY` to enable the text fallback. Text analysis can use deterministic rule-only mode when provider credentials or calls are unavailable.

## Known limitations

> [!WARNING]
> - Document import accepts 1–5 `.pdf`, `.txt`, `.md`, or `.eml` files per selection, up to 10 MiB per file and 100 PDF pages per file. Extracted text is capped at 100,000 characters per selection; imported content opens in an editable preview, while analysis is limited to 5,000 characters. Text files must decode as UTF-8.
> - PDF import extracts selectable text only; scanned or image-only PDFs are not OCRed. Password-protected or unreadable PDFs must be exported as text or pasted manually.
> - Screenshot extraction accepts one PNG, JPG/JPEG, or WEBP image up to 5 MiB. The image is sent to Gemini Vision; it bypasses the text PII masker.
> - PDF generation uses built-in jsPDF fonts and warns that Hindi, Marathi, and other complex scripts may need embedded fonts.
> - Rate limiting is in-memory and per server instance, not a distributed production limiter.
> - AI availability depends on provider keys, provider errors, timeouts, and available quota.
> - Voice input depends on browser Speech Recognition support and permissions.
> - `/workspace` is directly accessible. Browser-local project storage is not authentication or server-side access control.
> - Formal authenticated or signed client approval is not implemented.

### Three Major Improvements in BriefReady

1. **Incremental scope review and version history.** Analyze a follow-up against a confirmed baseline to identify candidate additions, removals, modifications, unchanged rows, and unclear or conflicting requests with source evidence. A freelancer reviews the proposal; changes are applied only after explicit approval is recorded with its source, date, and evidence. Approved changes create the next canonical project version while preserving prior snapshots.

2. **Manual chat exchange and document import.** Copy formatted clarification questions for manual sharing in WhatsApp, or manually export/collect a conversation and import it as a PDF, TXT, Markdown, or EML file. BriefReady provides an editable preview before analysis. It does not connect to WhatsApp or email accounts.

3. **Multilingual input and configurable output.** Enter requests in English, Hindi, or Marathi, or use voice input with English (India), Hindi, or Marathi recognition. Hinglish recognition is best-effort. Choose English, Hinglish, Hindi, or Marathi as the output language.

## AI and tools disclosure

### Runtime AI

- Google Gemini is the primary provider for structured text analysis and screenshot transcription.
- Groq is the configured fallback provider for text analysis when available.
- Deterministic local rules and quote/evidence verification supplement provider output; rule-only analysis is available when provider-backed text analysis cannot be used.

### Development assistance

- OpenAI ChatGPT was used for engineering planning, architecture review, debugging guidance, and QA planning.
- OpenAI Codex was used for implementation and automated testing assistance.

> **Team confirmation required:** Confirm that these tools and uses accurately describe the team's development assistance and satisfy the applicable submission disclosure requirements. No additional tools or team contributions are claimed here.

## Team Members & Roles

1. Aman Singh – Backend Developer Responsible for complete backend development and server-side functionality.

2. Mamta Yadav – Quality Assurance (QA) Responsible for testing, identifying bugs, and ensuring project quality.

3. Anirudh Garve – Research & Presentation Lead Responsible for research, project documentation, and PPT preparation.

4. Jay Eswalkar – Frontend & UI/UX Developer Responsible for frontend development, interface design, and user experience.

## Licences and credits

No `LICENSE` file was present in the repository at the time of inspection. Runtime and development dependencies are listed in `package.json`; their respective licences should be reviewed before distribution.
