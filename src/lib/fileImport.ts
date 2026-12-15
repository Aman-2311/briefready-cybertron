import { consolidateChatTexts } from "./chatImport";

export const DOCUMENT_ACCEPT = ".pdf,.txt,.eml,.md";
export const DOCUMENT_PRIVACY = "Screenshots go directly to Gemini via the server without masking. PDF text is extracted locally. When you submit for analysis, text may be sent to configured AI providers.";
export const LIMITS = { files: 5, bytes: 10 * 1024 * 1024, pages: 100, chars: 100_000 };
const tooLong = "Extraction exceeds 100,000 characters. Split the documents into smaller parts.";
class ImportError extends Error {}

async function readPdf(file: File, remaining: number, signal?: AbortSignal) {
  const data = new Uint8Array(await file.arrayBuffer());
  if (!new TextDecoder().decode(data.subarray(0, 1024)).includes("%PDF-"))
    throw new ImportError("Invalid PDF. Export a fresh PDF and try again.");
  const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
  if (typeof window !== "undefined") {
    pdf.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url
    ).href;
  }
  signal?.throwIfAborted();
  const task = pdf.getDocument({ data, stopAtErrors: true, useSystemFonts: true });
  let destruction: Promise<void> | undefined;
  const destroy = () => destruction ??= task.destroy();
  const cancel = () => { void destroy().catch(() => {}); };
  let expired = false;
  const timeout = setTimeout(() => { expired = true; cancel(); }, 30_000);
  signal?.addEventListener("abort", cancel, { once: true });
  try {
    const doc = await task.promise;
    if (doc.numPages > LIMITS.pages) throw new ImportError("PDF exceeds 100 pages. Split it before importing.");
    const pages: string[] = [];
    const missing: number[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      signal?.throwIfAborted();
      const page = await doc.getPage(n);
      let line = "";
      let lastY: number | undefined;
      try {
        const reader = page.streamTextContent({ disableNormalization: true }).getReader();
        try {
          while (true) {
            const chunk = await reader.read();
            if (chunk.done) break;
            for (const item of chunk.value.items) {
              if (!("str" in item)) continue;
              const y = item.transform[5];
              const moved = lastY !== undefined && Math.abs(y - lastY) > Math.max(2, item.height * 0.6);
              const part = (moved && !line.endsWith("\n") ? "\n" : "") + item.str + (item.hasEOL ? "\n" : "");
              remaining -= part.length;
              if (remaining < 0) throw new ImportError(tooLong);
              line += part;
              lastY = y;
            }
          }
        } finally {
          // The loading task owns termination. Cancelling here can race the
          // worker's end-of-page message when the character limit is reached.
          reader.releaseLock();
        }
      } finally { page.cleanup(); }
      if (line.trim()) pages.push(line.trim());
      else missing.push(n);
    }
    if (!pages.length) throw new ImportError("No selectable text. For a blank or scanned PDF, export a text-based copy or paste the chat.");
    return { text: pages.join("\n\n"), warning: missing.length
      ? file.name + " has no extractable text on pages " + missing.join(", ") + ". Check for scans or blank pages." : "" };
  } catch (error) {
    if (expired) throw new ImportError("PDF reading timed out. Split the file and try again.");
    if (error instanceof ImportError) throw error;
    if (error instanceof Error && error.name === "PasswordException")
      throw new ImportError("Password-protected PDF. Import an unlocked copy.");
    throw new ImportError("Could not read this PDF. It may be corrupt or unsupported. Export a fresh text-based PDF.");
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", cancel);
    await destroy();
  }
}

export async function importDocuments(files: File[], signal?: AbortSignal) {
  if (!files.length || files.length > LIMITS.files) throw new ImportError("Choose 1 to 5 documents at a time.");
  for (const file of files) {
    if (!/\.(pdf|txt|eml|md)$/i.test(file.name))
      throw new ImportError(file.name + " is unsupported. Choose PDF, TXT, EML or MD files only.");
    if (!file.size) throw new ImportError(file.name + " is empty. Choose a file with text.");
    if (file.size > LIMITS.bytes) throw new ImportError(file.name + " exceeds 10 MB. Split the file before importing.");
  }
  const warnings: string[] = [];
  const documents: string[] = [];
  let remaining = LIMITS.chars;
  const hasPdf = files.some(file => /\.pdf$/i.test(file.name));
  for (const file of files) {
    signal?.throwIfAborted();
    try {
      let text: string;
      if (/\.pdf$/i.test(file.name)) {
        const result = await readPdf(file, remaining, signal);
        text = result.text;
        if (result.warning) warnings.push(result.warning);
      } else {
        const raw = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
        if (raw.includes("\0") || raw.startsWith("%PDF-")) throw new ImportError("Expected UTF-8 text. Check the file extension.");
        if (raw.length > remaining) throw new ImportError(tooLong);
        const cleaned = consolidateChatTexts([raw]).consolidatedText;
        if (!cleaned.trim()) throw new ImportError("No readable messages. Choose a document with text.");
        text = hasPdf ? cleaned : raw;
      }
      remaining -= text.length;
      if (remaining < 0) throw new ImportError(tooLong);
      documents.push(text);
    } catch (error) {
      signal?.throwIfAborted();
      throw new ImportError(file.name + " — " + (error instanceof ImportError ? error.message :
        "Could not open the file. Retry with a text PDF or UTF-8 export."));
    }
  }
  signal?.throwIfAborted();
  // PDF page order must not be changed by timestamp sorting or email header cleanup.
  const text = hasPdf ? documents.join("\n\n") : consolidateChatTexts(documents).consolidatedText;
  if (text.length > LIMITS.chars) throw new ImportError(tooLong);
  return { text, notice: ["Imported " + files.length + " document(s). Review before analysis.", ...warnings].join(" ") };
}
