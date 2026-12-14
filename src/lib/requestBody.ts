// Bound actual bytes even when Content-Length is absent or inaccurate.
export async function readBody(request: Request, limit: number, multipart = false) {
  const fail = (status: number, error: string) => Response.json({ error }, { status });
  const type = request.headers.get("content-type") ?? "";
  const expected = multipart ? "multipart/form-data" : "application/json";
  if (type.split(";")[0].trim().toLowerCase() !== expected)
    return fail(415, "Expected " + expected);
  const length = request.headers.get("content-length");
  if (length !== null && !/^\d+$/.test(length)) return fail(400, "Invalid length.");
  const oversized = () => fail(413, "Request too large.");
  if (Number(length) > limit) return oversized();
  const reader = request.body?.getReader();
  if (!reader) return fail(400, "Missing body.");
  let expired = false;
  const cancel = () => { void reader.cancel().catch(() => {}); };
  const timer = setTimeout(() => { expired = true; cancel(); }, 5000);
  try {
    const bytes = new Uint8Array(limit);
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (expired) return fail(408, "Upload timed out.");
      if (done) break;
      if (size + value.length > limit) { cancel(); return oversized(); }
      bytes.set(value, size);
      size += value.length;
    }
    const body = bytes.subarray(0, size);
    if (multipart) return { form: await new Response(body, { headers: { "Content-Type": type } }).formData() };
    const json: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body));
    return { json };
  } catch {
    return fail(400, "Invalid request body.");
  } finally {
    clearTimeout(timer);
    reader.releaseLock();
  }
}
