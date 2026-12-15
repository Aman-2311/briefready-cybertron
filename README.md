<p align="center">
  <img src="docs/assets/banner.svg" alt="BriefReady banner" width="900">
</p>

<h1 align="center">BriefReady</h1>

<p align="center">Clarity before commitment.</p>

<p align="center">
  <a href="https://github.com/Aman-2311/briefready-cybertron/actions/workflows/ci.yml"><img src="https://github.com/Aman-2311/briefready-cybertron/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
  <img src="https://img.shields.io/badge/Next.js-16.5.1-000000" alt="Next.js 16.5.1">
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6" alt="TypeScript 5">
</p>

**Team Cybertron · CodeElitePune · Round 3**

BriefReady helps freelancers and small fixed-price teams trace requirements to client messages, ask better questions and agree on changes before doing extra work.

[Workflow](#workflow) · [Screenshots](#screenshots) · [Run locally](#run-locally) · [Verification](docs/R5_VERIFICATION.md) · [Engineering report](docs/ROUND3_REPORT.md)

**Round 3 candidate** · `round3-dev` at `80efc68`. The screenshots and results below come from local production builds. [Production](https://briefready-cybertron.vercel.app/) and the [protected branch preview](https://briefready-cybertron-git-round3-dev-amans-projects-e941c7b1.vercel.app/) may serve different revisions. Reconciliation and deployment verification are pending.

## Why BriefReady

A bakery asks for a menu page and a contact form. Later it asks for online payments. Did the quote include checkout? Who agreed to the additional fee? A summary of the latest conversation can lose the original agreement. BriefReady keeps the original wording, open questions and version history together.

## Workflow

| Stage | What you do | What you keep |
| --- | --- | --- |
| **Audit** | Paste a message, dictate or import a conversation. Check highlighted quotes and gaps. | Requirements with source evidence where available |
| **Clarify** | Review ranked questions, send selected questions and check the returned reply against the sent set. | Decisions with reply evidence |
| **Agree** | Edit deliverables, exclusions, budget and timing. Confirm a comparison baseline. | A dated starting version |
| **Compare** | Review a follow-up against the latest baseline, propose fees and timing, then record explicit client approval. | A new approved version alongside earlier snapshots |
| **Deliver** | Check outstanding decisions and export the current brief. | PDF or Markdown for sharing and JSON for backup |

## Screenshots

The landing page uses a simulated bike-shop project. The workspace shows the built-in bakery sample. Its provider label comes from sample data. Follow-up analysis was mocked and client decisions simulated. Open each image for the full-size capture.

| Minimal | Dark |
| --- | --- |
| [![Minimal landing page with product preview](docs/assets/r5/landing-minimal.webp)](docs/assets/r5/landing-minimal.webp) | [![Dark landing page with product preview](docs/assets/r5/landing-dark.webp)](docs/assets/r5/landing-dark.webp) |
| [![Minimal bakery audit showing source and requirements](docs/assets/r5/audit.webp)](docs/assets/r5/audit.webp) | [![Dark bakery audit showing source and requirements](docs/assets/r5/audit-dark.webp)](docs/assets/r5/audit-dark.webp) |

[Mobile landing](docs/assets/r5/landing-mobile.webp) · [Client answer page](docs/assets/r5/questions.webp) · [Proposal](docs/assets/r5/proposal.webp) · [Version comparison](docs/assets/r5/history.webp) · [Full gallery](docs/R5_VERIFICATION.md#product-screenshots)

## Three major Round 3 improvements

### 1. Incremental scope review and version tracking

Follow-ups are checked against the confirmed baseline or latest approved version. Review additions, removals, modifications, exclusion reversals and budget or timeline changes alongside source evidence. Omission alone does not remove scope. Compare saved versions to see how the agreed work evolved.

Choose **Accept for proposal**, **Reject** or **Needs clarification**. Resolve unclear instructions before copying the client-ready request. Review additional fees or fees included in a revised total and any deadline impact. Copying the request leaves the approved version intact. Recording explicit client approval creates the next saved version.

### 2. Chat and document import

Import manually exported WhatsApp-style conversations, TXT, EML, Markdown or selectable-text PDFs. You can also save an email thread as a searchable PDF. Review the extracted text before submitting it for analysis. BriefReady helps identify requirements, deadlines and open questions across the conversation. A selection supports up to five files, 10 MiB each, 100 pages per PDF and 100,000 extracted characters combined. Shorten the request to 3–5,000 characters for analysis.

Screenshot transcription accepts one PNG, JPEG or WebP up to 5 MiB. There is no direct WhatsApp or email account connection.

### 3. Multilingual input and processing

For example, turn a Hinglish conversation into an English brief while keeping the original quotes for review. Input can include English, Hindi, Marathi or mixed-language messages. Choose English, Hinglish, Hindi or Marathi output. Browser speech input offers English (India), Hindi and Marathi locales. Hinglish recognition is best effort. Compare translated labels with original-language evidence. Browser speech support and PDF script rendering vary.

## Features

- Live hints flag vague terms while typing. Server checks combine checklist gaps, dates, amounts and verified quotations.
- Share selected questions by copy or answer link. Check returned answers against the sent set and review conflicts before applying replies.
- Search saved projects, edit briefs, track deliverable completion and revisit version history in Minimal or Dark.
- Download standard or agreed-brief PDFs, Markdown and portable project JSON. Restore preserves existing projects on ID conflicts.

## Architecture

The Next.js App Router serves the landing page, workspace and public answer form. The browser stores projects, sent question sets, replies and scope versions, and generates exports. Route handlers validate submitted requests and call configured providers. The client checks proposed changes against the active project before saving. See the [architecture and evidence model](docs/ROUND3_REPORT.md#r5-architecture).

### Technology stack

Next.js 16.5.1 App Router, React 19, TypeScript and Tailwind CSS power the workspace. Route handlers use the AI SDK and Zod. PDF.js extracts document text, jsPDF generates PDFs and lz-string compresses answer payloads. Vitest runs the automated suite. See [package.json](package.json).

### API overview

| POST route | Request | Result |
| --- | --- | --- |
| [/api/analyze](src/app/api/analyze/route.ts) | JSON with `text` and optional `outputLanguage`, 32 KiB | Requirements, questions and draft |
| [/api/scope-analysis](src/app/api/scope-analysis/route.ts) | JSON with `baseline` and `message`, 256 KiB | Proposed changes and review status |
| [/api/extract-image](src/app/api/extract-image/route.ts) | Multipart `file`, 5 MiB plus 16 KiB envelope allowance | Editable transcript |

## Privacy and security

**Preferences.** Projects stay in the browser profile. A validated Minimal or Dark cookie lets the server choose the initial theme. It carries no project data.

**Data boundaries.** Document extraction and storage run in the browser. Submitted text reaches the server. Both text routes mask common email and phone patterns before external processing. A rule-only result can follow external requests. Screenshots reach Gemini without text masking. Speech recognition may send audio to the browser provider. External retention policies are outside the team's control.

**Controls.** Provider credentials stay on the server. The app checks browser origins, file signatures where applicable, request sizes, timeouts, Zod schemas and source evidence. Production uses a per-request nonce CSP, framing restrictions and no-store API responses. Backup validation limits size and structural complexity. In-memory rate limits apply per instance. Distributed quotas remain outstanding.

**Trust limits.** Browser data is readable and editable. JSON backups are unencrypted. Answer links contain readable compressed questions and choices. WhatsApp opens a URL containing the reply. Check recipients. Manual approval records cannot authenticate a signer. AI can misinterpret genuine quotes. See [S1 findings and residual risks](docs/S1_SECURITY.md).

## Testing and verification

Local verification at `80efc68` passed 290 tests in 25 files, ESLint, TypeScript and the production build. R5 browser checks covered 102 responsive configurations across Chromium, Firefox and WebKit. Final local Lighthouse medians were 99 on mobile and 100 on desktop for both themes.

[Results, methods and limitations](docs/R5_VERIFICATION.md) · [Release checklist](docs/R5_VERIFICATION.md#release-checklist)

These engineering checks do not establish customer validation, full accessibility compliance or security certification. The [CI workflow](.github/workflows/ci.yml) runs on pushes to `main` and `round3-dev` and on pull requests targeting `main`. Check the run for your commit before release.

## Run locally

Use Node.js 24 LTS and its bundled npm. The [runtime file](.nvmrc) also selects Node 24 in CI. With nvm, run `nvm install 24` and `nvm use 24` before installing dependencies. From a clean checkout run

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

Legacy Dark preferences may need one visit to synchronize the cookie. Review provider output against the source. Live deployment checks, physical microphone and device tests, actual WhatsApp delivery, screen-reader evaluation and complete PDF visual review remain outstanding.

## Research and supporting documentation

The business hypothesis is that small fixed-price teams will value a record connecting each change to evidence, cost and approval. Pricing and customer demand remain unvalidated. The separate research report is under revision.

[Engineering report](docs/ROUND3_REPORT.md) · [Progress log](docs/ROUND3_PROGRESS.md) · [Security review](docs/S1_SECURITY.md)

## AI and tools disclosure

### Runtime AI

- Google Gemini is the primary provider for structured text analysis and screenshot transcription.
- Groq is the configured fallback provider for text analysis when available.
- Server rules and quote checks supplement provider output. Initial analysis can fall back to rules. Scope changes may require manual review. Screenshot extraction requires Gemini.

### Development assistance

- OpenAI ChatGPT was used for engineering planning, architecture review, debugging guidance, and QA planning.
- OpenAI Codex was used for implementation and automated testing assistance.

> **Team confirmation required:** Confirm that these tools and uses accurately describe the team's development assistance and satisfy the applicable submission disclosure requirements. No additional tools or team contributions are claimed here.

## Team Members & Roles

| Team member | Responsibility |
| --- | --- |
| Aman Singh | Backend development and server-side functionality |
| Mamta Yadav | Quality assurance, testing and defect reporting |
| Anirudh Garve | Research, documentation and presentation lead |
| Jay Eswalkar | Frontend development, interface design and user experience |

## Licences and credits

No `LICENSE` file was present in the repository at the time of inspection. Runtime and development dependencies are listed in `package.json`. Their respective licences should be reviewed before distribution.
