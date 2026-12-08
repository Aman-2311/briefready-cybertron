"use client";

import { useRef, useState } from "react";
import { CheckCircle2, AlertTriangle, HelpCircle, Tag } from "lucide-react";
import type { AuditItem } from "@/lib/schema";

interface ReviewPanelProps {
  originalText: string;
  items: AuditItem[];
}

export function ReviewPanel({ originalText, items }: ReviewPanelProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Map of item.id -> DOM element inside the original message for smooth scroll
  const quoteRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  function selectAndScroll(id: string) {
    setSelectedId((prev) => (prev === id ? null : id));
    const el = quoteRefs.current[id];
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  // Separate Context chips from actual Confirmed requirements
  const contextItems = items.filter((i) => i.category === "context");
  const confirmedItems = items.filter(
    (i) => i.status === "Confirmed" && i.category !== "context"
  );
  const unclearItems = items.filter((i) => i.status === "Unclear");
  const missingItems = items.filter((i) => i.status === "Missing");

  function renderHighlightedText() {
    const quoted = items
      .filter(
        (i): i is AuditItem & { start: number; end: number } =>
          i.start !== null &&
          i.end !== null &&
          i.start >= 0 &&
          i.end <= originalText.length &&
          i.start < i.end
      )
      .sort((a, b) => a.start - b.start);

    const parts: React.ReactNode[] = [];
    let cursor = 0;

    for (const item of quoted) {
      if (item.start < cursor) continue; // Defensive: skip overlapping offsets
      if (item.start > cursor) {
        parts.push(
          <span key={`t-${cursor}`}>
            {originalText.slice(cursor, item.start)}
          </span>
        );
      }

      const isSelected = selectedId === item.id;
      const colorClass =
        item.status === "Unclear"
          ? "bg-amber-200 text-amber-950"
          : item.category === "context"
            ? "bg-slate-200 text-slate-900"
            : "bg-emerald-200 text-emerald-950";

      // Semantic <button> instead of clickable <mark> for full keyboard accessibility
      parts.push(
        <button
          key={item.id}
          type="button"
          ref={(node) => {
            quoteRefs.current[item.id] = node;
          }}
          onClick={() => setSelectedId(item.id)}
          aria-pressed={isSelected}
          title={`${item.status}: ${item.label}`}
          className={`inline cursor-pointer rounded px-0.5 text-left transition focus-visible:outline-2 focus-visible:outline-slate-900 ${colorClass} ${
            isSelected ? "ring-2 ring-slate-900 font-semibold" : ""
          }`}
        >
          {originalText.slice(item.start, item.end)}
        </button>
      );
      cursor = item.end;
    }

    if (cursor < originalText.length) {
      parts.push(<span key="t-end">{originalText.slice(cursor)}</span>);
    }
    return parts;
  }

  return (
    <section
      aria-label="Audit review"
      className="grid gap-4 lg:grid-cols-12"
    >
      {/* LEFT: Original client request with verified quote highlights */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Original Client Message
            </h2>
            <p className="text-xs text-slate-500">
              Click any item on the right to spotlight its verified quote.
            </p>
          </div>
        </div>

        {/* Color legend so judges immediately understand the highlights */}
        <div className="mb-3 flex flex-wrap gap-2 text-[11px] font-medium">
          <span className="rounded bg-emerald-200 px-1.5 py-0.5 text-emerald-950">
            Confirmed
          </span>
          <span className="rounded bg-amber-200 px-1.5 py-0.5 text-amber-950">
            Unclear
          </span>
          <span className="rounded bg-slate-200 px-1.5 py-0.5 text-slate-900">
            Context
          </span>
        </div>

        <div className="max-h-96 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800 whitespace-pre-wrap">
          {renderHighlightedText()}
        </div>

        {/* Context chips (never mixed into Confirmed deliverables) */}
        {contextItems.length > 0 && (
          <div className="mt-4">
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <Tag className="h-3.5 w-3.5" aria-hidden="true" />
              Context (Not a deliverable)
            </h3>
            <div className="flex flex-wrap gap-2">
              {contextItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={selectedId === item.id}
                  onClick={() => selectAndScroll(item.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                    selectedId === item.id
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* RIGHT: Confirmed / Unclear / Missing lists */}
      <div className="space-y-4 lg:col-span-7">
        {/* Confirmed */}
        <div className="rounded-xl border border-emerald-200 bg-white p-4 shadow-sm">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            Confirmed ({confirmedItems.length})
          </h3>
          {confirmedItems.length === 0 ? (
            <p className="text-xs text-slate-500">
              No concrete requirements confirmed yet.
            </p>
          ) : (
            <ul className="space-y-2">
              {confirmedItems.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-pressed={selectedId === item.id}
                    onClick={() => selectAndScroll(item.id)}
                    className={`w-full rounded-lg border p-2.5 text-left text-sm transition focus-visible:outline-2 focus-visible:outline-slate-900 ${
                      selectedId === item.id
                        ? "border-emerald-600 bg-emerald-50"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-900">
                        {item.label}
                      </span>
                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[11px] font-medium text-emerald-800">
                        {item.confidence} confidence
                      </span>
                    </div>
                    {item.quote && (
                      <div className="mt-1 text-xs text-emerald-800">
                        Quote: &ldquo;{item.quote}&rdquo;
                      </div>
                    )}
                    <div className="mt-0.5 text-xs text-slate-500">{item.why}</div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Unclear */}
        <div className="rounded-xl border border-amber-200 bg-white p-4 shadow-sm">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-amber-900">
            <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
            Unclear Wording ({unclearItems.length})
          </h3>
          {unclearItems.length === 0 ? (
            <p className="text-xs text-slate-500">No vague wording flagged.</p>
          ) : (
            <ul className="space-y-2">
              {unclearItems.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-pressed={selectedId === item.id}
                    onClick={() => selectAndScroll(item.id)}
                    className={`w-full rounded-lg border p-2.5 text-left text-sm transition focus-visible:outline-2 focus-visible:outline-slate-900 ${
                      selectedId === item.id
                        ? "border-amber-600 bg-amber-50"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-900">
                        {item.label}
                      </span>
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-900">
                        {item.confidence} confidence
                      </span>
                    </div>
                    {item.quote && (
                      <div className="mt-1 text-xs text-amber-900">
                        Quote: &ldquo;{item.quote}&rdquo; — {item.note}
                      </div>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Missing */}
        <div className="rounded-xl border border-rose-200 bg-white p-4 shadow-sm">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-rose-900">
            <HelpCircle className="h-4 w-4 text-rose-600" aria-hidden="true" />
            Missing Decisions ({missingItems.length})
          </h3>
          <ul className="space-y-2">
            {missingItems.map((item) => (
              <li
                key={item.id}
                className="rounded-lg border border-slate-200 p-2.5 text-sm"
              >
                <div className="font-medium text-slate-900">{item.label}</div>
                <div className="mt-0.5 text-xs text-slate-600">{item.why}</div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}