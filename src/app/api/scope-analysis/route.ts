import { guardApi } from "@/lib/apiGuard";
import { readBody } from "@/lib/requestBody";
import { z } from "zod";
import { guardInput } from "@/lib/guard";
import { analyzeFollowUp, baselineSchema } from "@/lib/scopeAnalysis";

export const maxDuration = 30;

const bodySchema = z.object({ baseline: baselineSchema, message: z.string() });

export async function POST(request: Request) {
  const rejected = guardApi(request, "text");
  if (rejected) return rejected;

  const input = await readBody(request, 256 * 1024);
  if (input instanceof Response) return input;
  const body = bodySchema.safeParse(input.json);
  if (!body.success) return Response.json({ error: "Invalid scope request." }, { status: 400 });
  const guarded = guardInput(body.data.message);
  if (!guarded.ok) return Response.json({ error: guarded.error }, { status: guarded.status });
  return Response.json(await analyzeFollowUp(body.data.baseline, guarded.cleanText));
}
