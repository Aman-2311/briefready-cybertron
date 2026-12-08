# BriefReady — Client Request Auditor

> **From vague requests to verified project scope.**  
> Built by **Team Cybertron** for **HackWithPune Round 2**.

**Live Demo:** https://briefready-cybertron.vercel.app  
**Repository:** https://github.com/Aman-2311/briefready-cybertron

---

## Problem
Freelancers and small studios routinely receive unstructured client messages across WhatsApp, email, and voice calls (*"make a modern site like Swiggy, simple, before the festival, low budget"*). Jumping straight into quoting or building from ambiguous requests causes scope creep, missed expectations, and unpaid rework.

## What BriefReady Does
BriefReady audits messy client requests into **Confirmed Requirements**, **Unclear Wording & Contradictions**, **Missing Decisions**, **Prioritized Client Questions**, and an **Editable Project Brief + PDF** — without inventing requirements.

### Shipped Features
* **Quote-Verified Evidence Engine (`verify.ts`):** Every AI-extracted claim is checked against the exact original client text. Unverified or fabricated quotes are automatically demoted to `Missing` (`Needs review`).
* **3-Tier Resilient Backend (`llm.ts`):** Google Gemini (`gemini-3.5-flash-lite`) → automatic Groq failover (`openai/gpt-oss-20b`) → deterministic **Rule-Only** fallback so the app stays usable even if external AI APIs are down.
* **Multilingual & Code-Mixed Analysis:** Accepts English, Hinglish, Hindi, and Marathi requests, preserves exact verbatim quotes in their original script, and outputs structured briefs/questions in the user's chosen language.
* **Voice Input & Chat Import:** Dictate requests directly via browser microphone (Web Speech API: EN/Hinglish, Hindi, Marathi) or import & chronologically consolidate exported WhatsApp/email `.txt` threads.
* **Interactive Scope Workbench:** Scope Readiness Meter, inline Add/Edit/Delete for prioritized questions, checkable Confirmed Deliverables (kept visibly separate from unconfirmed suggestions), Exclusions & Notes, one-click Copy, and **Start New Analysis** without refresh.
* **Live Edited PDF Export (`pdfExport.ts`):** Generates a branded PDF directly from the user's *current* edited brief, checked deliverables, and edited questions.
* **Privacy & Guardrails (`guard.ts`):** Stateless (no database logging of client text), per-IP rate limiting, prompt-injection delimiters (`<client_request>`), and automatic email/phone redaction before external LLM calls.

---

## Architecture Pipeline

```text
Input (Paste / Mic / WhatsApp .txt)
  └─> guard.ts (normalize, length cap, rate limit, PII redaction)
        ├─> vague.ts (English/Hinglish/Hindi/Marathi vague lexicon)
        ├─> prescan.ts (dates, budgets, scope contradictions)
        ├─> detectType.ts (Zod-validated checklists.json + feature triggers)
        └─> llm.ts (Gemini -> Groq -> Rule-Only, Zod Output.object)
              └─> verify.ts (exact substring & Indic-safe quote verification)
                    └─> gaps.ts -> questions.ts -> brief.ts (pure TS template)
                          └─> UI Workbench + Live Edited PDF Export