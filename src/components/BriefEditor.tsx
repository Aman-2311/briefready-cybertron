"use client";

import { useState } from "react";
import {
  Copy,
  Check,
  RotateCcw,
  Plus,
  Trash2,
  FileCheck,
} from "lucide-react";
import type { BriefDraft } from "@/lib/schema";

interface BriefEditorProps {
  initialBrief: BriefDraft;
}

function isUnconfirmed(value: string): boolean {
  return value.trim().toLowerCase() === "to be confirmed";
}

function formatBriefAsText(brief: BriefDraft): string {
  const deliverables =
    brief.confirmedDeliverables.length > 0
      ? brief.confirmedDeliverables.map((d) => `- [ ] ${d}`).join("\n")
      : "- To be confirmed";

  const responsibilities =
    brief.clientResponsibilities.length > 0
      ? brief.clientResponsibilities.map((r) => `- ${r}`).join("\n")
      : "- To be confirmed";

  const openItems =
    brief.openQuestions.length > 0
      ? brief.openQuestions.map((q) => `- ${q}`).join("\n")
      : "- None";

  return [
    `PROJECT BRIEF — ${brief.projectType.toUpperCase()}`,
    "",
    `Summary: ${brief.summary}`,
    `Timeline: ${brief.timeline}`,
    `Budget: ${brief.budget}`,
    "",
    "Confirmed Deliverables Checklist:",
    deliverables,
    "",
    "Client Responsibilities:",
    responsibilities,
    "",
    "Open Decisions (To Be Confirmed):",
    openItems,
  ].join("\n");
}

export function BriefEditor({ initialBrief }: BriefEditorProps) {
  const [draft, setDraft] = useState<BriefDraft>(initialBrief);
  const [newDeliverable, setNewDeliverable] = useState("");
  const [copied, setCopied] = useState(false);

  function handleAddDeliverable() {
    const trimmed = newDeliverable.trim();
    if (!trimmed) return;
    setDraft((prev) => ({
      ...prev,
      confirmedDeliverables: [...prev.confirmedDeliverables, trimmed],
    }));
    setNewDeliverable("");
  }

  function handleUpdateDeliverable(index: number, value: string) {
    setDraft((prev) => ({
      ...prev,
      confirmedDeliverables: prev.confirmedDeliverables.map((item, i) =>
        i === index ? value : item
      ),
    }));
  }

  function handleRemoveDeliverable(index: number) {
    setDraft((prev) => ({
      ...prev,
      confirmedDeliverables: prev.confirmedDeliverables.filter(
        (_, i) => i !== index
      ),
    }));
  }

  function handleReset() {
    setDraft(initialBrief);
    setNewDeliverable("");
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(formatBriefAsText(draft));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in restricted browser contexts
    }
  }

  return (
    <section
      aria-label="Editable draft brief"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <FileCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            Editable Draft Brief &amp; Checklist
          </h2>
          <p className="text-xs text-slate-500">
            Populated only from verified Confirmed items. Unresolved fields stay{" "}
            <span className="font-semibold text-slate-700">To be confirmed</span>.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Brief Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy Brief
              </>
            )}
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {/* Summary */}
        <div>
          <label
            htmlFor="brief-summary"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            Project Summary ({draft.projectType})
          </label>
          <textarea
            id="brief-summary"
            rows={2}
            value={draft.summary}
            onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
            className="w-full rounded-lg border border-slate-300 p-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        {/* Timeline & Budget */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="brief-timeline"
              className="mb-1 flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              <span>Timeline</span>
              {isUnconfirmed(draft.timeline) && (
                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                  Unconfirmed
                </span>
              )}
            </label>
            <input
              id="brief-timeline"
              type="text"
              value={draft.timeline}
              onChange={(e) => setDraft({ ...draft, timeline: e.target.value })}
              className={`w-full rounded-lg border p-2.5 text-sm focus:border-slate-900 focus:outline-none ${
                isUnconfirmed(draft.timeline)
                  ? "border-amber-300 bg-amber-50/60 text-amber-950"
                  : "border-slate-300 text-slate-900"
              }`}
            />
          </div>

          <div>
            <label
              htmlFor="brief-budget"
              className="mb-1 flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              <span>Budget</span>
              {isUnconfirmed(draft.budget) && (
                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                  Unconfirmed
                </span>
              )}
            </label>
            <input
              id="brief-budget"
              type="text"
              value={draft.budget}
              onChange={(e) => setDraft({ ...draft, budget: e.target.value })}
              className={`w-full rounded-lg border p-2.5 text-sm focus:border-slate-900 focus:outline-none ${
                isUnconfirmed(draft.budget)
                  ? "border-amber-300 bg-amber-50/60 text-amber-950"
                  : "border-slate-300 text-slate-900"
              }`}
            />
          </div>
        </div>

        {/* Confirmed Deliverables Checklist */}
        <div>
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Confirmed Deliverables Checklist
          </span>

          {draft.confirmedDeliverables.length === 0 ? (
            <p className="mb-2 rounded-lg border border-dashed border-slate-300 p-3 text-xs text-slate-500">
              To be confirmed — no explicit deliverables stated yet.
            </p>
          ) : (
            <ul className="mb-2 space-y-2">
              {draft.confirmedDeliverables.map((item, idx) => (
                <li key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    aria-label={`Deliverable ${idx + 1}`}
                    value={item}
                    onChange={(e) =>
                      handleUpdateDeliverable(idx, e.target.value)
                    }
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveDeliverable(idx)}
                    aria-label={`Remove ${item}`}
                    className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="flex gap-2">
            <input
              type="text"
              value={newDeliverable}
              onChange={(e) => setNewDeliverable(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddDeliverable();
                }
              }}
              placeholder="Add a confirmed deliverable after client replies..."
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddDeliverable}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-200"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add
            </button>
          </div>
        </div>

        {/* Client Responsibilities & Open Decisions */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="brief-responsibilities"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Client Responsibilities (one per line)
            </label>
            <textarea
              id="brief-responsibilities"
              rows={3}
              value={draft.clientResponsibilities.join("\n")}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  clientResponsibilities: e.target.value
                    .split("\n")
                    .filter((line) => line.trim().length > 0),
                })
              }
              className="w-full rounded-lg border border-slate-300 p-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Pending Decisions (To Be Confirmed)
            </span>
            <ul className="min-h-[82px] space-y-1 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-700">
              {draft.openQuestions.length === 0 ? (
                <li className="text-slate-500">None</li>
              ) : (
                draft.openQuestions.map((item, i) => (
                  <li key={i}>• {item}</li>
                ))
              )}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}