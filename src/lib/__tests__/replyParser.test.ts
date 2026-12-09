import { describe, expect, it } from "vitest";
import { parseClientReply, type ParserQuestion } from "../replyParser";

const QUESTIONS: ParserQuestion[] = [
  { n: 1, question: "Deadline", options: ["1 week", "within 1 month", "Not sure"] },
  { n: 2, question: "Pages", options: ["1 page", "3-5 pages", "Not sure"] },
  { n: 3, question: "वेबसाइट के लिए फ़ोटो तैयार हैं?", options: ["हाँ, तैयार हैं", "नहीं, बनाना होगा", "Not sure"] },
];

describe("parseClientReply", () => {
  it("parses compact formats and keeps quotes in the source text", () => {
    for (const raw of ["Code: 1a 2b", "1a, 2b", "1-a 2-b", "1) a\n2) b", "Q1: a\nQ2: b"]) {
      const result = parseClientReply(raw, QUESTIONS);
      expect(result.matches).toHaveLength(2);
      expect(result.matches[0]).toMatchObject({ n: 1, status: "matched", selectedText: "1 week" });
      expect(result.matches[1]).toMatchObject({ n: 2, status: "matched", selectedText: "3-5 pages" });
      for (const match of result.matches) expect(raw.includes(match.quote)).toBe(true);
    }
  });

  it("parses full option text including Hindi", () => {
    const raw = "1) Deadline: b) within 1 month\n3) वेबसाइट के लिए फ़ोटो तैयार हैं?: a) हाँ, तैयार हैं";
    const result = parseClientReply(raw, QUESTIONS);
    expect(result.matches).toHaveLength(2);
    expect(result.matches[0].selectedText).toBe("within 1 month");
    expect(result.matches[1].selectedText).toBe("हाँ, तैयार हैं");
    expect(raw.includes(result.matches[0].quote)).toBe(true);
    expect(raw.includes(result.matches[1].quote)).toBe(true);
  });

  it("ignores invalid answers and detects conflicts", () => {
    expect(parseClientReply("1z 9a 2b", QUESTIONS).matches).toHaveLength(1);
    const conflict = parseClientReply("1a then actually 1b", QUESTIONS).matches[0];
    expect(conflict.status).toBe("conflict");
    expect(conflict.candidates).toHaveLength(2);
  });

  it("warns on changed references and keeps Not sure open", () => {
    const result = parseClientReply("BriefReady answers (ref: FFFF)\nCode: 1c", QUESTIONS);
    expect(result.refMismatch).toBe(true);
    expect(result.refWarning).toContain("Questions changed since this link was made");
    expect(result.matches[0]).toMatchObject({ status: "unsure", selectedText: "Client unsure" });
    expect(result.matches.find((match) => match.n === 2)).toBeUndefined();
  });

  it("captures leftover text without converting it into an answer", () => {
    const result = parseClientReply("1a\nAlso can we add a dark mode later?", QUESTIONS);
    expect(result.matches).toHaveLength(1);
    expect(result.unmatched[0].quote).toBe("Also can we add a dark mode later?");
  });
});
