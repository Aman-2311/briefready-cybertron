import { NextResponse } from "next/server";
import { AuditResultSchema, type AuditResult } from "@/lib/schema";
import { guardInput, checkRateLimit } from "@/lib/guard";
import { detectVagueWords } from "@/lib/vague";
import { runPrescan } from "@/lib/prescan";
import { detectProjectType, type ProjectType } from "@/lib/detectType";
import { extractWithFailover, toRawCandidates } from "@/lib/llm";
import { verifyExtractedItems } from "@/lib/verify";
import { analyzeGaps, getApplicableChecklist } from "@/lib/gaps";
import { buildQuestions } from "@/lib/questions";
import { buildBriefDraft } from "@/lib/brief";

export const maxDuration = 30;

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

export async function POST(request: Request) {
  // 1. Per-IP rate limit
  const ip = getClientIp(request);
  const limit = checkRateLimit(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Please wait ${limit.retryAfterSec}s and try again.` },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSec) },
      }
    );
  }

  // 2. Parse JSON safely
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const rawText =
    typeof body === "object" && body !== null && "text" in body
      ? (body as { text: unknown }).text
      : undefined;

  // 3. Input guard (normalize, cap length, mask PII for LLM)
  const guarded = guardInput(rawText);
  if (!guarded.ok) {
    return NextResponse.json(
      { error: guarded.error },
      { status: guarded.status }
    );
  }

  const { cleanText, llmSafeText } = guarded;

  // 4. Deterministic rule pass (vague words, prescan facts/tensions, initial project type)
  const vagueHits = detectVagueWords(cleanText);
  const prescan = runPrescan(cleanText);
  const detected = detectProjectType(cleanText);
  const initialChecklistKeys = getApplicableChecklist(
    detected.projectType,
    cleanText
  ).map((c) => c.key);

  // 5. 3-tier AI extraction (Gemini -> Groq -> Rule-Only)
  const llmRun = await extractWithFailover(
    llmSafeText,
    detected.projectType,
    initialChecklistKeys
  );

  // Trust keyword detector when high-confidence; let AI refine when keyword guess was low
  const finalProjectType: ProjectType =
    detected.confidence === "low" && llmRun.extraction
      ? llmRun.extraction.projectType
      : detected.projectType;

  // 6. Verify every AI quote against originalText (demotes hallucinations)
  const verified = verifyExtractedItems(
    cleanText,
    toRawCandidates(llmRun.extraction)
  );

  // 7. Gap analysis against data/checklists.json + feature triggers
  const gaps = analyzeGaps({
    cleanText,
    projectType: finalProjectType,
    verifiedItems: verified.items,
    vagueHits,
    prescan,
    isRuleOnly: llmRun.mode === "rule-only",
  });

  // 8. Build ranked plain-English client questions
  const questions = buildQuestions(
    gaps.missingChecklistItems,
    gaps.vagueByDecisionKey
  );

  // 9. Build final brief from pure code template (Confirmed items only)
  const brief = buildBriefDraft(finalProjectType, gaps.items);

  // 10. Validate final response against Zod schema before sending to browser
  const payload: AuditResult = AuditResultSchema.parse({
    originalText: cleanText,
    projectType: finalProjectType,
    mode: llmRun.mode,
    warning: llmRun.warning,
    items: gaps.items,
    questions,
    brief,
  });

  return NextResponse.json(payload, { status: 200 });
}