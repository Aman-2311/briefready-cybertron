"use client";

import { useEffect, useRef } from "react";
import { Check, HelpCircle, Info, X } from "lucide-react";
import type { AuditItem } from "@/lib/schema";

interface TextSegment {
  text: string;
  item: AuditItem | null;
}

function buildHighlightedSegments(
  originalText: string,
  items: AuditItem[]
): TextSegment[] {
  const validSpans = items
    .filter(
      (item): item is AuditItem & { start: number; end: number } =>
        item.start !== null &&
        item.end !== null &&
        item.start >= 0 &&
        item.end <= originalText.length &&
        item.start < item.end
    )
    .sort((a, b) => a.start - b.start || b.end - a.end);

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const span of validSpans) {
    if (span.start < cursor) continue;
    if (span.start > cursor) {
      segments.push({
        text: originalText.slice(cursor, span.start),
        item: null,
      });
    }
    segments.push({
      text: originalText.slice(span.start, span.end),
      item: span,
    });
    cursor = span.end;
  }

  if (cursor < originalText.length) {
    segments.push({ text: originalText.slice(cursor), item: null });
  }

  return segments;
}

function getHighlightClass(item: AuditItem): string {
  if (item.category === "context") return "quote-highlight-context";
  if (
    item.status === "Confirmed" ||
    item.status === "Confirmed by client reply"
  )
    return "quote-highlight-confirmed";
  return "quote-highlight-unclear";
}

function StatusChip({ item }: { item: AuditItem }) {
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
          ? "Confirmed by client reply"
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

function getQuoteBorderClass(item: AuditItem): string {
  if (item.category === "context") return "border-l-context-border";
  if (
    item.status === "Confirmed" ||
    item.status === "Confirmed by client reply"
  )
    return "border-l-confirmed-text";
  if (item.status === "Unclear") return "border-l-unclear-text";
  return "border-l-missing-text";
}

export function reviewItemIsClickable(item: AuditItem): boolean {
  return (item.start !== null && item.end !== null) || item.status === "Confirmed by client reply";
}

interface OriginalRequestPaneProps {
  originalText: string;
  items: AuditItem[];
  activeId: string | null;
  pulseTick: number;
  onSelectItem: (id: string | null) => void;
}

export function OriginalRequestPane({
  originalText,
  items,
  activeId,
  pulseTick,
  onSelectItem,
}: OriginalRequestPaneProps) {
  const quoteRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const segments = buildHighlightedSegments(originalText, items);

  useEffect(() => {
    if (!activeId) return;
    const node = quoteRefs.current[activeId];
    if (node) {
      node.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activeId, pulseTick]);

  return (
    <section
      aria-label="Original client request"
      className="rounded-card border border-border bg-surface p-6"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="type-h3">Original request</h2>
        <span className="type-small text-muted">Verbatim</span>
      </div>

      {/* Legend (icon + text + colour) */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="inline-flex h-6 items-center gap-1 rounded-pill border border-confirmed-border bg-confirmed-bg px-2.5 text-[12px] font-semibold text-confirmed-text">
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          Confirmed
        </span>
        <span className="inline-flex h-6 items-center gap-1 rounded-pill border border-unclear-border bg-unclear-bg px-2.5 text-[12px] font-semibold text-unclear-text">
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
          Unclear
        </span>
        <span className="inline-flex h-6 items-center gap-1 rounded-pill border border-context-border bg-context-bg px-2.5 text-[12px] font-semibold text-context-text">
          <Info className="h-3.5 w-3.5" aria-hidden="true" />
          Context
        </span>
      </div>

      <div className="type-mono-quote max-h-[560px] overflow-y-auto whitespace-pre-wrap rounded-control border border-border bg-page p-4 text-body">
        {segments.map((seg, idx) =>
          seg.item ? (
            <button
              key={`${seg.item.id}-${idx}-${activeId === seg.item.id ? pulseTick : 0}`}
              type="button"
              ref={(node) => {
                if (seg.item && !quoteRefs.current[seg.item.id]) {
                  quoteRefs.current[seg.item.id] = node;
                } else if (seg.item) {
                  quoteRefs.current[seg.item.id] = node;
                }
              }}
              onClick={() =>
                onSelectItem(activeId === seg.item?.id ? null : seg.item?.id ?? null)
              }
              aria-pressed={activeId === seg.item.id}
              title={`${seg.item.status}: ${seg.item.label}`}
              className={`inline cursor-pointer rounded-[3px] px-0.5 text-left ${getHighlightClass(
                seg.item
              )} ${activeId === seg.item.id ? "quote-pulse" : ""}`}
            >
              {seg.text}
            </button>
          ) : (
            <span key={idx}>{seg.text}</span>
          )
        )}
      </div>

      <p className="type-small mt-3 text-muted">
        Select any confirmed or unclear item to locate its exact quote.
      </p>
    </section>
  );
}

interface ReviewPanelProps {
  items: AuditItem[];
  activeId: string | null;
  onSelectItem: (id: string) => void;
}

export function ReviewPanel({
  items,
  activeId,
  onSelectItem,
}: ReviewPanelProps) {
  const confirmed = items.filter(
    (i) =>
      (i.status === "Confirmed" ||
        i.status === "Confirmed by client reply") &&
      i.category !== "context"
  );
  const unclear = items.filter((i) => i.status === "Unclear");
  const missing = items.filter((i) => i.status === "Missing");
  const contextItems = items.filter((i) => i.category === "context");

  function renderEvidenceCard(item: AuditItem) {
    const isActive = activeId === item.id;
    const isClickable = reviewItemIsClickable(item);

    const cardContent = (
      <div className="space-y-2 text-left">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusChip item={item} />
          <span className="type-small capitalize text-muted">{item.category}</span>
        </div>

        <p className="max-w-[72ch] text-base font-semibold text-ink">
          {item.label}
        </p>

        {item.quote && (
          <blockquote
            className={`type-mono-quote max-w-[72ch] border-l-[3px] bg-surface-subtle py-1.5 pl-3 pr-2 text-body ${getQuoteBorderClass(
              item
            )}`}
          >
            &ldquo;{item.quote}&rdquo;
          </blockquote>
        )}

        <p className="type-small max-w-[72ch] text-muted">
          {item.note ?? item.why}
        </p>
      </div>
    );

    if (isClickable) {
      return (
        <li key={item.id}>
          <button
            type="button"
            onClick={() => onSelectItem(item.id)}
            data-evidence={item.status}
            aria-pressed={isActive}
            className={`w-full rounded-card border p-4 text-left transition-colors ${
              isActive
                ? "border-brand bg-brand-tint"
                : "border-border bg-surface hover:bg-surface-subtle"
            }`}
          >
            {cardContent}
          </button>
        </li>
      );
    }

    return (
      <li
        key={item.id}
        className="rounded-card border border-border bg-surface p-4"
      >
        {cardContent}
      </li>
    );
  }

  return (
    <div className="animate-panel space-y-6">
      {/* Confirmed */}
      <section aria-label="Confirmed requirements" className="space-y-3">
        <h3 className="type-label text-secondary">
          Confirmed ({confirmed.length})
        </h3>
        {confirmed.length === 0 ? (
          <p className="type-small rounded-card border border-border bg-surface-subtle p-4 text-secondary">
            No explicit requirements confirmed yet. Clarify open decisions before quoting.
          </p>
        ) : (
          <ul className="space-y-3">{confirmed.map(renderEvidenceCard)}</ul>
        )}
      </section>

      {/* Unclear */}
      <section aria-label="Unclear wording" className="space-y-3">
        <h3 className="type-label text-secondary">
          Unclear ({unclear.length})
        </h3>
        {unclear.length === 0 ? (
          <p className="type-small rounded-card border border-border bg-surface-subtle p-4 text-secondary">
            No vague wording or scope contradictions detected.
          </p>
        ) : (
          <ul className="space-y-3">{unclear.map(renderEvidenceCard)}</ul>
        )}
      </section>

      {/* Not mentioned (Missing) */}
      <section aria-label="Not mentioned decisions" className="space-y-3">
        <h3 className="type-label text-secondary">
          Not mentioned ({missing.length})
        </h3>
        {missing.length === 0 ? (
          <p className="type-small rounded-card border border-border bg-surface-subtle p-4 text-secondary">
            All core checklist decisions were addressed.
          </p>
        ) : (
          <ul className="space-y-3">{missing.map(renderEvidenceCard)}</ul>
        )}
      </section>

      {/* Context */}
      {contextItems.length > 0 && (
        <section aria-label="Background context" className="space-y-3">
          <h3 className="type-label text-secondary">
            Context ({contextItems.length})
          </h3>
          <ul className="space-y-3">{contextItems.map(renderEvidenceCard)}</ul>
        </section>
      )}
    </div>
  );
}
