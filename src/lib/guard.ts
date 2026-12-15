import { MAX_INPUT_CHARS, MIN_INPUT_CHARS } from "./constants";

export type GuardResult =
  | {
      ok: true;
      /** Normalized original text (used for display and exact quote offsets) */
      cleanText: string;
      /** Same text with emails & phone numbers masked (sent to external AI APIs) */
      llmSafeText: string;
      /** Count of PII items masked so we can audit privacy behavior */
      redactedCount: number;
    }
  | {
      ok: false;
      status: number;
      error: string;
    };

// Matches standard email addresses
const EMAIL_REGEX = /(?<![\p{L}\p{M}\p{N}._%+-])[\p{L}\p{M}\p{N}._%+-]+@[\p{L}\p{M}\p{N}.-]+\.[\p{L}\p{M}]{2,}/gu;

// Matches Indian (+91 98765 43210, 9876543210) & international phone numbers (10-15 digits)
const PHONE_REGEX =
  /(?<!\d)(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?)(?:[\s.-]?\d{2,5}){1,3}\b/g;

export function guardInput(raw: unknown): GuardResult {
  if (typeof raw !== "string") {
    return { ok: false, status: 400, error: "Request text must be a string." };
  }

  // 1. Unicode NFC normalization + strip invisible control chars (keep newlines & tabs)
  const cleanText = raw
    .normalize("NFC")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();

  if (cleanText.length === 0) {
    return {
      ok: false,
      status: 400,
      error: "Please paste a client message first.",
    };
  }

  if (cleanText.length < MIN_INPUT_CHARS) {
    return {
      ok: false,
      status: 400,
      error: "Message is too short to audit. Paste at least a few words.",
    };
  }

  if (cleanText.length > MAX_INPUT_CHARS) {
    return {
      ok: false,
      status: 413,
      error: `Message exceeds the ${MAX_INPUT_CHARS.toLocaleString()}-character limit.`,
    };
  }

  // 2. Mask PII only on the copy sent to external LLMs (original offsets stay intact)
  return { ok: true, cleanText, ...maskPII(cleanText) };
}

export function maskPII(cleanText: string) {
  let redactedCount = 0;
  let llmSafeText = cleanText.replace(EMAIL_REGEX, () => {
    redactedCount += 1;
    return "[EMAIL_REDACTED]";
  });

  llmSafeText = llmSafeText.replace(PHONE_REGEX, (match, offset: number, source: string) => {
    if (/(?:\p{Sc}|\b(?:INR|USD|EUR|GBP|Rs\.?))\s*$/iu.test(source.slice(0, offset)) ||
        /^(?:\d{4}-\d{2}-\d{2}|\d{2}-\d{2}-\d{4})$/.test(match)) return match;
    const digitsOnly = match.replace(/\D/g, "");
    // Avoid masking short numbers like dates or budgets (e.g. "2026" or "15000")
    if (digitsOnly.length < 10 || digitsOnly.length > 15) return match;
    redactedCount += 1;
    return "[PHONE_REDACTED]";
  });

  return { llmSafeText, redactedCount };
}

// Lightweight in-memory sliding-window rate limiter (per server instance)
const RATE_LIMIT_WINDOW_MS = 60_000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 15; // 15 audits/min per IP
const MAX_TRACKED_IPS = 500; // Prevents unbounded memory growth

const ipTimestamps = new Map<string, number[]>();

export function checkRateLimit(ip: string): {
  allowed: boolean;
  retryAfterSec: number;
} {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;

  ip = ip.slice(0, 96);
  if (!ipTimestamps.has(ip) && ipTimestamps.size >= MAX_TRACKED_IPS) {
    for (const [key, times] of ipTimestamps.entries()) {
      if (times[times.length - 1] <= windowStart) ipTimestamps.delete(key);
      else break; // Entries are ordered by most recent accepted request.
    }
  }

  if (!ipTimestamps.has(ip) && ipTimestamps.size >= MAX_TRACKED_IPS) return { allowed: false, retryAfterSec: 60 };
  const recent = (ipTimestamps.get(ip) ?? []).filter((t) => t > windowStart);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = recent[0];
    const retryAfterSec = Math.max(
      1,
      Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000)
    );
    ipTimestamps.set(ip, recent);
    return { allowed: false, retryAfterSec };
  }

  ipTimestamps.delete(ip);
  recent.push(now);
  ipTimestamps.set(ip, recent);
  return { allowed: true, retryAfterSec: 0 };
}
