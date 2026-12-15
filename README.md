<p align="center">
  <img src="docs/assets/banner.svg" alt="BriefReady banner" width="900">
</p>

<h1 align="center">BriefReady</h1>

<p align="center">Trace requirements to client messages and review changes before work begins.</p>

<p align="center">
  <a href="https://github.com/Aman-2311/briefready-cybertron/actions/workflows/ci.yml"><img src="https://github.com/Aman-2311/briefready-cybertron/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
  <img src="https://img.shields.io/badge/Next.js-16.5.1-000000" alt="Next.js 16.5.1">
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6" alt="TypeScript 5">
</p>

**Team Cybertron · CodeElitePune · Round 3**

[Production](https://briefready-cybertron.vercel.app/) · [Round 3 preview](https://briefready-cybertron-git-round3-dev-amans-projects-e941c7b1.vercel.app/) · [Screenshots](#screenshots) · [Workflow](#workflow) · [Features](#features) · [Architecture](#architecture) · [Privacy](#privacy-and-security) · [Run locally](#run-locally)

The team reports a **Ready** protected preview for `round3-dev` at `fa49311`. This page describes that candidate. Production reconciliation and public verification are pending. The preview may require Vercel access.

## Why BriefReady

BriefReady helps freelancers and small fixed-price software agencies turn client conversations into a brief they can review, revise and defend with evidence.

A bike shop asks for a website with repair booking. Later it asks for online payments. Does the original price cover that work? Which message authorized it? A summary of the latest conversation can lose the earlier agreement.

BriefReady keeps the original wording beside each supported requirement, turns open decisions into questions and preserves the confirmed baseline. When the client requests changes, the freelancer can show what would change, what stays excluded and how the price or delivery date would move.

## Screenshots

Captured in Chromium at 1360 × 880 from the local production build of `fa49311`. The example uses synthetic project data, mocked analysis and a simulated manual approval. Expand any image to inspect the details.

![BriefReady landing page with the live demo and Get Started actions](docs/assets/r4-landing.jpg)

**From conversation to decisions** · The client specifies two revisions but leaves the visual direction open.

| Check the evidence | Ask a focused question |
| --- | --- |
| ![Original bilingual request beside confirmed revision terms and unclear design direction](docs/assets/r4-requirements.jpg) | ![Booking button colour choices and the form for recording a client reply](docs/assets/r4-clarify.jpg) |

**From proposal to approval** · Payments increase the total from ₹45,000 to ₹55,000. The dashboard stays outside scope.

| Review changes against v1 | Check the request before sending |
| --- | --- |
| ![Added Razorpay payments and a side-by-side budget change with review controls](docs/assets/r4-comparison.jpg) | ![Client request showing the included fee, unchanged deadline and rejected dashboard](docs/assets/r4-proposal.jpg) |
| **Compare approved versions** | **Review the updated brief** |
| ![Recorded approval and v1 to v2 comparison showing a new deliverable and revised budget](docs/assets/r4-history.jpg) | ![Project brief with three deliverables, February deadline and revised total](docs/assets/r4-brief.jpg) |

## Workflow

1. **Requirements** — Paste or import a conversation. Compare confirmed and unclear items with the original words. Look for missing decisions.
2. **Clarify** — Send ranked questions, review replies and record their source. Write down explicit exclusions before confirming the scope baseline.
3. **Changes** — Compare a follow-up with the agreed scope. Decide each change, review commercial impact and share the proposed request.
4. **Approval and history** — After receiving explicit approval, record the source, date and evidence. Compare the resulting version with earlier snapshots.
5. **Brief** — Review deliverables, responsibilities, exclusions, open questions and commercial terms. Export the brief or back up the project.

## Three major Round 3 improvements

### 1. Incremental scope review and version tracking

Follow-ups are checked against the confirmed baseline or latest approved version. Review additions, removals, modifications, exclusion reversals and budget or timeline changes alongside source evidence. Omission alone does not remove scope.

Choose **Accept for proposal**, **Reject** or **Needs clarification**. Resolve unclear instructions before copying the client-ready request. Review additional fees or fees included in a revised total and any deadline impact. Copying the request leaves the approved version intact. Recording explicit client approval creates the next saved version.

### 2. Chat and document import

Import manually exported WhatsApp-style conversations, TXT, EML, Markdown or selectable-text PDFs. Review the editable extraction before analysis. A selection supports up to five files, 10 MiB each, 100 pages per PDF and 100,000 extracted characters combined. Shorten the request to 3–5,000 characters for analysis.

Screenshot transcription accepts one PNG, JPEG or WebP up to 5 MiB. There is no direct WhatsApp or email account connection.

### 3. Multilingual input and processing

Use English, Hindi, Marathi or mixed-language messages. Choose English, Hinglish, Hindi or Marathi output. Browser speech input offers English (India), Hindi and Marathi locales. Hinglish recognition is best effort. Compare translated labels with original-language evidence. Browser speech support and PDF script rendering vary.

## Features

- Live hints flag vague terms while typing. Server checks combine checklist gaps, dates, amounts and verified quotations.
- Share selected questions by copy or answer link. Check returned answers against the sent set and review conflicts before applying replies.
- Search saved projects, edit briefs, track deliverable completion and revisit version history in Minimal, Editorial or Midnight Focus.
- Download standard or agreed-brief PDFs, Markdown and portable project JSON. Restore preserves existing projects on ID conflicts.

## Architecture

```mermaid
flowchart TD
  subgraph Browser
    A[Paste, speech or local document extraction] --> B[Next.js editable preview]
    I[Screenshot]
  end
  subgraph Server
    G[Origin and rate checks, body limits and validation]
    G --> T[Analyze or scope analysis]
    G --> V[Extract image]
    T --> M[Best-effort contact masking]
    T --> R[Deterministic rules and checklist]
    D[Structured validation and evidence checks] --> O[Requirements or scope review]
    R --> O
  end
  B -->|Submit text| G
  I --> G
  M --> P[External Gemini text]
  P -->|Text fallback| Q[External Groq]
  P --> D
  Q --> D
  Q -->|Initial analysis unavailable| R
  V --> X[External Gemini vision]
  X -->|Transcript via server| B
```

The server can return a rule-only initial audit after provider attempts. Scope analysis uses conservative checks and can require manual review. Vision has no Groq fallback.

```mermaid
flowchart LR
  A[Requirements] --> B[Clarification]
  B --> C[Answer link]
  C -->|Manual reply review| B
  B --> D[Exclusions and baseline]
  D --> E[Scope proposal and commercial impact]
  E --> F[Record client approval]
  F --> H[Version history]
  H -->|Next follow-up| E
  H --> J[Editable brief]
  J --> K[PDF or Markdown]
  A --> S[Browser localStorage]
  H --> S
  S --> L[JSON backup]
  L -->|Validated restore| S
```

### Technology stack

Next.js 16.5.1 App Router, React 19, TypeScript and Tailwind CSS power the workspace. Route handlers use the AI SDK and Zod. PDF.js extracts document text, jsPDF generates PDFs and lz-string compresses answer payloads. Vitest runs the automated suite. See [package.json](package.json).

### API overview

| POST route | Request | Result |
| --- | --- | --- |
| [/api/analyze](src/app/api/analyze/route.ts) | JSON with `text` and optional `outputLanguage`, 32 KiB | Requirements, questions and draft |
| [/api/scope-analysis](src/app/api/scope-analysis/route.ts) | JSON with `baseline` and `message`, 256 KiB | Proposed changes and review status |
| [/api/extract-image](src/app/api/extract-image/route.ts) | Multipart `file`, 5 MiB plus 16 KiB envelope allowance | Editable transcript |

## Privacy and security

**Data boundaries.** Document extraction and storage run in the browser. Submitted text reaches the server. Both text routes mask common email and phone patterns before external processing. A rule-only result can follow external requests. Screenshots reach Gemini without text masking. Speech recognition may send audio to the browser provider. External retention policies are outside the team's control.

**Controls.** Provider credentials stay on the server. The app checks browser origins, file signatures where applicable, request sizes, timeouts, Zod schemas and source evidence. Production uses a per-request nonce CSP, framing restrictions and no-store API responses. Backup validation limits size and structural complexity. In-memory rate limits apply per instance. Distributed quotas remain outstanding.

**Trust limits.** Browser data is readable and editable. JSON backups are unencrypted. Answer links contain readable compressed questions and choices. WhatsApp opens a URL containing the reply. Check recipients. Manual approval records cannot authenticate a signer. AI can misinterpret genuine quotes. See [S1 findings and residual risks](docs/S1_SECURITY.md).

## Testing and verification

| Evidence | Result |
| --- | --- |
| R4 local rerun at `fa49311` | 270 tests across 23 files, ESLint, TypeScript, production build and Git whitespace checks passed |
| F6 local Chromium | 72 stage, theme and viewport combinations. Local evidence contains 262 captures and 49 matching pairs. Sampled contrast exceeded the reported targets |
| S1 local review | Both npm audits reported zero known vulnerabilities. Selected Chromium security and workflow checks passed |
| S1 credential review | 82 commits, 454 unique blobs, 42 static and 270 other build artifacts examined. No confirmed configured credential exposure or Critical or High finding |

These engineering checks do not establish customer validation, full accessibility compliance or security certification. The [CI workflow](.github/workflows/ci.yml) targets pushes and pull requests to `main`. The badge does not verify this branch.

## Run locally

Use Node.js 22.12+ on the 22.x line or Node.js 24 and npm. From a clean checkout run

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Without provider keys, initial analysis falls back to server rules. For AI processing, copy [.env.example](.env.example) to `.env.local`, fill in the needed server variables and restart the server. Keep credentials out of Git.

| Variable | Purpose |
| --- | --- |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Gemini text and required for screenshot extraction |
| `GROQ_API_KEY` | Optional text fallback |
| `GEMINI_VISION_MODEL` | Optional screenshot model override |

The text provider code also accepts `GEMINI_API_KEY` as a fallback key and `GEMINI_MODEL` and `GROQ_MODEL` overrides. Stop the dev server before a local production run.

```sh
npm test
npm run lint
npx tsc --noEmit
npm run build
npm start
```

## Known limitations

Review complex-language PDFs visually. Storage depends on the browser profile and available quota. No authenticated approval service or cross-device project sync is provided.

The owner removed the final independent live regression and manual checks from the active list. They remain **unverified**, including deployed AI calls, physical microphone input, full rendered PDF inspection, actual WhatsApp delivery, Safari, Firefox, screen readers and public production HTTP headers. Protected-preview redirects prevented application-header scoring. See the [release evidence](docs/ROUND3_REPORT.md).

## Research and supporting documentation

The business hypothesis is that small fixed-price teams will value a record connecting each change to evidence, cost and approval. Pricing and customer demand remain unvalidated. The separate research report is under revision.

[Engineering report](docs/ROUND3_REPORT.md) · [Progress log](docs/ROUND3_PROGRESS.md) · [Security review](docs/S1_SECURITY.md)

## AI and tools disclosure

### Runtime AI

- Google Gemini is the primary provider for structured text analysis and screenshot transcription.
- Groq is the configured fallback provider for text analysis when available.
- Deterministic server rules and quote/evidence verification supplement provider output; rule-only analysis is available when provider-backed text analysis cannot be used.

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

No `LICENSE` file was present in the repository at the time of inspection. Runtime and development dependencies are listed in `package.json`. Their respective licences should be reviewed before distribution.
