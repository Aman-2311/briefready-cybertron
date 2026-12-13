import { describe, expect, it } from "vitest";
import {
  buildAgreedBriefPdfDoc,
  hasNonLatinText,
  sanitizeForLatinPdf,
  type AgreedBriefPdfInput,
} from "../pdfExport";

describe("Agreed Brief PDF export", () => {
  it("generates an English PDF without throwing", () => {
    const input: AgreedBriefPdfInput = {
      projectTitle: "Pune Bakery Website",
      date: "2026-12-09",
      version: "v2",
      agreedWithClient: [
        {
          decision: "Deadline",
          answer: "within 1 month",
          source: "Client's WhatsApp reply (pasted)",
          date: "2026-12-09",
          quote: "1) Deadline: b) within 1 month",
        },
      ],
      confirmedFromOriginal: [
        { label: "Online cake order inquiry form", quote: "people should be able to order cakes" },
      ],
      stillToBeConfirmed: ["Domain and hosting ownership"],
    };

    expect(() => {
      const { doc, containsNonLatinNotice } = buildAgreedBriefPdfDoc(input);
      expect(containsNonLatinNotice).toBe(false);
      expect(doc.output("arraybuffer").byteLength).toBeGreaterThan(0);
    }).not.toThrow();
  });

  it("flags and visibly replaces non-Latin text", () => {
    const input: AgreedBriefPdfInput = {
      projectTitle: "Bakery Site",
      date: "2026-12-09",
      version: "v2",
      agreedWithClient: [
        {
          decision: "वेबसाइट के लिए फ़ोटो तैयार हैं?",
          answer: "हाँ, तैयार हैं",
          source: "Client's WhatsApp reply (pasted)",
          date: "2026-12-09",
          quote: "3) वेबसाइट के लिए फ़ोटो तैयार हैं?: a) हाँ, तैयार हैं",
        },
      ],
      confirmedFromOriginal: [
        { label: "प्रोजेक्ट १ महिन्यात पूर्ण हवा आहे", quote: "प्रोजेक्ट १ महिन्यात पूर्ण हवा आहे" },
      ],
      stillToBeConfirmed: ["पेमेंट गेटवे (Payment gateway)"],
    };

    expect(hasNonLatinText("हाँ, तैयार हैं")).toBe(true);
    expect(sanitizeForLatinPdf("पेमेंट गेटवे (Payment gateway)").safeText).toContain(
      "[Non-Latin script - view in BriefReady app]"
    );
    expect(() => {
      const { doc, containsNonLatinNotice } = buildAgreedBriefPdfDoc(input);
      expect(containsNonLatinNotice).toBe(true);
      expect(doc.output("arraybuffer").byteLength).toBeGreaterThan(0);
    }).not.toThrow();
  });
});

describe("PDF currency normalization", () => {
  it("preserves Indian currency amounts", () => {
    const result = sanitizeForLatinPdf("Budget: ₹45,000");

    expect(result.safeText).toBe("Budget: INR 45,000");
    expect(result.hadNonLatin).toBe(false);
  });

  it("normalizes currency with extra spacing", () => {
    const result = sanitizeForLatinPdf("₹ 55,000");

    expect(result.safeText).toBe("INR 55,000");
  });

  it("preserves the currency amount in PDF content", () => {
    const { doc } = buildAgreedBriefPdfDoc({
      projectTitle: "Test Website",
      date: "2026-12-14",
      version: "v1",
      agreedWithClient: [
        {
          decision: "Budget",
          answer: "₹50,000",
          source: "Client reply",
          date: "2026-12-14",
        },
      ],
      confirmedFromOriginal: [],
      stillToBeConfirmed: [],
    });

    expect(doc.internal.pages.flat().join("\n")).toContain("INR 50,000");
  });
});

