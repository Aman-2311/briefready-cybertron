import { readBody } from "@/lib/requestBody";
import { NextResponse } from "next/server";
import {
  AuditResultSchema,
  OutputLanguageSchema,
  type OutputLanguage,
} from "@/lib/schema";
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
      {
        error: `Too many requests. Please wait ${limit.retryAfterSec}s and try again.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSec) },
      }
    );
  }

  // 2. Parse JSON safely
  const input = await readBody(request, 32 * 1024);
  if (input instanceof Response) return input;
  const body = input.json;

  const bodyObj =
    typeof body === "object" && body !== null
      ? (body as Record<string, unknown>)
      : {};

  // Parse requested output language (defaults safely to English)
  const langParsed = OutputLanguageSchema.safeParse(bodyObj.outputLanguage);
  const outputLanguage: OutputLanguage = langParsed.success
    ? langParsed.data
    : "English";

  // 3. Input guard (normalize, cap length, mask PII for LLM)
  const guarded = guardInput(bodyObj.text);
  if (!guarded.ok) {
    return NextResponse.json(
      { error: guarded.error },
      { status: guarded.status }
    );
  }

  const { cleanText, llmSafeText } = guarded;

  // 4. Deterministic rule pass
  const vagueHits = detectVagueWords(cleanText);
  const prescan = runPrescan(cleanText);
  const detected = detectProjectType(cleanText);
  const initialChecklist = getApplicableChecklist(
    detected.projectType,
    cleanText
  );

  // 5. 3-tier multilingual AI extraction (Gemini -> Groq -> Rule-Only)
  const llmRun = await extractWithFailover(
    llmSafeText,
    detected.projectType,
    initialChecklist,
    outputLanguage
  );

  // Let AI override low-confidence guesses (essential for pure Hindi/Marathi inputs)
  const finalProjectType: ProjectType =
    detected.confidence === "low" && llmRun.extraction
      ? llmRun.extraction.projectType
      : detected.projectType;

  const detectedLanguage =
    llmRun.extraction?.detectedLanguage?.trim() || "Uncertain";

  // 6. Verify every AI quote verbatim against originalText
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

  // 8. Build ranked client questions (localized when non-English output is requested)
  const questions = buildQuestions(
    gaps.missingChecklistItems,
    gaps.vagueByDecisionKey,
    llmRun.extraction?.localizedQuestions ?? []
  );

  // 9. Build final brief from pure code template (Confirmed items only)
  const brief = buildBriefDraft(finalProjectType, gaps.items);

  // 10. Validate final response against Zod schema before returning
  const payload = AuditResultSchema.safeParse({
    originalText: cleanText,
    projectType: finalProjectType,
    detectedLanguage,
    outputLanguage,
    mode: llmRun.mode,
    warning: llmRun.warning,
    items: gaps.items,
    questions,
    brief,
  });

  if (!payload.success) return NextResponse.json({ error: "Could not verify analysis." }, { status: 502 });
  return NextResponse.json(payload.data, { status: 200 });
}
