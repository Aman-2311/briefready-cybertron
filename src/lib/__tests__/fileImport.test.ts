import { describe, expect, it } from "vitest";
import { jsPDF } from "jspdf";
import { importDocuments, LIMITS } from "../fileImport";
import { guardInput } from "../guard";

function pdf(pages: string[], locked = false) {
  const doc = new jsPDF(locked ? { encryption: { userPassword: "secret", ownerPassword: "owner" } } : {});
  doc.setFontSize(10);
  pages.forEach((text, index) => {
    if (index) doc.addPage();
    if (text) doc.text(text, 10, 12);
    else doc.rect(10, 12, 8, 8);
  });
  return new File([doc.output("arraybuffer")], "chat.PDF", { type: "application/pdf" });
}
const file = (text: string, name = "chat.txt") => new File([text], name);

describe("real PDF.js extraction from synthetic files", () => {
  it("reads Unicode, line breaks and pages in source order", async () => {
    const result = await importDocuments([pdf(["Café: first\nClient: second", "Third page message"])]);
    expect(result.text).toBe("Café: first\nClient: second\n\nThird page message");
  });

  it("retains readable pages and warns about missing text", async () => {
    const result = await importDocuments([pdf(["First", "", "Last"])]);
    expect(result.text).toBe("First\n\nLast");
    expect(result.notice).toContain("pages 2");
  });

  it("rejects graphics without text", async () => {
    await expect(importDocuments([pdf([""])])).rejects.toThrow(/scanned/);
  });

  it("rejects an image-only page without OCR", async () => {
    const doc = new jsPDF();
    doc.addImage({ data: new Uint8ClampedArray([20, 40, 60, 255]), width: 1, height: 1 },
      "RGBA", 10, 10, 40, 40);
    await expect(importDocuments([new File([doc.output("arraybuffer")], "scan.pdf")])).rejects.toThrow(/scanned/);
  });

  it("keeps long PDF previews and rejects excessive PDF output", async () => {
    const page = Array(40).fill("A".repeat(60)).join("\n");
    const preview = await importDocuments([pdf([page, page, page])]);
    expect(preview.text).toBe([page, page, page].join("\n\n"));
    await expect(importDocuments([pdf(Array(45).fill(page))])).rejects.toThrow(/100,000/);
  });

  it("explains password protection", async () => {
    await expect(importDocuments([pdf(["Locked"], true)])).rejects.toThrow(/unlocked/);
  });

  it("rejects broken PDF data", async () => {
    await expect(importDocuments([file("%PDF-1.7\nbroken", "broken.pdf")])).rejects.toThrow(/corrupt/);
  });

  it("checks the PDF page cap", async () => {
    await expect(importDocuments([pdf(Array(LIMITS.pages + 1).fill("a"))])).rejects.toThrow(/100 pages/);
  });

  it("combines PDF, TXT, MD and EML without losing multilingual content", async () => {
    const result = await importDocuments([file("हिंदी संदेश"), pdf(["Budget INR 45,000"]),
      file("मराठी मजकूर", "chat.md"), file("From: Ana\n\nNeed delivery", "chat.eml")]);
    expect(result.text).toBe("हिंदी संदेश\n\nBudget INR 45,000\n\nमराठी मजकूर\n\nAna: Need delivery");
  });
});

describe("document selection and editable preview", () => {
  it("keeps the complete over-limit preview while the API guard rejects it", async () => {
    const text = "a".repeat(5001);
    expect((await importDocuments([file(text)])).text).toBe(text);
    expect(guardInput(text).ok).toBe(false);
  });

  it("rejects unsupported mixed selections without reading the valid file", async () => {
    await expect(importDocuments([file("valid"), file("ignored", "image.jpg")])).rejects.toThrow(/image.jpg/);
  });

  it("rejects empty or mislabeled content", async () => {
    for (const bad of [file(""), file("   "), file("\0binary"), file("hello", "chat.pdf")]) {
      await expect(importDocuments([bad])).rejects.toThrow();
    }
  });

  it("enforces file, byte and aggregate text bounds", async () => {
    await expect(importDocuments(Array(6).fill(file("x")))).rejects.toThrow(/5 documents/);
    await expect(importDocuments([new File([new ArrayBuffer(LIMITS.bytes + 1)], "big.txt")])).rejects.toThrow(/10 MB/);
    await expect(importDocuments([file("a".repeat(60000)), file("b".repeat(50000))])).rejects.toThrow(/100,000/);
  });

  it("cannot return an obsolete preview after cancellation", async () => {
    const controller = new AbortController();
    const pending = importDocuments([file("old draft")], controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });
});
