"use client";

import { useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  MessageCircle,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import type { AuditQuestion } from "@/lib/schema";
import { DEFAULT_VISIBLE_QUESTIONS } from "@/lib/constants";
import { formatQuestionsForWhatsApp } from "@/lib/whatsapp";
import { buildAnswerLinkPayload, encodeAnswerLink } from "@/lib/answerLink";

interface QuestionListProps {
  questions: AuditQuestion[];
  onChange: (next: AuditQuestion[]) => void;
  selectedAnswers?: Record<string, string>;
  onSelectedAnswersChange?: (next: Record<string, string>) => void;
}

const PRIORITY_META: Record<
  AuditQuestion["priority"],
  { label: string; chipClass: string }
> = {
  high: {
    label: "Ask first",
    chipClass: "border-missing-border bg-missing-bg text-missing-text",
  },
  medium: {
    label: "Should ask",
    chipClass: "border-unclear-border bg-unclear-bg text-unclear-text",
  },
  low: {
    label: "Nice to have",
    chipClass: "border-context-border bg-context-bg text-context-text",
  },
};

const PRIORITY_WEIGHT: Record<AuditQuestion["priority"], number> = {
  high: 5,
  medium: 3,
  low: 1,
};

function withNotSureOption(options: string[]): string[] {
  const hasNotSure = options.some((opt) =>
    opt.toLowerCase().includes("not sure")
  );
  return hasNotSure ? options : [...options, "Not sure"];
}

export function formatQuestionsForClient(
  questions: AuditQuestion[],
  style: "plain" | "whatsapp" = "plain",
  answers: Record<string, string> = {}
): string {
  if (style === "whatsapp") {
    const lines = [
      "Hi! Thanks for sharing the project details. Before locking the scope & timeline, could you quickly confirm these points?",
      "",
    ];
    questions.forEach((q, idx) => {
      const label = PRIORITY_META[q.priority].label;
      const chosen = answers[q.id];
      lines.push(`*${idx + 1}. [${label}]* ${q.question}`);
      if (chosen) {
        lines.push(`   *Selected:* ${chosen}`);
      } else {
        const opts = withNotSureOption(q.options);
        if (opts.length > 0) lines.push(`   _${opts.join(" • ")}_`);
      }
    });
    lines.push("", "Feel free to reply with numbers (e.g., 1A, 2B)!");
    return lines.join("\n");
  }

  const lines = [
    "Hi! Thanks for sharing the project details. Before locking in the scope and timeline, could you confirm these points?",
    "",
  ];

  questions.forEach((q, idx) => {
    const label = PRIORITY_META[q.priority].label;
    const chosen = answers[q.id];
    lines.push(`${idx + 1}. [${label}] ${q.question}`);
    if (chosen) {
      lines.push(`   Selected answer: ${chosen}`);
    } else {
      const opts = withNotSureOption(q.options);
      if (opts.length > 0) {
        lines.push(`   Options: ${opts.join(" / ")}`);
      }
    }
  });

  return lines.join("\n");
}

export function QuestionList({
  questions,
  onChange,
  selectedAnswers,
  onSelectedAnswersChange,
}: QuestionListProps) {
  const [showAll, setShowAll] = useState(false);
  const [copiedMode, setCopiedMode] = useState<"plain" | "whatsapp" | null>(
    null
  );
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);
  const [showLinkBuilder, setShowLinkBuilder] = useState(false);
  const [senderName, setSenderName] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [internalAnswers, setInternalAnswers] = useState<
    Record<string, string>
  >({});
  const answers = selectedAnswers ?? internalAnswers;

  function setAnswers(
    updater: (prev: Record<string, string>) => Record<string, string>
  ) {
    if (onSelectedAnswersChange) {
      onSelectedAnswersChange(updater(answers));
    } else {
      setInternalAnswers(updater);
    }
  }

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [editPriority, setEditPriority] =
    useState<AuditQuestion["priority"]>("high");

  const [isAdding, setIsAdding] = useState(false);
  const [newQuestionText, setNewQuestionText] = useState("");
  const [newPriority, setNewPriority] =
    useState<AuditQuestion["priority"]>("high");
  const [newOptionsRaw, setNewOptionsRaw] = useState("");

  const sorted = [...questions].sort((a, b) => b.weight - a.weight);
  const primaryQuestions = sorted.slice(0, DEFAULT_VISIBLE_QUESTIONS);
  const extraQuestions = sorted.slice(DEFAULT_VISIBLE_QUESTIONS);
  const visibleQuestions = showAll ? sorted : primaryQuestions;

  async function handleCopy(style: "plain" | "whatsapp") {
    try {
      await navigator.clipboard.writeText(
        formatQuestionsForClient(visibleQuestions, style, answers)
      );
      setCopiedMode(style);
      setCopyError(false);
      setTimeout(() => setCopiedMode(null), 2000);
    } catch {
      setCopyError(true);
    }
  }

  async function handleCopyForWhatsApp() {
    const text = formatQuestionsForWhatsApp(
      questions.map((q) => ({
        question: q.question,
        options: q.options,
      }))
    );
    await navigator.clipboard.writeText(text);
    setCopiedWhatsApp(true);
    window.setTimeout(() => setCopiedWhatsApp(false), 2000);
  }

  const generatedLink = useMemo(() => {
    if (!showLinkBuilder || questions.length === 0) return null;
    try {
      const payload = buildAnswerLinkPayload({
        questions: questions.map((q) => ({
          question: q.question,
          options: q.options,
        })),
        from: senderName,
        whatsappNumber,
      });
      const origin =
        typeof window !== "undefined"
          ? window.location.origin
          : "https://briefready.app";
      return encodeAnswerLink(origin, payload);
    } catch {
      return null;
    }
  }, [showLinkBuilder, questions, senderName, whatsappNumber]);

  async function handleCopyAnswerLink() {
    if (!generatedLink) return;
    await navigator.clipboard.writeText(generatedLink.url);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  }

  function startEdit(q: AuditQuestion) {
    setEditingId(q.id);
    setEditText(q.question);
    setEditPriority(q.priority);
  }

  function saveEdit(id: string) {
    const trimmed = editText.trim();
    if (!trimmed) return;
    onChange(
      questions.map((q) =>
        q.id === id
          ? {
              ...q,
              question: trimmed,
              priority: editPriority,
              weight: PRIORITY_WEIGHT[editPriority],
            }
          : q
      )
    );
    setEditingId(null);
  }

  function handleDelete(id: string) {
    onChange(questions.filter((q) => q.id !== id));
    if (editingId === id) setEditingId(null);
  }

  function toggleOption(questionId: string, option: string) {
    setAnswers((prev) => {
      if (prev[questionId] === option) {
        const next = { ...prev };
        delete next[questionId];
        return next;
      }
      return { ...prev, [questionId]: option };
    });
  }

  function handleAddQuestion() {
    const trimmed = newQuestionText.trim();
    if (!trimmed) return;
    const parsedOptions = newOptionsRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const added: AuditQuestion = {
      id: `custom-q-${Date.now()}`,
      decisionKey: `custom_${Date.now()}`,
      priority: newPriority,
      weight: PRIORITY_WEIGHT[newPriority],
      question: trimmed,
      why: "Added by freelancer.",
      options: withNotSureOption(parsedOptions),
      relatedQuote: null,
    };

    onChange([added, ...questions]);
    setNewQuestionText("");
    setNewOptionsRaw("");
    setNewPriority("high");
    setIsAdding(false);
  }

  return (
    <section
      aria-label="Prioritized client questions"
      className="animate-panel space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="type-h3">
            Client questions ({visibleQuestions.length}
            {extraQuestions.length > 0 && !showAll
              ? ` of ${sorted.length}`
              : ""}
            )
          </h2>
          <p className="type-small max-w-[72ch] text-secondary">
            Edit, add, or remove questions, then copy as plain text or a
            WhatsApp message.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsAdding((prev) => !prev)}
            className="btn-ghost"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add question
          </button>

          <button
            type="button"
            onClick={() => handleCopy("plain")}
            disabled={visibleQuestions.length === 0}
            className="btn-secondary !min-h-[38px] !px-3 !text-[13px]"
          >
            {copiedMode === "plain" ? (
              <>
                <Check
                  className="h-4 w-4 text-confirmed-text"
                  aria-hidden="true"
                />
                Copied plain
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                Copy plain
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleCopy("whatsapp")}
            disabled={visibleQuestions.length === 0}
            className="btn-secondary !min-h-[38px] !px-3 !text-[13px]"
          >
            {copiedMode === "whatsapp" ? (
              <>
                <Check
                  className="h-4 w-4 text-confirmed-text"
                  aria-hidden="true"
                />
                Copied WhatsApp
              </>
            ) : (
              <>
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                Copy WhatsApp
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleCopyForWhatsApp}
            className="btn-primary rounded-pill px-4 py-2 text-sm font-medium"
          >
            {copiedWhatsApp ? "Copied for WhatsApp!" : "Copy for WhatsApp"}
          </button>

          <button
            type="button"
            onClick={() => setShowLinkBuilder((prev) => !prev)}
            className="btn-secondary rounded-pill px-4 py-2 text-sm font-medium"
          >
            Create answer link
          </button>
        </div>
      </div>

      {showLinkBuilder && (
        <div className="space-y-3 rounded-xl border border-neutral-200 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder="Your name (optional)"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
            <input
              type="tel"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="Your WhatsApp number (optional, e.g. 9198...)"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          {generatedLink?.tooLong && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              This link is {generatedLink.length} characters (over 3000) and
              may get cut off in some apps. {" "}
              <button
                type="button"
                onClick={handleCopyForWhatsApp}
                className="font-semibold underline"
              >
                Use Copy for WhatsApp instead
              </button>
              .
            </div>
          )}

          {generatedLink && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyAnswerLink}
                className="btn-primary rounded-pill px-4 py-2 text-sm font-medium"
              >
                {copiedLink ? "Link copied!" : "Copy answer link"}
              </button>
              <a
                href={generatedLink.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary rounded-pill px-4 py-2 text-sm font-medium"
              >
                Preview client page
              </a>
            </div>
          )}
        </div>
      )}

      {/* Add Question Form */}
      {isAdding && (
        <div className="space-y-3 rounded-card border border-border bg-surface-subtle p-4">
          <div className="grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-8">
              <label
                htmlFor="new-question-text"
                className="type-label mb-1 block text-secondary"
              >
                Question
              </label>
              <input
                id="new-question-text"
                type="text"
                value={newQuestionText}
                onChange={(e) => setNewQuestionText(e.target.value)}
                placeholder="Write a plain-language question for the client..."
                className="min-h-[42px] w-full rounded-control border border-border-strong bg-surface px-3 text-[14px] text-body"
              />
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="new-question-priority"
                className="type-label mb-1 block text-secondary"
              >
                Priority
              </label>
              <select
                id="new-question-priority"
                value={newPriority}
                onChange={(e) =>
                  setNewPriority(e.target.value as AuditQuestion["priority"])
                }
                className="min-h-[42px] w-full rounded-control border border-border-strong bg-surface px-3 text-[14px] text-ink"
              >
                <option value="high">Ask first</option>
                <option value="medium">Should ask</option>
                <option value="low">Nice to have</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="new-question-options"
              className="type-label mb-1 block text-secondary"
            >
              Options (comma-separated)
            </label>
            <input
              id="new-question-options"
              type="text"
              value={newOptionsRaw}
              onChange={(e) => setNewOptionsRaw(e.target.value)}
              placeholder="e.g. UPI, Card, Cash on delivery"
              className="min-h-[42px] w-full rounded-control border border-border-strong bg-surface px-3 text-[14px] text-body"
            />
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="btn-secondary w-full sm:w-auto"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleAddQuestion}
              className="btn-primary w-full sm:w-auto"
            >
              Save question
            </button>
          </div>
        </div>
      )}

      {copyError && (
        <p
          role="alert"
          className="type-small rounded-control border border-missing-border bg-missing-bg px-3 py-2 text-missing-text"
        >
          Could not access clipboard. Select and copy the questions manually.
        </p>
      )}

      {visibleQuestions.length === 0 ? (
        <p className="type-small rounded-card border border-border bg-surface-subtle p-4 text-secondary">
          No open questions remaining.
        </p>
      ) : (
        <ol className="space-y-3">
          {visibleQuestions.map((q, index) => {
            const isEditing = editingId === q.id;
            const meta = PRIORITY_META[q.priority];
            const displayOptions = withNotSureOption(q.options);

            return (
              <li
                key={q.id}
                className="rounded-card border border-border bg-surface p-4"
              >
                {isEditing ? (
                  <div className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-12">
                      <input
                        type="text"
                        aria-label="Edit question text"
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        className="min-h-[42px] rounded-control border border-border-strong bg-page px-3 text-[14px] text-body sm:col-span-9"
                      />
                      <select
                        aria-label="Edit question priority"
                        value={editPriority}
                        onChange={(e) =>
                          setEditPriority(
                            e.target.value as AuditQuestion["priority"]
                          )
                        }
                        className="min-h-[42px] rounded-control border border-border-strong bg-page px-3 text-[14px] text-ink sm:col-span-3"
                      >
                        <option value="high">Ask first</option>
                        <option value="medium">Should ask</option>
                        <option value="low">Nice to have</option>
                      </select>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="btn-secondary w-full sm:w-auto"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEdit(q.id)}
                        className="btn-primary w-full sm:w-auto"
                      >
                        <Save className="h-4 w-4" aria-hidden="true" />
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`inline-flex h-6 items-center rounded-pill border px-2.5 text-[12px] font-semibold ${meta.chipClass}`}
                      >
                        {meta.label}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(q)}
                          aria-label={`Edit question ${index + 1}`}
                          className="btn-icon"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(q.id)}
                          aria-label={`Delete question ${index + 1}`}
                          className="btn-icon hover:text-missing-text"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <p className="type-body max-w-[72ch] font-medium text-ink">
                      {index + 1}. {q.question}
                    </p>

                    <p className="type-small max-w-[72ch] text-muted">
                      {q.why}
                      {q.relatedQuote && (
                        <span className="ml-2 font-mono text-[13px] text-unclear-text">
                          (&ldquo;{q.relatedQuote}&rdquo;)
                        </span>
                      )}
                    </p>

                    <div className="flex flex-wrap gap-2 pt-1">
                      {displayOptions.map((opt) => {
                        const isSelected = answers[q.id] === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => toggleOption(q.id, opt)}
                            aria-pressed={isSelected}
                            className={`inline-flex items-center gap-1.5 rounded-pill border px-3 py-1 text-[13px] font-medium transition-colors ${
                              isSelected
                                ? "border-brand bg-brand-tint font-semibold text-brand"
                                : "border-border bg-surface-subtle text-secondary hover:border-border-strong hover:text-ink"
                            }`}
                          >
                            {isSelected && (
                              <Check
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            )}
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {extraQuestions.length > 0 && (
        <button
          type="button"
          onClick={() => setShowAll((prev) => !prev)}
          aria-expanded={showAll}
          className="btn-ghost"
        >
          {showAll ? (
            <>
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
              Show top {DEFAULT_VISIBLE_QUESTIONS} questions
            </>
          ) : (
            <>
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
              Show {extraQuestions.length} more not mentioned
            </>
          )}
        </button>
      )}
    </section>
  );
}
