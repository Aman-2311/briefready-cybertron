import { describe, it, expect } from "vitest";
import { formatQuestionsForWhatsApp, type WhatsAppQuestion } from "../whatsapp";

describe("formatQuestionsForWhatsApp", () => {
  it("preserves on-screen order (highest priority first) with greeting and reply hint", () => {
    const questions: WhatsAppQuestion[] = [
      { question: "What is the target launch date?", options: ["This week", "Next month"] },
      { question: "Do you already have a logo?", options: ["Yes", "No"] },
    ];

    const result = formatQuestionsForWhatsApp(questions);
    const firstIdx = result.indexOf("1. What is the target launch date?");
    const secondIdx = result.indexOf("2. Do you already have a logo?");

    expect(firstIdx).toBeGreaterThan(0);
    expect(secondIdx).toBeGreaterThan(firstIdx);
    expect(result.endsWith("Reply like: 1a 2b 3c")).toBe(true);
  });

  it("caps the output at 8 questions", () => {
    const questions: WhatsAppQuestion[] = Array.from({ length: 12 }, (_, i) => ({
      question: `Question ${i + 1}`,
      options: ["Option A", "Option B"],
    }));

    const result = formatQuestionsForWhatsApp(questions);

    expect(result).toContain("8. Question 8");
    expect(result).not.toContain("9. Question 9");
  });

  it('always puts "Not sure" as the last option and uses "(type your answer)" when no options exist', () => {
    const questions: WhatsAppQuestion[] = [
      { question: "Pick a style", options: ["Not sure", "Modern", "Classic"] },
      { question: "Share any reference links", options: [] },
    ];

    const result = formatQuestionsForWhatsApp(questions);

    expect(result).toContain("1. Pick a style\na) Modern\nb) Classic\nc) Not sure");
    expect(result).toContain("2. Share any reference links\n(type your answer)");
  });

  it("reflects edited question text and edited options", () => {
    const edited: WhatsAppQuestion[] = [
      {
        question: "How many pages do you need? (Edited)",
        options: ["1 page", "3-5 pages"],
      },
    ];

    const result = formatQuestionsForWhatsApp(edited);

    expect(result).toContain("1. How many pages do you need? (Edited)");
    expect(result).toContain("a) 1 page\nb) 3-5 pages\nc) Not sure");
  });

  it("removes equivalent uncertainty options from new WhatsApp sets", () => {
    const result = formatQuestionsForWhatsApp([{ question: "Hosting assistance?", options: ["Not sure, suggest one", "Yes", "Not sure"] }]);
    expect(result).toContain("a) Yes\nb) Not sure");
    expect(result).not.toContain("Not sure, suggest one");
  });

  it("preserves Hindi and Marathi text without corruption", () => {
    const questions: WhatsAppQuestion[] = [
      {
        question: "वेबसाइट के लिए आपके पास फ़ोटो और टेक्स्ट तैयार हैं?",
        options: ["हाँ, तैयार हैं", "नहीं, बनाना होगा"],
      },
      {
        question: "प्रोजेक्ट कधीपर्यंत पूर्ण हवा आहे?",
        options: ["१ आठवडा", "१ महिना"],
      },
    ];

    const result = formatQuestionsForWhatsApp(questions);

    expect(result).toContain("1. वेबसाइट के लिए आपके पास फ़ोटो और टेक्स्ट तैयार हैं?");
    expect(result).toContain("a) हाँ, तैयार हैं");
    expect(result).toContain("2. प्रोजेक्ट कधीपर्यंत पूर्ण हवा आहे?");
    expect(result).toContain("b) १ महिना");
  });
});
