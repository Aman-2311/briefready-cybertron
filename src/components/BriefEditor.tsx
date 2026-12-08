"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  FileCheck,
  FileDown,
  ListChecks,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import type {
  AuditItem,
  AuditQuestion,
  BriefDraft,
  OutputLanguage,
} from "@/lib/schema";
import { exportBriefToPdf, type DeliverableEntry } from "@/lib/pdfExport";

interface BriefEditorProps {
  initialBrief: BriefDraft;
  items: AuditItem[];
  liveQuestions: AuditQuestion[];
  originalText: string;
  detectedLanguage: string;
  outputLanguage: OutputLanguage;
}

function isUnconfirmed(value: string): boolean {
  return value.trim().toLowerCase() === "to be confirmed";
}

function formatBriefAsText(
  brief: BriefDraft,
  deliverables: DeliverableEntry[],
  exclusions: string,
  notes: string,
  questions: AuditQuestion[]
): string {
  const delivLines =
    deliverables.length > 0
      ? deliverables
          .map((d) => `- [${d.completed ? "x" : " "}] ${d.text}`)
          .join("\n")
      : "- To be confirmed";

  const responsibilities =
    brief.clientResponsibilities.length > 0
      ? brief.clientResponsibilities.map((r) => `- ${r}`).join("\n")
      : "- To be confirmed";

  const qLines =
    questions.length > 0
      ? questions
          .map((q, idx) => `${idx + 1}. [${q.priority.toUpperCase()}] ${q.question}`)
          .join("\n")
      : "- None";

  return [
    `PROJECT BRIEF — ${brief.projectType.toUpperCase()}`,
    "",
    `Overview: ${brief.summary}`,
    `Timeline: ${brief.timeline}`,
    `Budget: ${brief.budget}`,
    "",
    "Confirmed Deliverables Checklist:",
    delivLines,
    "",
    "Client Responsibilities:",
    responsibilities,
    exclusions.trim() ? `\nExclusions / Out of Scope:\n${exclusions.trim()}` : "",
    notes.trim() ? `\nFreelancer Notes:\n${notes.trim()}` : "",
    "",
    "Prioritized Open Questions:",
    qLines,
  ]
    .filter((section) => section !== "")
    .join("\n");
}

export function BriefEditor({
  initialBrief,
  items,
  liveQuestions,
  originalText,
  detectedLanguage,
  outputLanguage,
}: BriefEditorProps) {
  const [draft, setDraft] = useState<BriefDraft>(initialBrief);
  const [deliverables, setDeliverables] = useState<DeliverableEntry[]>(() =>
    initialBrief.confirmedDeliverables.map((text) => ({
      text,
      completed: false,
    }))
  );
  const [exclusions, setExclusions] = useState("");
  const [notes, setNotes] = useState("");
  const [newDeliverable, setNewDeliverable] = useState("");
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [copiedChecklist, setCopiedChecklist] = useState(false);
  const [pdfSaved, setPdfSaved] = useState(false);

  const completedCount = deliverables.filter((d) => d.completed).length;
  const completionPct =
    deliverables.length > 0
      ? Math.round((completedCount / deliverables.length) * 100)
      : 0;

  // Separate optional/unconfirmed suggestions so they never silently enter the confirmed checklist
  const optionalSuggestions = items
    .filter((i) => i.status === "Missing")
    .slice(0, 6);

  function handleAddDeliverable() {
    const trimmed = newDeliverable.trim();
    if (!trimmed) return;
    setDeliverables((prev) => [...prev, { text: trimmed, completed: false }]);
    setNewDeliverable("");
  }

  function handleToggleComplete(index: number) {
    setDeliverables((prev) =>
      prev.map((item, i) =>
        i === index ? { ...item, completed: !item.completed } : item
      )
    );
  }

  function handleUpdateDeliverable(index: number, value: string) {
    setDeliverables((prev) =>
      prev.map((item, i) => (i === index ? { ...item, text: value } : item))
    );
  }

  function handleRemoveDeliverable(index: number) {
    setDeliverables((prev) => prev.filter((_, i) => i !== index));
  }

  function handleReset() {
    setDraft(initialBrief);
    setDeliverables(
      initialBrief.confirmedDeliverables.map((text) => ({
        text,
        completed: false,
      }))
    );
    setExclusions("");
    setNotes("");
    setNewDeliverable("");
  }

  async function handleCopyBrief() {
    try {
      const syncedBrief: BriefDraft = {
        ...draft,
        confirmedDeliverables: deliverables.map((d) => d.text),
      };
      await navigator.clipboard.writeText(
        formatBriefAsText(
          syncedBrief,
          deliverables,
          exclusions,
          notes,
          liveQuestions
        )
      );
      setCopiedBrief(true);
      setTimeout(() => setCopiedBrief(false), 2000);
    } catch {
      // Clipboard blocked in restricted browser contexts
    }
  }

  async function handleCopyChecklist() {
    try {
      const text =
        deliverables.length > 0
          ? deliverables
              .map((d) => `- [${d.completed ? "x" : " "}] ${d.text}`)
              .join("\n")
          : "- To be confirmed";
      await navigator.clipboard.writeText(text);
      setCopiedChecklist(true);
      setTimeout(() => setCopiedChecklist(false), 2000);
    } catch {
      // Clipboard blocked
    }
  }

  function handleExportPdf() {
    const syncedBrief: BriefDraft = {
      ...draft,
      confirmedDeliverables: deliverables.map((d) => d.text),
    };
    exportBriefToPdf({
      brief: syncedBrief,
      deliverables,
      questions: liveQuestions,
      items,
      originalText,
      exclusions,
      notes,
      detectedLanguage,
      outputLanguage,
    });
    setPdfSaved(true);
    setTimeout(() => setPdfSaved(false), 2500);
  }

  return (
    <section
      aria-label="Editable draft brief and deliverables checklist"
      className="rounded-xl border border-[#203D63]/15 bg-white p-5 shadow-sm"
    >
      {/* Header + Export Actions */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-[#203D63]">
            <FileCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            Editable Project Brief &amp; Deliverables Checklist
          </h2>
          <p className="text-xs text-slate-600">
            Built from verified Confirmed items only. PDF export reflects your latest edits and checked deliverables.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>

          <button
            type="button"
            onClick={handleCopyChecklist}
            className="inline-flex items-center gap-1 rounded-lg border border-[#203D63]/25 bg-[#E5EDF5]/60 px-2.5 py-1.5 text-xs font-semibold text-[#203D63] hover:bg-[#E5EDF5]"
          >
            {copiedChecklist ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                Checklist Copied
              </>
            ) : (
              <>
                <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                Copy Checklist
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleCopyBrief}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-700 bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            {copiedBrief ? (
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

          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#203D63] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-[#182F4D]"
          >
            {pdfSaved ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#E9A06A]" aria-hidden="true" />
                PDF Downloaded
              </>
            ) : (
              <>
                <FileDown className="h-3.5 w-3.5 text-[#E9A06A]" aria-hidden="true" />
                Export PDF
              </>
            )}
          </button>
        </div>
      </div>

      <div className="space-y-5">
        {/* Overview */}
        <div>
          <label
            htmlFor="brief-summary"
            className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#203D63]"
          >
            Project Overview ({draft.projectType})
          </label>
          <textarea
            id="brief-summary"
            rows={2}
            value={draft.summary}
            onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
            className="w-full rounded-lg border border-slate-300 p-2.5 text-sm text-slate-900 focus:border-[#203D63] focus:outline-none"
          />
        </div>

        {/* Timeline & Budget */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="brief-timeline"
              className="mb-1 flex items-center justify-between text-xs font-bold uppercase tracking-wide text-[#203D63]"
            >
              <span>Timeline</span>
              {isUnconfirmed(draft.timeline) && (
                <span className="rounded bg-[#E9A06A]/30 px-1.5 py-0.5 text-[10px] font-bold text-[#7A3E12]">
                  Unconfirmed
                </span>
              )}
            </label>
            <input
              id="brief-timeline"
              type="text"
              value={draft.timeline}
              onChange={(e) => setDraft({ ...draft, timeline: e.target.value })}
              className={`w-full rounded-lg border p-2.5 text-sm focus:border-[#203D63] focus:outline-none ${
                isUnconfirmed(draft.timeline)
                  ? "border-[#E9A06A] bg-[#F7F5F0] text-[#7A3E12]"
                  : "border-slate-300 text-slate-900"
              }`}
            />
          </div>

          <div>
            <label
              htmlFor="brief-budget"
              className="mb-1 flex items-center justify-between text-xs font-bold uppercase tracking-wide text-[#203D63]"
            >
              <span>Budget</span>
              {isUnconfirmed(draft.budget) && (
                <span className="rounded bg-[#E9A06A]/30 px-1.5 py-0.5 text-[10px] font-bold text-[#7A3E12]">
                  Unconfirmed
                </span>
              )}
            </label>
            <input
              id="brief-budget"
              type="text"
              value={draft.budget}
              onChange={(e) => setDraft({ ...draft, budget: e.target.value })}
              className={`w-full rounded-lg border p-2.5 text-sm focus:border-[#203D63] focus:outline-none ${
                isUnconfirmed(draft.budget)
                  ? "border-[#E9A06A] bg-[#F7F5F0] text-[#7A3E12]"
                  : "border-slate-300 text-slate-900"
              }`}
            />
          </div>
        </div>

        {/* Confirmed Deliverables Checklist (with completion tracking) */}
        <div className="rounded-lg border border-[#203D63]/15 bg-[#F7F5F0]/50 p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-[#203D63]">
              Confirmed Deliverables Checklist (Client-Stated Only)
            </span>
            {deliverables.length > 0 && (
              <span className="text-xs font-semibold text-[#203D63]">
                {completedCount} of {deliverables.length} complete ({completionPct}%)
              </span>
            )}
          </div>

          {deliverables.length > 0 && (
            <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-[#E5EDF5]">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          )}

          {deliverables.length === 0 ? (
            <p className="mb-3 rounded-lg border border-dashed border-slate-300 bg-white p-3 text-xs text-slate-500">
              To be confirmed — no explicit deliverables stated yet. Add items once confirmed by the client.
            </p>
          ) : (
            <ul className="mb-3 space-y-2">
              {deliverables.map((item, idx) => (
                <li key={idx} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={item.completed}
                    onChange={() => handleToggleComplete(idx)}
                    aria-label={`Mark deliverable "${item.text}" as complete`}
                    className="h-4 w-4 shrink-0 cursor-pointer accent-[#203D63]"
                  />
                  <input
                    type="text"
                    aria-label={`Deliverable ${idx + 1}`}
                    value={item.text}
                    onChange={(e) =>
                      handleUpdateDeliverable(idx, e.target.value)
                    }
                    className={`w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-[#203D63] focus:outline-none ${
                      item.completed
                        ? "text-slate-400 line-through"
                        : "text-slate-900"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveDeliverable(idx)}
                    aria-label={`Remove ${item.text}`}
                    className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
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
              placeholder="Add a confirmed deliverable..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#203D63] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddDeliverable}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#203D63] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#182F4D]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add
            </button>
          </div>
        </div>

        {/* Separate Section: Optional Dependencies / Unconfirmed Suggestions */}
        <div className="rounded-lg border border-dashed border-[#203D63]/30 bg-[#E5EDF5]/45 p-3.5">
          <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#203D63]">
            Optional Dependencies &amp; Pending Decisions (Not in Confirmed Scope)
          </span>
          <p className="mb-2 text-[11px] text-slate-600">
            Kept visibly separate from the checklist so unconfirmed suggestions are never mistaken for agreed deliverables.
          </p>
          {optionalSuggestions.length === 0 ? (
            <p className="text-xs text-slate-500">None pending.</p>
          ) : (
            <ul className="flex flex-wrap gap-1.5">
              {optionalSuggestions.map((s) => (
                <li
                  key={s.id}
                  className="rounded-md border border-[#203D63]/20 bg-white px-2.5 py-1 text-xs font-medium text-[#203D63]"
                >
                  {s.label}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Client Responsibilities, Exclusions & Freelancer Notes */}
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label
              htmlFor="brief-responsibilities"
              className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#203D63]"
            >
              Client Responsibilities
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
              className="w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900 focus:border-[#203D63] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="brief-exclusions"
              className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#203D63]"
            >
              Exclusions (Out of Scope)
            </label>
            <textarea
              id="brief-exclusions"
              rows={3}
              value={exclusions}
              onChange={(e) => setExclusions(e.target.value)}
              placeholder="e.g. Paid ad spend, ongoing hosting renewal, third-party gateway fees..."
              className="w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#203D63] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="brief-notes"
              className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#203D63]"
            >
              Freelancer Notes
            </label>
            <textarea
              id="brief-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Internal assumptions, follow-up call notes, or milestone reminders..."
              className="w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#203D63] focus:outline-none"
            />
          </div>
        </div>
      </div>
    </section>
  );
}