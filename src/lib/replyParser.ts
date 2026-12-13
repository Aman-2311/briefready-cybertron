import { computeQuestionsRef, NOT_SURE_LABEL } from "./answerLink";

export const REPLY_SOURCES = [
  "Client's WhatsApp reply (pasted)",
  "Client's email (pasted)",
  "Entered by me after a call",
] as const;

export type ReplySource = (typeof REPLY_SOURCES)[number];

export interface ParserQuestion {
  id?: string;
  n: number;
  question: string;
  options: string[];
  linkedItemId?: string;
}

export interface ParsedCandidate {
  optionIndex: number;
  letter: string;
  optionText: string;
  quote: string;
}

export type ParsedAnswerStatus = "matched" | "unsure" | "conflict";

export interface ParsedQuestionResult {
  n: number;
  question: string;
  status: ParsedAnswerStatus;
  selectedOptionIndex: number | null;
  selectedText: string | null;
  quote: string;
  candidates: ParsedCandidate[];
}

export interface UnmatchedSegment {
  text: string;
  quote: string;
}

export interface ParseReplyResult {
  replyRef: string | null;
  currentRef: string;
  refMismatch: boolean;
  refWarning: string | null;
  matches: ParsedQuestionResult[];
  unmatched: UnmatchedSegment[];
}

export interface ConfirmedClientReply {
  questionId?: string;
  n: number;
  question: string;
  answer: string;
  source: ReplySource;
  date: string;
  replyQuote?: string;
  linkedItemId?: string;
}

function normalizeOptionsWithNotSure(options: string[]): string[] {
  const cleaned = options
    .map((o) => o.trim())
    .filter((o) => o.length > 0 && o.toLowerCase() !== NOT_SURE_LABEL.toLowerCase());
  return [...cleaned, NOT_SURE_LABEL];
}

function isNotSure(text: string): boolean {
  return text.trim().toLowerCase() === NOT_SURE_LABEL.toLowerCase();
}

export function parseClientReply(
  rawText: string,
  questions: ParserQuestion[]
): ParseReplyResult {
  const normalizedQuestions = questions.map((q) => ({
    ...q,
    options: normalizeOptionsWithNotSure(q.options),
  }));

  const currentRef = computeQuestionsRef(
    normalizedQuestions.map((q) => ({
      n: q.n,
      q: q.question.trim(),
      options: q.options,
    }))
  );

  const byNumber = new Map<number, (typeof normalizedQuestions)[number]>();
  for (const q of normalizedQuestions) {
    byNumber.set(q.n, q);
  }

  // Extract optional ref from header e.g. "BriefReady answers (ref: AB12)"
  const refMatch = rawText.match(/\(ref:\s*([0-9a-f]{4})\)/i);
  const replyRef = refMatch ? refMatch[1].toUpperCase() : null;
  const refMismatch = replyRef !== null && replyRef !== currentRef;
  const refWarning = refMismatch
    ? "Questions changed since this link was made. Please confirm each answer carefully."
    : null;

  const candidatesByQ = new Map<number, ParsedCandidate[]>();
  const addCandidate = (n: number, candidate: ParsedCandidate) => {
    const list = candidatesByQ.get(n) ?? [];
    const alreadySameOption = list.some(
      (c) => c.optionIndex === candidate.optionIndex
    );
    if (!alreadySameOption) {
      list.push(candidate);
      candidatesByQ.set(n, list);
    }
  };

  const lines = rawText.split(/\r?\n/);
  const consumedLineIndices = new Set<number>();

  // Mark header ref line as consumed so it doesn't show up as unmatched noise
  lines.forEach((line, idx) => {
    if (/^\s*BriefReady answers\s*\(ref:\s*[0-9a-f]{4}\)\s*$/i.test(line)) {
      consumedLineIndices.add(idx);
    }
  });

  // STEP 1: Read "Code:" line and compact forms ("1a 2b", "1a, 2b", "1-a", "1) b", "Q1: b")
  // Note: compact regex requires valid question number + valid single option letter.
  const compactTokenRegex =
    /(?:^|[\s,;])(?:Q\s*)?(\d{1,2})\s*(?:[-):.]\s*|\s+)?([a-z])(?=$|[\s,;.)])/gi;

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed) {
      consumedLineIndices.add(idx);
      return;
    }

    const isCodeLine = /^code\s*:/i.test(trimmed);
    const scanText = isCodeLine ? trimmed.replace(/^code\s*:/i, "") : line;

    // Avoid mistaking full text lines like "1) Deadline: b) within 1 month" as compact-only;
    // those are handled in Step 2 unless it's a Code: line or purely compact tokens.
    const looksLikeFullLine = /^\s*\d{1,2}\)\s*.+:\s*.+$/i.test(trimmed);
    if (!isCodeLine && looksLikeFullLine) {
      return;
    }

    let matchedAnyInLine = false;
    let remaining = scanText;

    compactTokenRegex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = compactTokenRegex.exec(scanText)) !== null) {
      const qNum = Number(m[1]);
      const letter = m[2].toLowerCase();
      const optIdx = letter.charCodeAt(0) - 97;
      const question = byNumber.get(qNum);

      // Rule 3: Answer counts only if question number AND letter/option exist
      if (!question || optIdx < 0 || optIdx >= question.options.length) {
        continue;
      }

      const rawToken = m[0].replace(/^[\s,;]+/, "");
      const exactQuote = line.includes(rawToken) ? rawToken : trimmed;

      addCandidate(qNum, {
        optionIndex: optIdx,
        letter,
        optionText: question.options[optIdx],
        quote: exactQuote,
      });

      matchedAnyInLine = true;
      remaining = remaining.replace(rawToken, "");
    }

    // Consume line only if the entire line was compact tokens (or a Code: line)
    if (
      isCodeLine ||
      (matchedAnyInLine && remaining.replace(/[\s,;.:-]/g, "").length === 0)
    ) {
      consumedLineIndices.add(idx);
    }
  });

  // STEP 2: Read lines like "1) Deadline: b) within 1 month" by matching option TEXT
  lines.forEach((line, idx) => {
    if (consumedLineIndices.has(idx)) return;
    const trimmed = line.trim();
    const lineMatch = trimmed.match(/^(?:Q\s*)?(\d{1,2})\s*[).:-]\s*(.+)$/i);
    if (!lineMatch) return;

    const qNum = Number(lineMatch[1]);
    const rest = lineMatch[2].trim();
    const question = byNumber.get(qNum);
    if (!question) return;

    // Prefer the portion after ":" if present (e.g. "Deadline: b) within 1 month")
    const afterColon = rest.includes(":")
      ? rest.slice(rest.indexOf(":") + 1).trim()
      : rest;

    // Sort options by length descending so more specific option text matches first
    const indexedOptions = question.options
      .map((text, optionIndex) => ({ text, optionIndex }))
      .sort((a, b) => b.text.length - a.text.length);

    let matchedOption: { text: string; optionIndex: number } | null = null;
    const lowerTarget = afterColon.toLowerCase();

    for (const opt of indexedOptions) {
      if (lowerTarget.includes(opt.text.toLowerCase())) {
        matchedOption = opt;
        break;
      }
    }

    // Fallback: explicit letter right after colon like "1) Deadline: b)"
    if (!matchedOption) {
      const letterOnly = afterColon.match(/^([a-z])(?:\)|\.|\s|$)/i);
      if (letterOnly) {
        const optIdx = letterOnly[1].toLowerCase().charCodeAt(0) - 97;
        if (optIdx >= 0 && optIdx < question.options.length) {
          matchedOption = { text: question.options[optIdx], optionIndex: optIdx };
        }
      }
    }

    if (matchedOption) {
      const letter = String.fromCharCode(97 + matchedOption.optionIndex);
      addCandidate(qNum, {
        optionIndex: matchedOption.optionIndex,
        letter,
        optionText: matchedOption.text,
        quote: trimmed,
      });
      consumedLineIndices.add(idx);
    }
  });

  // Build per-question parsed results in question order
  const matches: ParsedQuestionResult[] = [];
  for (const q of normalizedQuestions) {
    const candidates = candidatesByQ.get(q.n);
    if (!candidates || candidates.length === 0) continue;

    if (candidates.length > 1) {
      // Rule 5: Conflicting answers -> user must pick
      matches.push({
        n: q.n,
        question: q.question,
        status: "conflict",
        selectedOptionIndex: null,
        selectedText: null,
        quote: candidates[0].quote,
        candidates,
      });
      continue;
    }

    const single = candidates[0];
    if (isNotSure(single.optionText)) {
      // Rule 6: "Not sure" stays open ("Client unsure")
      matches.push({
        n: q.n,
        question: q.question,
        status: "unsure",
        selectedOptionIndex: single.optionIndex,
        selectedText: "Client unsure",
        quote: single.quote,
        candidates,
      });
      continue;
    }

    matches.push({
      n: q.n,
      question: q.question,
      status: "matched",
      selectedOptionIndex: single.optionIndex,
      selectedText: single.optionText,
      quote: single.quote,
      candidates,
    });
  }

  // Rule 7: Leftover free text -> Unmatched text (never auto-converted into an answer)
  const unmatched: UnmatchedSegment[] = [];
  lines.forEach((line, idx) => {
    if (consumedLineIndices.has(idx)) return;
    const trimmed = line.trim();
    if (!trimmed) return;
    unmatched.push({
      text: trimmed,
      quote: trimmed, // exact substring of rawText
    });
  });

  return {
    replyRef,
    currentRef,
    refMismatch,
    refWarning,
    matches,
    unmatched,
  };
}
