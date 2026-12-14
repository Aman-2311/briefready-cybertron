import { readBody } from "@/lib/requestBody";
import { z } from "zod";
import { checkRateLimit, guardInput } from "@/lib/guard";
import { analyzeFollowUp, baselineSchema } from "@/lib/scopeAnalysis";

export const maxDuration = 30;

const bodySchema = z.object({ baseline: baselineSchema, message: z.string() });

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    request.headers.get("x-real-ip") || "unknown";
  const limit = checkRateLimit(ip);
  if (!limit.allowed) return Response.json({ error: "Too many requests." }, {
    status: 429, headers: { "Retry-After": String(limit.retryAfterSec) },
  });
  const input = await readBody(request, 256 * 1024);
  if (input instanceof Response) return input;
  const body = bodySchema.safeParse(input.json);
  if (!body.success) return Response.json({ error: "Invalid scope request." }, { status: 400 });
  const guarded = guardInput(body.data.message);
  if (!guarded.ok) return Response.json({ error: guarded.error }, { status: guarded.status });
  return Response.json(await analyzeFollowUp(body.data.baseline, guarded.cleanText));
}
