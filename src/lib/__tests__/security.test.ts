import { escapeBriefMarkdown } from "../exportFeedback";
import { afterEach, expect, it, vi } from "vitest";
import { generateText } from "ai";
import { POST as analyze } from "../../app/api/analyze/route";
import { POST as scope } from "../../app/api/scope-analysis/route";
import { POST as image } from "../../app/api/extract-image/route";
import { clientIdentity, guardApi } from "../apiGuard";
import { buildWhatsAppReplyUrl, computeQuestionsRef, decodeAnswerHash } from "../answerLink";
import { compressToEncodedURIComponent } from "lz-string";
import { LlmExtractionSchema } from "../llm";
import { restoreProjectBackup } from "../workspaceStore";
import { config } from "zod/v4/core";

it("disables Zod dynamic compilation in browser startup", async () => {
  const previous = config().jitless;
  try {
    await import("../../instrumentation-client");
    expect(config().jitless).toBe(true);
  } finally {
    config({ jitless: previous });
  }
});

vi.mock("ai", () => ({ generateText: vi.fn(), Output: { object: vi.fn() } }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.useRealTimers();
});

const post = (body: unknown, headers = {}) => new Request("https://studio.test", {
  method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json", ...headers },
});

it("rejects foreign browser submissions before parsing or provider work", async () => {
  for (const handler of [analyze, scope, image]) {
    for (const headers of [{ origin: "https://elsewhere.test" }, { origin: "null" }, { "sec-fetch-site": "same-site" }]) {
      expect((await handler(post({}, headers))).status).toBe(403);
    }
  }
  expect(generateText).not.toHaveBeenCalled();
});

it("uses one validated Vercel identity only inside the deployment boundary", () => {
  const headers = new Headers({ "x-forwarded-for": "192.0.2.2", "x-vercel-forwarded-for": "192.0.2.1" });
  vi.stubEnv("VERCEL", undefined);
  expect(clientIdentity(headers)).toBe("shared");
  vi.stubEnv("VERCEL", "1");
  expect(clientIdentity(headers)).toBe("192.0.2.1");
  headers.append("x-vercel-forwarded-for", "192.0.2.3");
  expect(clientIdentity(headers)).toBe("shared");
});

it("shares text quotas and supplies retry timing", () => {
  vi.useFakeTimers();
  vi.advanceTimersByTime(61_000);
  const req = post({}, { origin: "https://studio.test" });
  for (let i = 0; i < 15; i++) expect(guardApi(req, "text")).toBeUndefined();
  const blocked = guardApi(req, "text");
  expect(blocked?.status).toBe(429);
  expect(blocked?.headers.get("retry-after")).toBe("60");
  expect(guardApi(req, "image")).toBeUndefined();
  vi.advanceTimersByTime(61_000);
  expect(guardApi(req, "text")).toBeUndefined();
});

it("masks both text paths through both SDK calls and keeps diagnostics generic", async () => {
  vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "mock");
  vi.stubEnv("GROQ_API_KEY", "mock");
  vi.mocked(generateText).mockRejectedValue(new Error("private diagnostic"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const text = "Website for आशा@example.org. Budget ₹45,000. Call +91 98765 43210";
  const result = await analyze(post({ text }));
  expect(await result.json()).toMatchObject({ originalText: text.normalize("NFC"), mode: "rule-only" });
  const baseline = { projectId: "local-only", version: 1, requirements: [
    { id: "one", area: "requirement", value: "Contact आशा@example.org. Budget ₹45,000" },
  ] };
  const response = await scope(post({ baseline, message: "Call +91 98765 43210" }));
  expect(await response.json()).toMatchObject({ reviewRequired: true });
  expect(generateText).toHaveBeenCalledTimes(4);
  for (const [call] of vi.mocked(generateText).mock.calls) {
    expect(call.prompt).toContain("[EMAIL_REDACTED]");
    expect(call.prompt).toContain("[PHONE_REDACTED]");
    expect(call.prompt).toContain("₹45,000");
    expect(call.prompt).not.toMatch(/local-only|example|98765|आशा/);
    expect(call).toMatchObject({ maxRetries: 0, maxOutputTokens: 8192, abortSignal: expect.any(AbortSignal) });
  }
  expect(JSON.stringify(log.mock.calls)).not.toMatch(/private diagnostic|example|98765/);
});

it("bounds model fields before using them for verification", () => {
  expect(LlmExtractionSchema.safeParse({ detectedLanguage: "x".repeat(121), projectType: "website",
    items: [], localizedQuestions: [] }).success).toBe(false);
});

it("rejects excessive backup depth and width before accessing storage", () => {
  const storage = { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn() };
  for (const input of ["[".repeat(35) + "]".repeat(35), JSON.stringify(Array(10001).fill(null))]) {
    expect(() => restoreProjectBackup(input, storage)).toThrow(/complex/);
  }
  expect(storage.getItem).not.toHaveBeenCalled();
  expect(storage.setItem).not.toHaveBeenCalled();
});

it("rejects nonsequential questions even with a matching reference", () => {
  const questions = [{ n: 2, q: "When?", options: ["Later"] }];
  const link = compressToEncodedURIComponent(JSON.stringify({ v: 1, questions, ref: computeQuestionsRef(questions) }));
  expect(decodeAnswerHash("#d=" + link).ok).toBe(false);
});

it("keeps split Unicode pairs from crashing the WhatsApp preview", () => {
  expect(buildWhatsAppReplyUrl("hello\ud83d")).toBe("https://wa.me/?text=hello%EF%BF%BD");
  expect(buildWhatsAppReplyUrl("😀")).toContain(encodeURIComponent("😀"));
});

it("escapes external markup in Markdown without changing task markers or currency", () => {
  expect(escapeBriefMarkdown("- [x] ₹45,000\n<b>हिंदी</b> ![image](example)"))
    .toBe("- [x] ₹45,000\n&lt;b>हिंदी&lt;/b> !\\[image](example)");
});
