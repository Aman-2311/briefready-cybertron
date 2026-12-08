"use client";

import { useState } from "react";
import {
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  MessageSquare,
} from "lucide-react";
import type { AuditQuestion } from "@/lib/schema";
import { DEFAULT_VISIBLE_QUESTIONS } from "@/lib/constants";

interface QuestionListProps {
  questions: AuditQuestion[];
}

const PRIORITY_STYLES: Record<AuditQuestion["priority"], string> = {
  high: "bg-rose-100 text-rose-800 border-rose-200",
  medium: "bg-amber-100 text-amber-900 border-amber-200",
  low: "bg-slate-100 text-slate-700 border-slate-200",
};

function formatQuestionsForClient(questions: AuditQuestion[]): string {
  const lines = [
    "Hi! Thanks for sharing the project details. Before I lock in the plan and timeline, could you help confirm these quick points?",
    "",
  ];

  questions.forEach((q, idx) => {
    lines.push(`${idx + 1}. ${q.question}`);
    if (q.options.length > 0) {
      lines.push(`   Options: ${q.options.join(" / ")}`);
    }
  });

  return lines.join("\n");
}

export function QuestionList({ questions }: QuestionListProps) {
  const [showAll, setShowAll] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  // Defensive sort: highest weight first so critical blockers always stay on top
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

  return (
    <section
      aria-label="Prioritized client questions"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <MessageSquare className="h-4 w-4 text-slate-700" aria-hidden="true" />
            Questions to Ask the Client ({visibleQuestions.length}
            {extraQuestions.length > 0 && !showAll ? ` of ${sorted.length}` : ""})
          </h2>
          <p className="text-xs text-slate-500">
            Ranked by impact: work blockers first, written in plain language.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          disabled={visibleQuestions.length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:opacity-50"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              Copied for WhatsApp / Email
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Copy Questions
            </>
          )}
        </button>
      </div>

      {copyError && (
        <p role="alert" className="mb-3 text-xs text-rose-700">
          Could not access clipboard — please select and copy the questions manually.
        </p>
      )}

      {visibleQuestions.length === 0 ? (
        <p className="text-sm text-slate-500">
          No open questions — all checklist decisions were covered.
        </p>
      ) : (
        <ol className="space-y-3">
          {visibleQuestions.map((q, index) => (
            <li
              key={q.id}
              className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900">
                  {index + 1}. {q.question}
                </p>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase ${PRIORITY_STYLES[q.priority]}`}
                >
                  {q.priority}
                </span>
              </div>

              <p className="mt-1 text-xs text-slate-600">
                <span className="font-medium text-slate-700">Why it matters:</span>{" "}
                {q.why}
                {q.relatedQuote && (
                  <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-amber-900">
                    From: &ldquo;{q.relatedQuote}&rdquo;
                  </span>
                )}
              </p>

              {q.options.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {q.options.map((opt) => (
                    <span
                      key={opt}
                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
                    >
                      {opt}
                    </span>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ol>
      )}

      {/* Collapse lower-priority gaps so one-line requests never overwhelm the client */}
      {extraQuestions.length > 0 && (
        <button
          type="button"
          onClick={() => setShowAll((prev) => !prev)}
          aria-expanded={showAll}
          className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-slate-900"
        >
          {showAll ? (
            <>
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
              Show fewer questions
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