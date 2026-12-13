"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  HelpCircle,
  Info,
  Pencil,
  Save,
  Trash2,
  X,
} from "lucide-react";
import type { AuditItem, AuditQuestion } from "@/lib/schema";

interface ItemDetailsDrawerProps {
  items: AuditItem[];
  activeId: string | null;
  questions: AuditQuestion[];
  onSelectId: (id: string | null) => void;
  onUpdateItem: (id: string, patch: { label: string; why: string }) => void;
  onRemoveItem: (id: string) => void;
}

function StatusBadge({ item }: { item: AuditItem }) {
  if (item.category === "context") {
    return (
      <span className="inline-flex h-6 items-center gap-1 rounded-pill border border-context-border bg-context-bg px-2.5 text-[12px] font-semibold text-context-text">
        <Info className="h-3.5 w-3.5" aria-hidden="true" />
        Context
      </span>
    );
  }
  if (
    item.status === "Confirmed" ||
    item.status === "Confirmed by client reply"
  ) {
    return (
      <span className="inline-flex h-6 items-center gap-1 rounded-pill border border-confirmed-border bg-confirmed-bg px-2.5 text-[12px] font-semibold text-confirmed-text">
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
        {item.status === "Confirmed by client reply"
          ? "Confirmed by reply"
          : "Confirmed"}
      </span>
    );
  }
  if (item.status === "Unclear") {
    return (
      <span className="inline-flex h-6 items-center gap-1 rounded-pill border border-unclear-border bg-unclear-bg px-2.5 text-[12px] font-semibold text-unclear-text">
        <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
        Unclear
      </span>
    );
  }
  return (
    <span className="inline-flex h-6 items-center gap-1 rounded-pill border border-missing-border bg-missing-bg px-2.5 text-[12px] font-semibold text-missing-text">
      <X className="h-3.5 w-3.5" aria-hidden="true" />
      Not mentioned
    </span>
  );
}

export function ItemDetailsDrawer({
  items,
  activeId,
  questions,
  onSelectId,
  onUpdateItem,
  onRemoveItem,
}: ItemDetailsDrawerProps) {
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [editWhy, setEditWhy] = useState("");

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  const activeIndex = activeId ? items.findIndex((i) => i.id === activeId) : -1;
  const activeItem = activeIndex >= 0 ? items[activeIndex] : null;
  const isEditing = Boolean(activeItem && editingItemId === activeItem.id);

  // Move focus into panel on open and restore opener focus on close
  useEffect(() => {
    if (activeItem) {
      if (!openerRef.current && document.activeElement instanceof HTMLElement) {
        openerRef.current = document.activeElement;
      }
      closeBtnRef.current?.focus();
    } else if (openerRef.current) {
      openerRef.current.focus();
      openerRef.current = null;
    }
  }, [activeItem]);

  // Keyboard navigation: Esc closes, ArrowUp / ArrowDown steps between items
  useEffect(() => {
    if (!activeItem) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        setEditingItemId(null);
        onSelectId(null);
        return;
      }

      if (isEditing) return;

      if (e.key === "ArrowDown" && items.length > 1) {
        e.preventDefault();
        const nextIdx = (activeIndex + 1) % items.length;
        onSelectId(items[nextIdx].id);
      } else if (e.key === "ArrowUp" && items.length > 1) {
        e.preventDefault();
        const prevIdx = (activeIndex - 1 + items.length) % items.length;
        onSelectId(items[prevIdx].id);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeItem, activeIndex, isEditing, items, onSelectId]);

  if (!activeItem) return null;

  const currentItem = activeItem;

  // Find a related follow-up question by quote or keyword overlap
  const linkedQuestion =
    questions.find(
      (q) =>
        (currentItem.quote &&
          q.relatedQuote &&
          q.relatedQuote.toLowerCase() === currentItem.quote.toLowerCase()) ||
        q.question.toLowerCase().includes(currentItem.label.toLowerCase()) ||
        currentItem.id.includes(q.decisionKey)
    ) ?? null;

  function handleStartEdit() {
    setEditingItemId(currentItem.id);
    setEditLabel(currentItem.label);
    setEditWhy(currentItem.note ?? currentItem.why);
  }

  function handleSaveEdit() {
    const cleanLabel = editLabel.trim();
    if (!cleanLabel) return;
    onUpdateItem(currentItem.id, {
      label: cleanLabel,
      why: editWhy.trim() || currentItem.why,
    });
    setEditingItemId(null);
  }

  function handleStep(direction: -1 | 1) {
    if (items.length <= 1) return;
    setEditingItemId(null);
    const nextIdx = (activeIndex + direction + items.length) % items.length;
    onSelectId(items[nextIdx].id);
  }

  function handleRemove() {
    setEditingItemId(null);
    const removedId = currentItem.id;
    onRemoveItem(removedId);
    onSelectId(null);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-drawer-title"
      className="fixed inset-0 z-50 flex items-end justify-end bg-black/35 md:items-stretch"
      onClick={() => onSelectId(null)}
    >
      <div
        className="animate-panel flex max-h-[85vh] w-full flex-col rounded-t-card border-t border-border bg-surface shadow-[var(--shadow-popover)] md:h-full md:max-h-none md:max-w-[440px] md:rounded-none md:border-t-0 md:border-l"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-4">
          <div className="flex items-center gap-2">
            <StatusBadge item={currentItem} />
            <span className="text-[12px] font-medium text-muted">
              {activeIndex + 1} of {items.length}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleStep(-1)}
              aria-label="Previous item (Up arrow)"
              title="Previous item (↑)"
              className="btn-icon"
            >
              <ArrowUp className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => handleStep(1)}
              aria-label="Next item (Down arrow)"
              title="Next item (↓)"
              className="btn-icon"
            >
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={() => onSelectId(null)}
              aria-label="Close details panel (Esc)"
              title="Close (Esc)"
              className="btn-icon"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {isEditing ? (
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="drawer-edit-label"
                  className="type-label mb-1 block text-secondary"
                >
                  Item title
                </label>
                <input
                  id="drawer-edit-label"
                  type="text"
                  value={editLabel}
                  onChange={(e) => setEditLabel(e.target.value)}
                  className="min-h-[42px] w-full rounded-control border border-border-strong bg-page px-3 text-[15px] text-body"
                />
              </div>

              <div>
                <label
                  htmlFor="drawer-edit-why"
                  className="type-label mb-1 block text-secondary"
                >
                  Explanation / note
                </label>
                <textarea
                  id="drawer-edit-why"
                  rows={3}
                  value={editWhy}
                  onChange={(e) => setEditWhy(e.target.value)}
                  className="type-body w-full rounded-control border border-border-strong bg-page p-3"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingItemId(null)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  className="btn-primary"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  Save changes
                </button>
              </div>
            </div>
          ) : (
            <>
              <div>
                <p className="type-label text-muted">{currentItem.category}</p>
                <h2 id="item-drawer-title" className="type-h2 mt-1">
                  {currentItem.label}
                </h2>
              </div>

              {/* Requirement evidence */}
<div className="space-y-1.5">
  <p className="type-label text-secondary">
    {currentItem.status === "Confirmed by client reply"
      ? "Client reply evidence"
      : "Verbatim evidence"}
  </p>

  {currentItem.status === "Confirmed by client reply" ? (
    <div className="space-y-2">
      <p className="type-body font-medium text-ink">
        {currentItem.answer ?? "Answer not recorded"}
      </p>

      {currentItem.replyQuote ? (
        <blockquote className="type-mono-quote rounded-control border border-border border-l-[3px] border-l-brand bg-page p-3.5 text-body">
          &ldquo;{currentItem.replyQuote}&rdquo;
        </blockquote>
      ) : (
        <p className="type-small text-muted">
          No verbatim client reply was recorded.
        </p>
      )}

      <p className="type-small text-muted">
        Source: {currentItem.source ?? "Not recorded"}
      </p>

      {currentItem.date && (
        <p className="type-small text-muted">
          Date: {currentItem.date}
        </p>
      )}

      {currentItem.quote && (
        <div className="space-y-1">
          <p className="type-label text-secondary">
            Original request
          </p>
          <blockquote className="type-mono-quote rounded-control border border-border bg-page p-3 text-body">
            &ldquo;{currentItem.quote}&rdquo;
          </blockquote>
        </div>
      )}
    </div>
  ) : currentItem.quote ? (
    <blockquote className="type-mono-quote rounded-control border border-border border-l-[3px] border-l-brand bg-page p-3.5 text-body">
      &ldquo;{currentItem.quote}&rdquo;
    </blockquote>
  ) : (
    <p className="type-small rounded-control border border-border bg-surface-subtle p-3 text-muted">
      No direct quote found in the original client message.
    </p>
  )}
</div>

              {/* Why it was flagged */}
              <div className="space-y-1.5">
                <p className="type-label text-secondary">Why this matters</p>
                <p className="type-body text-secondary">
                  {currentItem.note ?? currentItem.why}
                </p>
              </div>

              {/* Linked Suggested Question */}
              {linkedQuestion && (
                <div className="space-y-2 rounded-card border border-border bg-surface-subtle p-4">
                  <p className="type-label text-brand">
                    Linked client question
                  </p>
                  <p className="type-body font-medium text-ink">
                    {linkedQuestion.question}
                  </p>
                  {linkedQuestion.options.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {linkedQuestion.options.map((opt) => (
                        <span
                          key={opt}
                          className="rounded-pill border border-border bg-surface px-2.5 py-0.5 text-[12px] font-medium text-secondary"
                        >
                          {opt}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Actions */}
        {!isEditing && (
          <div className="flex items-center justify-between gap-2 border-t border-border bg-page px-5 py-3.5">
            <span className="text-[12px] text-muted">
              ↑/↓ switch • Esc close
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleStartEdit}
                className="btn-secondary !min-h-[36px] !px-3 !text-[13px]"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                Edit
              </button>
              <button
                type="button"
                onClick={handleRemove}
                className="btn-secondary !min-h-[36px] !px-3 !text-[13px] !text-missing-text hover:!bg-missing-bg"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Remove
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
