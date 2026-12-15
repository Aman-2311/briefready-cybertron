import {
  compressToEncodedURIComponent,
  decompressFromEncodedURIComponent,
} from "lz-string";
import { z } from "zod";

export const MAX_QUESTIONS = 12;
export const MAX_OPTIONS = 6;
export const MAX_STRING_LEN = 200;
export const MAX_LINK_LENGTH = 3000;
export const NOT_SURE_LABEL = "Not sure";

export function isUncertaintyOption(value: string): boolean {
  return /^not\s+sure(?:\b|[,;:.!?])/i.test(stripControlChars(value));
}

// Strip ASCII control characters (0x00–0x1F, 0x7F)
export function stripControlChars(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, "").trim();
}

const cleanTextSchema = z
  .string()
  .transform(stripControlChars)
  .pipe(z.string().min(1).max(MAX_STRING_LEN));

const optionalCleanTextSchema = z
  .string()
  .transform(stripControlChars)
  .pipe(z.string().max(MAX_STRING_LEN))
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined));

const optionalWhatsAppNumberSchema = z
  .string()
  .transform((v) => v.replace(/\D/g, ""))
  .pipe(z.string().max(15))
  .optional()
  .transform((v) => (v && v.length >= 7 ? v : undefined));

export const answerLinkQuestionSchema = z.object({
  n: z.number().int().min(1).max(MAX_QUESTIONS),
  q: cleanTextSchema,
  options: z.array(cleanTextSchema).min(1).max(MAX_OPTIONS),
});

export const answerLinkPayloadSchema = z.object({
  v: z.literal(1),
  ref: z.string().regex(/^[0-9A-F]{4}$/),
  from: optionalCleanTextSchema,
  wa: optionalWhatsAppNumberSchema,
  questions: z.array(answerLinkQuestionSchema).min(1).max(MAX_QUESTIONS),
});

export type AnswerLinkQuestion = z.infer<typeof answerLinkQuestionSchema>;
export type AnswerLinkPayload = z.infer<typeof answerLinkPayloadSchema>;

export interface RawQuestionInput {
  question: string;
  options?: string[];
}

/**
 * Deterministic 4-character uppercase hex hash (FNV-1a 32-bit folded to 16-bit)
 * computed solely from the normalized questions and options.
 */
export function computeQuestionsRef(
  questions: Array<{ n: number; q: string; options: string[] }>
): string {
  const canonical = JSON.stringify(
    questions.map((item) => ({
      n: item.n,
      q: item.q,
      options: item.options,
    }))
  );
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const folded = ((hash >>> 16) ^ (hash & 0xffff)) & 0xffff;
  return folded.toString(16).toUpperCase().padStart(4, "0");
}

function normalizeOptions(options?: string[]): string[] {
  const cleaned = (options ?? [])
    .map((o) => stripControlChars(o).slice(0, MAX_STRING_LEN))
    .filter(
      (o) => o.length > 0 && !isUncertaintyOption(o)
    )
    .slice(0, MAX_OPTIONS - 1);

  return [...cleaned, NOT_SURE_LABEL];
}

export function buildAnswerLinkPayload(params: {
  questions: RawQuestionInput[];
  from?: string;
  whatsappNumber?: string;
}): AnswerLinkPayload {
  const normalizedQuestions: AnswerLinkQuestion[] = params.questions
    .map((item) => ({
      q: stripControlChars(item.question).slice(0, MAX_STRING_LEN),
      options: normalizeOptions(item.options),
    }))
    .filter((item) => item.q.length > 0)
    .slice(0, MAX_QUESTIONS)
    .map((item, idx) => ({
      n: idx + 1,
      q: item.q,
      options: item.options,
    }));

  if (normalizedQuestions.length === 0) {
    throw new Error("At least one valid question is required.");
  }

  const ref = computeQuestionsRef(normalizedQuestions);
  const from = params.from
    ? stripControlChars(params.from).slice(0, MAX_STRING_LEN) || undefined
    : undefined;
  const digits = params.whatsappNumber
    ? params.whatsappNumber.replace(/\D/g, "").slice(0, 15)
    : "";
  const wa = digits.length >= 7 ? digits : undefined;

  return answerLinkPayloadSchema.parse({
    v: 1,
    ref,
    ...(from ? { from } : {}),
    ...(wa ? { wa } : {}),
    questions: normalizedQuestions,
  });
}

export function encodeAnswerLink(
  origin: string,
  payload: AnswerLinkPayload
): { url: string; tooLong: boolean; length: number } {
  const validated = answerLinkPayloadSchema.parse(payload);
  const compressed = compressToEncodedURIComponent(JSON.stringify(validated));
  const cleanOrigin = origin.replace(/\/+$/, "");
  const url = `${cleanOrigin}/answer#d=${compressed}`;
  return {
    url,
    tooLong: url.length > MAX_LINK_LENGTH,
    length: url.length,
  };
}

export type DecodeResult =
  | { ok: true; payload: AnswerLinkPayload }
  | { ok: false; error: string };

export function decodeAnswerHash(hash: string): DecodeResult {
  try {
    const rawHash = hash.startsWith("#") ? hash.slice(1) : hash;
    if (rawHash.length > MAX_LINK_LENGTH) return { ok: false, error: "Link too long." };
    const match = rawHash.match(/^d=([A-Za-z0-9+$-]+)$/);
    if (!match || !match[1]) {
      return { ok: false, error: "This link is not valid." };
    }

    const decompressed = decompressFromEncodedURIComponent(match[1]);
    if (!decompressed || decompressed.length > 40000 || compressToEncodedURIComponent(decompressed) !== match[1]) {
      return { ok: false, error: "This link is not valid." };
    }

    const parsedJson: unknown = JSON.parse(decompressed);
    const parsed = answerLinkPayloadSchema.safeParse(parsedJson);
    if (!parsed.success) {
      return { ok: false, error: "This link is not valid." };
    }

    // Verify ref integrity
    const expectedRef = computeQuestionsRef(parsed.data.questions);
    if (parsed.data.questions.some((q, i) => q.n !== i + 1) || parsed.data.ref !== expectedRef) {
      return { ok: false, error: "This link is not valid." };
    }

    return { ok: true, payload: parsed.data };
  } catch {
    return { ok: false, error: "This link is not valid." };
  }
}

export function formatClientReplyText(params: {
  payload: AnswerLinkPayload;
  selectedByNumber: Record<number, number>; // question n -> option index
  notesByNumber: Record<number, string>;
}): string {
  const { payload, selectedByNumber, notesByNumber } = params;
  const lines: string[] = [`BriefReady answers (ref: ${payload.ref})`];
  const codes: string[] = [];

  for (const item of payload.questions) {
    const optIdx = selectedByNumber[item.n];
    if (optIdx === undefined || optIdx < 0 || optIdx >= item.options.length) {
      continue;
    }

    const letter = String.fromCharCode(97 + optIdx); // a, b, c...
    const chosen = item.options[optIdx];
    codes.push(`${item.n}${letter}`);

    if (chosen.toLowerCase() === NOT_SURE_LABEL.toLowerCase()) {
      lines.push(`${item.n}) ${item.q}: ${NOT_SURE_LABEL}`);
    } else {
      lines.push(`${item.n}) ${item.q}: ${letter}) ${chosen}`);
    }
  }

  for (const item of payload.questions) {
    const note = stripControlChars(notesByNumber[item.n] ?? "").slice(
      0,
      MAX_STRING_LEN
    );
    if (note.length > 0) {
      lines.push(`Note on ${item.n}: ${note}`);
    }
  }

  if (codes.length > 0) {
    lines.push(`Code: ${codes.join(" ")}`);
  }

  return lines.join("\n");
}

export function buildWhatsAppReplyUrl(
  replyText: string,
  whatsappNumber?: string
): string {
  const digits = whatsappNumber ? whatsappNumber.replace(/\D/g, "") : "";
  const base = digits.length >= 7 ? `https://wa.me/${digits}` : "https://wa.me/";
  return `${base}?text=${encodeURIComponent(replyText.replace(/[\uD800-\uDFFF]/gu, "\uFFFD"))}`;
}
