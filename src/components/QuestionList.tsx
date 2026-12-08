"use client";

import { useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  MessageSquare,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import type { AuditQuestion } from "@/lib/schema";
import { DEFAULT_VISIBLE_QUESTIONS } from "@/lib/constants";

interface QuestionListProps {
  questions: AuditQuestion[];
  onChange: (next: AuditQuestion[]) => void;
}

const PRIORITY_STYLES: Record<AuditQuestion["priority"], string> = {
  high: "bg-rose-100 text-rose-900 border-rose-200",
  medium: "bg-[#E9A06A]/30 text-[#7A3E12] border-[#E9A06A]",
  low: "bg-[#E5EDF5] text-[#203D63] border-[#203D63]/20",
};

const PRIORITY_WEIGHT: Record<AuditQuestion["priority"], number> = {
  high: 5,
  medium: 3,
  low: 1,
};

function formatQuestionsForClient(questions: AuditQuestion[]): string {
  const lines = [
    "Hi! Thanks for sharing the project details. Before locking in the scope and timeline, could you help confirm these quick points?",
    "",
  ];

  questions.forEach((q, idx) => {
    lines.push(`${idx + 1}. [${q.priority.toUpperCase()}] ${q.question}`);
    if (q.options.length > 0) {
      lines.push(`   Options: ${q.options.join(" / ")}`);
    }
  });

  return lines.join("\n");
}

export function QuestionList({ questions, onChange }: QuestionListProps) {
  const [showAll, setShowAll] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [editPriority, setEditPriority] =
    useState<AuditQuestion["priority"]>("high");

  // Add custom question state
  const [isAdding, setIsAdding] = useState(false);
  const [newQuestionText, setNewQuestionText] = useState("");
  const [newPriority, setNewPriority] =
    useState<AuditQuestion["priority"]>("high");
  const [newOptionsRaw, setNewOptionsRaw] = useState("");

  const sorted = [...questions].sort((a, b) => b.weight - a.weight);
  const primaryQuestions = sorted.slice(0, DEFAULT_VISIBLE_QUESTIONS);
  const extraQuestions = sorted.slice(DEFAULT_VISIBLE_QUESTIONS);
  const visibleQuestions = showAll ? sorted : primaryQuestions;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(
        formatQuestionsForClient(visibleQuestions)
      );
      setCopied(true);
      setCopyError(false);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyError(true);
    }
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

  function handleAddQuestion() {
    const trimmed = newQuestionText.trim();
    if (!trimmed) return;
    const options = newOptionsRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const added: AuditQuestion = {
      id: `custom-q-${Date.now()}`,
      decisionKey: `custom_${Date.now()}`,
      priority: newPriority,
      weight: PRIORITY_WEIGHT[newPriority],
      question: trimmed,
      why: "Added manually by freelancer.",
      options,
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
      className="rounded-xl border border-[#203D63]/15 bg-white p-5 shadow-sm"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-[#203D63]">
            <MessageSquare className="h-4 w-4 text-[#203D63]" aria-hidden="true" />
            Prioritized Client Questions ({visibleQuestions.length}
            {extraQuestions.length > 0 && !showAll ? ` of ${sorted.length}` : ""})
          </h2>
          <p className="text-xs text-slate-600">
            Ranked by scope, cost, and timeline impact. Edit, add, or remove questions before copying or exporting.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsAdding((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#203D63]/25 bg-[#E5EDF5]/60 px-3 py-1.5 text-xs font-semibold text-[#203D63] transition hover:bg-[#E5EDF5]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Question
          </button>

          <button
            type="button"
            onClick={handleCopy}
            disabled={visibleQuestions.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#203D63] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#182F4D] disabled:opacity-50"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#E9A06A]" aria-hidden="true" />
                Copied Clean List
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy Questions
              </>
            )}
          </button>
        </div>
      </div>

      {/* Add Question Form */}
      {isAdding && (
        <div className="mb-4 rounded-lg border border-[#203D63]/20 bg-[#F7F5F0] p-3.5">
          <div className="grid gap-2.5 sm:grid-cols-12">
            <input
              type="text"
              value={newQuestionText}
              onChange={(e) => setNewQuestionText(e.target.value)}
              placeholder="Write a question for the client..."
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-[#203D63] focus:outline-none sm:col-span-9"
            />
            <select
              aria-label="New question priority"
              value={newPriority}
              onChange={(e) =>
                setNewPriority(e.target.value as AuditQuestion["priority"])
              }
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-[#203D63] focus:outline-none sm:col-span-3"
            >
              <option value="high">High priority</option>
              <option value="medium">Medium priority</option>
              <option value="low">Low priority</option>
            </select>
            <input
              type="text"
              value={newOptionsRaw}
              onChange={(e) => setNewOptionsRaw(e.target.value)}
              placeholder="Optional choices separated by commas (e.g. UPI, Card, Cash on Delivery)"
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-[#203D63] focus:outline-none sm:col-span-9"
            />
            <div className="flex items-center justify-end gap-1.5 sm:col-span-3">
              <button
                type="button"
                onClick={() => setIsAdding(false)}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddQuestion}
                className="rounded-md bg-[#203D63] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#182F4D]"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {copyError && (
        <p role="alert" className="mb-3 text-xs text-rose-700">
          Could not access clipboard — please select and copy the questions manually.
        </p>
      )}

      {visibleQuestions.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 p-4 text-sm text-slate-500">
          No open questions — all checklist decisions are resolved or cleared.
        </p>
      ) : (
        <ol className="space-y-3">
          {visibleQuestions.map((q, index) => {
            const isEditing = editingId === q.id;
            return (
              <li
                key={q.id}
                className="rounded-lg border border-[#203D63]/15 bg-[#F7F5F0]/55 p-3.5"
              >
                {isEditing ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        aria-label="Edit question text"
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        className="flex-1 rounded-md border border-[#203D63]/30 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-[#203D63] focus:outline-none"
                      />
                      <select
                        aria-label="Edit question priority"
                        value={editPriority}
                        onChange={(e) =>
                          setEditPriority(
                            e.target.value as AuditQuestion["priority"]
                          )
                        }
                        className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-800"
                      >
                        <option value="high">High</option>
                        <option value="medium">Medium</option>
                        <option value="low">Low</option>
                      </select>
                    </div>
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700 hover:bg-slate-50"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEdit(q.id)}
                        className="inline-flex items-center gap-1 rounded bg-[#203D63] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#182F4D]"
                      >
                        <Save className="h-3 w-3" aria-hidden="true" />
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="flex-1 text-sm font-semibold text-slate-900">
                        {index + 1}. {q.question}
                      </p>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${PRIORITY_STYLES[q.priority]}`}
                        >
                          {q.priority}
                        </span>
                        <button
                          type="button"
                          onClick={() => startEdit(q)}
                          aria-label={`Edit question ${index + 1}`}
                          className="rounded p-1 text-slate-500 hover:bg-white hover:text-[#203D63]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(q.id)}
                          aria-label={`Delete question ${index + 1}`}
                          className="rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <p className="mt-1 text-xs text-slate-600">
                      <span className="font-semibold text-[#203D63]">
                        Why it matters:
                      </span>{" "}
                      {q.why}
                      {q.relatedQuote && (
                        <span className="ml-2 rounded bg-[#E9A06A]/30 px-1.5 py-0.5 font-medium text-[#7A3E12]">
                          From: &ldquo;{q.relatedQuote}&rdquo;
                        </span>
                      )}
                    </p>

                    {q.options.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {q.options.map((opt) => (
                          <span
                            key={opt}
                            className="rounded-md border border-[#203D63]/15 bg-white px-2 py-0.5 text-xs text-slate-700"
                          >
                            {opt}
                          </span>
                        ))}
                      </div>
                    )}
                  </>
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
          className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#203D63] hover:underline"
        >
          {showAll ? (
            <>
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
              Show top {DEFAULT_VISIBLE_QUESTIONS} questions
            </>
          ) : (
            <>
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
              Also not mentioned ({extraQuestions.length} more)
            </>
          )}
        </button>
      )}
    </section>
  );
}