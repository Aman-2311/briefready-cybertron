import { isUncertaintyOption } from "./answerLink";

export interface WhatsAppQuestion {
  question: string;
  options?: string[];
}
const MAX_WHATSAPP_QUESTIONS = 8;
const NOT_SURE_LABEL = "Not sure";

/**
 * Formats the current edited question list into plain text for WhatsApp.
 * Excludes original client messages, quotes, and personal data.
 */
export function formatQuestionsForWhatsApp(
  questions: WhatsAppQuestion[]
): string {
  const activeQuestions = questions
    .map((q) => ({
      question: q.question.trim(),
      options: (q.options ?? []).map((opt) => opt.trim()).filter(Boolean),
    }))
    .filter((q) => q.question.length > 0)
    .slice(0, MAX_WHATSAPP_QUESTIONS);

  const lines: string[] = [
    "Hi! Quick questions so we can confirm the details before starting:",
  ];

  activeQuestions.forEach((item, index) => {
    lines.push("");
    lines.push(`${index + 1}. ${item.question}`);

    if (item.options.length === 0) {
      lines.push("(type your answer)");
      return;
    }

    // Ensure "Not sure" is always the final option without duplicating it
    const withoutNotSure = item.options.filter(
      (opt) => !isUncertaintyOption(opt)
    );
    const finalOptions = [...withoutNotSure, NOT_SURE_LABEL];

    finalOptions.forEach((opt, optIndex) => {
      const letter = String.fromCharCode(97 + optIndex); // a, b, c...
      lines.push(`${letter}) ${opt}`);
    });
  });

  lines.push("");
  lines.push("Reply like: 1a 2b 3c");

  return lines.join("\n");
}
