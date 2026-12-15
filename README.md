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

[Workflow](#workflow) · [Screenshots](#screenshots) · [Run locally](#run-locally) · [Verification](docs/R6_VERIFICATION.md) · [Engineering report](docs/ROUND3_REPORT.md)

[Repository](https://github.com/Aman-2311/briefready-cybertron) · [R6 release `eb41296`](https://github.com/Aman-2311/briefready-cybertron/commit/eb41296d36aa2722a94b27ead3fc69ac9d229e2d) · [Open BriefReady](https://briefready-cybertron.vercel.app/) · The project owner confirmed the production deployment was **Ready**.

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

## The R6 workspace

Start in **Workbench** with a client name and a conversation. Try a sample or type directly into the editor. On desktop, the input tools sit beside your draft. On mobile, they stack below it.

- **Documents** — Drop a PDF, TXT, EML or MD file or browse for files. Import replaces the draft with an editable preview.
- **Screenshots** — Paste, drop or upload an image. Extracted text joins your draft. The server sends screenshots to Gemini without masking.
- **Dictation** — Select a recognition language, start the microphone and stop to review the transcript. Your browser may send audio to its speech provider.

Choose the brief language separately. Use **Review request** or **Ctrl+Enter** when ready. Submitted text may reach configured AI providers.

Use **Projects** to search saved work and check its version, **Import & Export** for backups and **Settings** for preferences. The theme switch beside the logo carries the landing page’s Minimal and Dark styles into the workspace. Projects stay in this browser.

## Screenshots

Open either capture for the full-size view. These local screenshots use synthetic data. The bakery audit uses sample results. The Demo Cycles previews use mocked analysis and simulated client decisions.

| Minimal | Dark |
| --- | --- |
| [![Minimal workbench with editor and input tools](docs/assets/r6/workbench-minimal.webp)](docs/assets/r6/workbench-minimal.webp) | [![Dark workbench with editor and input tools](docs/assets/r6/workbench-dark.webp)](docs/assets/r6/workbench-dark.webp) |
| [Full landing page](docs/assets/r6/landing-minimal.webp) · [Mobile composer](docs/assets/r6/mobile-minimal.webp) · [Requirements audit](docs/assets/r6/requirements-minimal.webp) | [Full landing page](docs/assets/r6/landing-dark.webp) · [Mobile composer](docs/assets/r6/mobile-dark.webp) · [Requirements audit](docs/assets/r6/requirements-dark.webp) |

[Explore the R6 workflow gallery](docs/R6_VERIFICATION.md#product-screenshots) · [Historical R5 gallery](docs/R5_VERIFICATION.md#product-screenshots)

## Three major Round 3 improvements

### 1. Chat Import & PDF Based Analysis

Import manually exported WhatsApp-style conversations, TXT, EML, Markdown or selectable-text PDFs. You can also save an email thread as a searchable PDF. Review the extracted text before submitting it for analysis. BriefReady helps identify requirements, deadlines and open questions across the conversation. A selection supports up to five files, 10 MiB each, 100 pages per PDF and 100,000 extracted characters combined. Analysis accepts 3 to 5,000 characters per request.

Screenshot transcription accepts one PNG, JPEG or WebP up to 5 MiB. There is no direct WhatsApp or email account connection.

### 2. Multilingual Voice Detection

For example, turn a Hinglish conversation into an English brief while keeping the original quotes for review. Input can include English, Hindi, Marathi or mixed-language messages. Choose English, Hinglish, Hindi or Marathi output. For dictation, select English (India), Hindi or Marathi in the speech recognition menu. Hinglish recognition is best effort. Compare translated labels with original-language evidence. Browser speech support and PDF script rendering vary.

### 3. Scope Change Detection & Tracking

Follow-ups are checked against the confirmed baseline or latest approved version. Review additions, removals, modifications, exclusion reversals and budget or timeline changes alongside source evidence. Omission alone does not remove scope. Compare saved versions to see how the agreed work evolved.

Choose **Accept for proposal**, **Reject** or **Needs clarification**. Resolve unclear instructions before copying the client-ready request. Review additional fees or fees included in a revised total and any deadline impact. Copying the request leaves the approved version intact. Recording explicit client approval creates the next saved version.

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

R6 passed **294 tests across 26 files** on Node.js 24 LTS. GitHub Actions passed on [round3-dev #44](https://github.com/Aman-2311/briefready-cybertron/actions/runs/49537860409) and [main #45](https://github.com/Aman-2311/briefready-cybertron/actions/runs/49538548834).

The local checks covered 88 result-screen configurations and 20 representative axe scans with zero reported violations. Local Lighthouse medians reached 100 in all four categories for both themes on mobile and desktop, with zero layout shift. Production performance was not measured. The automated browser checks simulated AI analysis, screenshot extraction and voice recognition.

**Owner-reported manual verification.** After those checks, the project owner confirmed that a physical microphone worked for dictation and manually verified scope changes and other product interactions.

[R6 evidence and limitations](docs/R6_VERIFICATION.md) · [Historical R5 verification](docs/R5_VERIFICATION.md)

These engineering checks do not establish customer validation, full accessibility compliance or security certification. The [CI workflow](.github/workflows/ci.yml) runs on pushes to `main` and `round3-dev` and on pull requests targeting `main`. Check the run for your commit before release.

## Run locally

Install Git and Node.js 24 LTS, which includes npm. The [runtime file](.nvmrc) also selects Node 24 in CI. If you use nvm, run `nvm install 24` and `nvm use 24`.

Open a terminal in the folder where you want to download the project and run these commands in order.

```bash
git clone https://github.com/Aman-2311/briefready-cybertron.git
cd briefready-cybertron
npm ci
npm run dev
```

Leave the terminal running and open [http://localhost:3000](http://localhost:3000) in your browser.

**Without provider keys**, initial analysis uses deterministic server rules to flag vague wording, dates, amounts and checklist gaps. Follow-ups may require manual review.

### Optional AI setup

Configure Gemini or Groq for AI-assisted text analysis and scope change detection. **Screenshot extraction requires Gemini.**

Stop the server with **Ctrl+C**. From the project folder, copy [.env.example](.env.example) using the command for your platform. Skip this step if `.env.local` already exists.

**Windows PowerShell**

```powershell
Copy-Item .env.example .env.local
```

**macOS/Linux**

```bash
cp .env.example .env.local
```

Add your keys to `.env.local` and restart with `npm run dev`. Keep credentials out of Git.

| Variable | Purpose |
| --- | --- |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Gemini text analysis and required key for screenshot extraction |
| `GEMINI_API_KEY` | Text only, used when `GOOGLE_GENERATIVE_AI_API_KEY` is unset |
| `GROQ_API_KEY` | Groq text analysis when Gemini is unavailable |
| `GEMINI_MODEL`, `GROQ_MODEL` | Optional text model overrides |
| `GEMINI_VISION_MODEL` | Optional screenshot model override |

### Local checks and production build

Stop the development server with **Ctrl+C** before running these commands.

```sh
npm test
npm run lint
npx tsc --noEmit
npm run build
npm start
```

## Known limitations

Review complex-language PDFs visually. Storage depends on the browser profile and available quota. No authenticated approval service or cross-device project sync is provided.

Legacy Dark preferences may need one visit to synchronize the cookie. Review provider output against the source. Live-provider behavior, production performance, broader physical-device testing, actual WhatsApp delivery, screen-reader evaluation and complete PDF visual review remain outstanding.

## Research and supporting documentation

The business hypothesis is that small fixed-price teams will value a record connecting each change to evidence, cost and approval. The completed research and business validation report is included in the final 24-page Round 3 submission PDF. Pricing and customer demand remain unvalidated.

[Engineering report](docs/ROUND3_REPORT.md) · [Progress log](docs/ROUND3_PROGRESS.md) · [Security review](docs/S1_SECURITY.md)

## AI and tools disclosure

### Runtime AI

- Google Gemini is the primary provider for structured text analysis and screenshot transcription.
- Groq is the configured fallback provider for text analysis when available.
- Server rules and quote checks supplement provider output. Initial analysis can fall back to rules. Scope changes may require manual review. Screenshot extraction requires Gemini.

### Development assistance

- OpenAI ChatGPT was used for engineering planning, architecture review, debugging guidance, and QA planning.
- OpenAI Codex was used for implementation and automated testing assistance.

## Team Members & Roles

| Team member | Responsibility |
| --- | --- |
| Aman Singh | Backend development and server-side functionality |
| Mamta Yadav | Quality assurance, testing and defect reporting |
| Anirudh Garve | Research, documentation and presentation lead |
| Jay Eswalkar | Frontend development, interface design and user experience |

## Licences and credits

No `LICENSE` file was present in the repository at the time of inspection. Runtime and development dependencies are listed in `package.json`. Their respective licences should be reviewed before distribution.
