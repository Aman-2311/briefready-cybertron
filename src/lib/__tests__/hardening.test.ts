import { afterEach, expect, it, vi } from "vitest";
import { POST as image } from "../../app/api/extract-image/route";
import { POST as analyze } from "../../app/api/analyze/route";
import { POST as scope } from "../../app/api/scope-analysis/route";
import { generateText } from "ai";
import { latestRequest } from "../latestRequest";
import { checkRateLimit, maskPII } from "../guard";
import { locateQuoteInText } from "../verify";
import { decodeAnswerHash } from "../answerLink";
import { saveWorkspaceSettings, DEFAULT_SETTINGS } from "../workspaceStore";

vi.mock("ai", () => ({ generateText: vi.fn() }));
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); vi.restoreAllMocks(); });
const post = (body: BodyInit, type?: string) => new Request("http://localhost", {
  method: "POST", body, headers: type ? { "Content-Type": type } : {},
});

it("rejects wrong types, malformed JSON and oversized bodies without a length header", async () => {
  for (const handler of [analyze, scope]) {
    expect((await handler(post("{}"))).status).toBe(415);
    expect((await handler(post("{", "application/json"))).status).toBe(400);
    expect((await handler(post("a".repeat(300000), "application/json"))).status).toBe(413);
  }
  expect((await image(post("bad", "multipart/form-data"))).status).toBe(400);
});

function upload(type = "image/png") {
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array([137,80,78,71,13,10,26,10])], { type }), "chat.png");
  return image(post(form));
}
it("checks image signatures and returns complete editable text with bounded provider attempts", async () => {
  vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "test");
  expect((await upload("image/jpeg")).status).toBe(415);
  const text = "x".repeat(5100);
  vi.mocked(generateText).mockResolvedValueOnce({ text, finishReason: "stop" } as never);
  expect(await (await upload()).json()).toEqual({ text });
  expect(generateText).toHaveBeenCalledWith(expect.objectContaining({ maxRetries: 0, abortSignal: expect.any(AbortSignal) }));
  vi.mocked(generateText).mockResolvedValueOnce({ text, finishReason: "length" } as never);
  expect((await upload()).status).toBe(422);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(generateText).mockRejectedValueOnce(new Error("private content"));
  const response = await upload();
  expect(response.status).toBe(500);
  expect(await response.text()).not.toContain("private content");
  expect(log).not.toHaveBeenCalled();
});

it("preserves dates and prices while masking contact details", () => {
  expect(maskPII("INR 1234567890, 2027-02-15, call 9876543210").llmSafeText)
    .toBe("INR 1234567890, 2027-02-15, call [PHONE_REDACTED]");
});
it("rejects quotes skipping a negation", () => {
  expect(locateQuoteInText("We do not need payment integration", "We do need payment integration")).toBeNull();
});
it("rejects malformed and oversized links", () => {
  for (const hash of ["#d=%%%","d=abc&d=abc","d=" + "a".repeat(3001)]) expect(decodeAnswerHash(hash).ok).toBe(false);
});
it("surfaces failed preference writes", () => {
  expect(() => saveWorkspaceSettings(DEFAULT_SETTINGS, { getItem: () => null, removeItem: vi.fn(),
    setItem: () => { throw new Error("quota"); } })).toThrow("quota");
});
it("ignores stale success and failure while a newer project is loading", async () => {
  const generation = { current: 0 };
  const apply = vi.fn(), failed = vi.fn(), finish = vi.fn();
  const run = (load: () => Promise<string>) => latestRequest(generation, load, apply, failed, finish);
  const old = run(async () => "old");
  const error = run(async () => { throw new Error(); });
  let resolve!: (value: string) => void;
  const current = run(() => new Promise<string>(done => { resolve = done; }));
  await Promise.all([old, error]);
  expect(apply).not.toHaveBeenCalled();
  expect(failed).not.toHaveBeenCalled();
  expect(finish).not.toHaveBeenCalled();
  resolve("current");
  await current;
  expect(apply).toHaveBeenCalledWith("current");
  expect(finish).toHaveBeenCalledTimes(1);
});

it("caps tracked identities and admits new ones after expiry", () => {
  vi.useFakeTimers();
  vi.advanceTimersByTime(61000);
  for (let n = 0; n < 500; n++) expect(checkRateLimit(String(n)).allowed).toBe(true);
  expect(checkRateLimit("overflow").allowed).toBe(false);
  vi.advanceTimersByTime(61000);
  expect(checkRateLimit("overflow").allowed).toBe(true);
});
