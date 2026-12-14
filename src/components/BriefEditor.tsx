"use client";

import { useState } from "react";
import { Check, Copy, Plus, RotateCcw, Trash2 } from "lucide-react";
import type { AuditItem, AuditQuestion, BriefDraft } from "@/lib/schema";
import type { DeliverableEntry } from "@/lib/pdfExport";
import { getUnresolvedBriefItems } from "@/lib/brief";

interface BriefEditorProps {
  draft: BriefDraft;
  displayBudget?: string;
  scopeTerms?: string[];
  approvedVersions?: number[];
  onDraftChange: (next: BriefDraft) => void;
  deliverables: DeliverableEntry[];
  onDeliverablesChange: (next: DeliverableEntry[]) => void;
  exclusions: string;
  onExclusionsChange: (next: string) => void;
  notes: string;
  onNotesChange: (next: string) => void;
  items: AuditItem[];
  confirmedClientDecisions?: Array<{ decision: string; answer: string; source?: string; date?: string; quote?: string }>;
  onReset: () => void;
}

export function formatBriefAsText(
  brief: BriefDraft,
  deliverables: DeliverableEntry[],
  exclusions: string,
  notes: string,
  questions: AuditQuestion[],
  confirmedClientDecisions: Array<{ decision: string; answer: string; source?: string; date?: string; quote?: string }> = [],
  scopeTerms: string[] = []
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
    scopeTerms.length ? "\nConfirmed Scope Terms:\n" + scopeTerms.map(t => "- " + t).join("\n") : "",
    "Confirmed Deliverables Checklist:",
    delivLines,
    "",
    "Client Responsibilities:",
    responsibilities,
    confirmedClientDecisions.length ? `\nConfirmed Clarification Replies:\n${confirmedClientDecisions.map((d) => `- ${d.decision}: ${d.answer}${d.source ? ` (Source: ${d.source}${d.date ? `, ${d.date}` : ""})` : ""}${d.quote ? `\n  Reply evidence: “${d.quote}”` : ""}`).join("\n")}` : "",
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
  draft,
  displayBudget = draft.budget,
  scopeTerms = [],
  approvedVersions = [],
  onDraftChange,
  deliverables,
  onDeliverablesChange,
  exclusions,
  onExclusionsChange,
  notes,
  onNotesChange,
  items,
  confirmedClientDecisions = [],
  onReset,
}: BriefEditorProps) {
  const [newDeliverable, setNewDeliverable] = useState("");
  const [copiedChecklist, setCopiedChecklist] = useState(false);

  const completedCount = deliverables.filter((d) => d.completed).length;
  const optionalSuggestions = getUnresolvedBriefItems(items);

  function handleAddDeliverable() {
    const trimmed = newDeliverable.trim();
    if (!trimmed) return;
    onDeliverablesChange([
      ...deliverables,
      { text: trimmed, completed: false },
    ]);
    setNewDeliverable("");
  }

  function handleToggleComplete(index: number) {
    onDeliverablesChange(
      deliverables.map((item, i) =>
        i === index ? { ...item, completed: !item.completed } : item
      )
    );
  }

  function handleUpdateDeliverable(index: number, value: string) {
    onDeliverablesChange(
      deliverables.map((item, i) =>
        i === index ? { ...item, text: value } : item
      )
    );
  }

  function handleRemoveDeliverable(index: number) {
    onDeliverablesChange(deliverables.filter((_, i) => i !== index));
  }

  async function handleCopyChecklist() {
    try {
      const text =
        deliverables.length > 0
          ? deliverables
              .map((d) => `- [${d.completed ? "x" : " "}] ${d.text}`)
              .join("\n")
          : "- To be confirmed";
      setCopiedChecklist(false);
      await navigator.clipboard.writeText(text);
      setCopiedChecklist(true);
      setTimeout(() => setCopiedChecklist(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <section
      aria-label="Editable draft brief and deliverables checklist"
      className="animate-panel space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="type-h3">Project brief</h2>
          <p className="type-small max-w-[72ch] text-secondary">
            Review the details before sharing. Editing this draft does not record client approval.
          </p>
        </div>

        <button type="button" onClick={onReset} className="btn-ghost">
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Reset edits
        </button>
      </div>

      {/* Overview */}
      <div className="rounded-card border border-border bg-surface p-4 space-y-4">
        <div>
          <label
            htmlFor="brief-summary"
            className="type-label mb-1.5 block text-secondary"
          >
            Project overview
          </label>
          <textarea
            id="brief-summary"
            rows={2}
            value={draft.summary}
            onChange={(e) =>
              onDraftChange({ ...draft, summary: e.target.value })
            }
            className="type-body w-full rounded-control border border-border-strong bg-page p-3"
          />
        </div>

      </div>

      <div className="commercial-fields grid gap-4 sm:grid-cols-2">
        {(["budget", "timeline"] as const).map(field => (
          <label key={field} className="type-label min-w-0 text-secondary">
            {field === "budget" ? "Project budget" : "Timeline / deadline"}
            <input className="type-body mt-1.5 w-full rounded-control border border-border-strong bg-page p-3"
              value={field === "budget" ? displayBudget : draft[field]} onChange={e => onDraftChange({ ...draft, [field]: e.target.value })} />
          </label>
        ))}
      </div>

      {scopeTerms.length > 0 && <section className="space-y-2">
        <h3 className="type-label text-confirmed-text">Confirmed Scope Terms</h3>
        {scopeTerms.map(term => <p key={term} className="text-sm text-body">{term}</p>)}
      </section>}

      {/* Confirmed Deliverables Checklist */}
      <div className="rounded-card border border-border bg-surface p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="type-label text-secondary">
              Confirmed deliverables ({completedCount} of {deliverables.length}{" "}
              done)
            </h3>
          </div>
          <button
            type="button"
            onClick={handleCopyChecklist}
            className="btn-ghost"
          >
            {copiedChecklist ? (
              <>
                <Check className="h-4 w-4 text-confirmed-text" aria-hidden="true" />
                Checklist copied
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                Copy checklist
              </>
            )}
          </button>
        </div>

        {deliverables.length === 0 ? (
          <p className="type-small rounded-control border border-border bg-surface-subtle p-3 text-secondary">
            To be confirmed — no explicit deliverables stated yet.
          </p>
        ) : (
          <ul className="space-y-2">
            {deliverables.map((item, idx) => (
              <li key={idx} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={item.completed}
                  onChange={() => handleToggleComplete(idx)}
                  aria-label={`Mark deliverable "${item.text}" as complete`}
                  className="h-5 w-5 shrink-0 cursor-pointer accent-brand"
                />
                <input
                  type="text"
                  aria-label={`Deliverable ${idx + 1}`}
                  value={item.text}
                  onChange={(e) =>
                    handleUpdateDeliverable(idx, e.target.value)
                  }
                  className={`min-h-[44px] w-full rounded-control border border-border-strong bg-page px-3 text-[15px] ${
                    item.completed
                      ? "text-muted line-through"
                      : "text-body"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => handleRemoveDeliverable(idx)}
                  aria-label={`Remove ${item.text}`}
                  className="btn-icon hover:text-missing-text"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-col gap-2 pt-1 sm:flex-row">
          <input
            type="text"
            aria-label="Add confirmed deliverable"
            value={newDeliverable}
            onChange={(e) => setNewDeliverable(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddDeliverable();
              }
            }}
            placeholder="Add a confirmed deliverable..."
            className="min-h-[44px] w-full rounded-control border border-border-strong bg-page px-3 text-[15px] text-body"
          />
          <button
            type="button"
            onClick={handleAddDeliverable}
            className="btn-secondary w-full shrink-0 sm:w-auto"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add
          </button>
        </div>
      </div>

      {/* Separate Optional / Pending Decisions */}
      <div className="rounded-card border border-border bg-surface-subtle p-4 space-y-2">
        <h3 className="type-label text-secondary">
          Unresolved requirements (kept out of confirmed scope)
        </h3>
        {optionalSuggestions.length === 0 ? (
          <p className="type-small text-muted">None pending.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {optionalSuggestions.map((s) => (
              <li
                key={s.id}
                className="rounded-pill border border-border bg-surface px-3 py-1 text-[13px] font-medium text-secondary"
              >
                {s.label}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-card border border-confirmed-border bg-confirmed-bg p-4 space-y-2">
        <h3 className="type-label text-confirmed-text">Confirmed Clarification Replies</h3>
        {confirmedClientDecisions.length === 0 ? (
          <p className="type-small text-secondary">No confirmed clarification replies yet.</p>
        ) : (
          <ul className="space-y-2">
            {confirmedClientDecisions.map((decision, index) => (
              <li key={`${decision.decision}-${index}`} className="text-sm text-body">
                <span className="font-medium">{decision.decision}:</span> {decision.answer}
                {(decision.source || decision.date) && <span className="block text-xs text-secondary">{[decision.source, decision.date].filter(Boolean).join(" · ")}</span>}
                {decision.quote && <blockquote className="mt-1 border-l-2 border-confirmed-border pl-2 text-xs text-secondary">“{decision.quote}”</blockquote>}
              </li>
            ))}
          </ul>
        )}
      </div>

      {approvedVersions.length > 0 && (
        <p className="rounded-control border border-border bg-surface p-3 text-sm text-ink">
          Client approval recorded for scope changes in {approvedVersions.map(v => "v" + v).join(", ")}.
          {" "}See Changes for approval evidence.
        </p>
      )}

      {/* Responsibilities, Exclusions & Notes */}
      <div className="rounded-card border border-border bg-surface p-4 space-y-4">
        <div>
          <label
            htmlFor="brief-responsibilities"
            className="type-label mb-1.5 block text-secondary"
          >
            Client responsibilities (one per line)
          </label>
          <textarea
            id="brief-responsibilities"
            rows={3}
            value={draft.clientResponsibilities.join("\n")}
            onChange={(e) =>
              onDraftChange({
                ...draft,
                clientResponsibilities: e.target.value
                  .split("\n")
                  .filter((line) => line.trim().length > 0),
              })
            }
            className="type-body w-full rounded-control border border-border-strong bg-page p-3"
          />
        </div>

        <div className="commercial-fields grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="brief-exclusions"
              className="type-label mb-1.5 block text-secondary"
            >
              Exclusions (out of scope)
            </label>
            <textarea
              id="brief-exclusions"
              rows={3}
              value={exclusions}
              onChange={(e) => onExclusionsChange(e.target.value)}
              placeholder="e.g. Paid ad spend, hosting renewals, payment gateway fees..."
              className="type-body w-full rounded-control border border-border-strong bg-page p-3"
            />
          </div>

          <div>
            <label
              htmlFor="brief-notes"
              className="type-label mb-1.5 block text-secondary"
            >
              Notes
            </label>
            <textarea
              id="brief-notes"
              rows={3}
              value={notes}
              onChange={(e) => onNotesChange(e.target.value)}
              placeholder="Internal follow-up reminders or call notes..."
              className="type-body w-full rounded-control border border-border-strong bg-page p-3"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
