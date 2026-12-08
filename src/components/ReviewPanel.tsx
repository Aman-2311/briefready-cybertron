"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileSearch,
  HelpCircle,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { AuditItem } from "@/lib/schema";

interface ReviewPanelProps {
  originalText: string;
  items: AuditItem[];
}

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
    if (span.start < cursor) continue; // Prevent duplicate text on overlapping spans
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

function getHighlightStyle(item: AuditItem, isActive: boolean): string {
  const activeRing = isActive
    ? "ring-2 ring-[#203D63] ring-offset-1 font-semibold"
    : "";

  if (item.category === "context") {
    return `bg-[#E5EDF5] text-[#203D63] border-b border-[#203D63]/40 ${activeRing}`;
  }
  if (item.status === "Confirmed") {
    return `bg-emerald-100 text-emerald-950 border-b border-emerald-500 ${activeRing}`;
  }
  return `bg-[#E9A06A]/35 text-[#203D63] border-b border-[#D47D3B] ${activeRing}`;
}

function EvidenceBadge({ item }: { item: AuditItem }) {
  const isVerified =
    item.quote !== null && item.start !== null && item.end !== null;

  if (isVerified) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
        Verified quote
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[#E9A06A] bg-[#E9A06A]/20 px-2 py-0.5 text-[10px] font-semibold text-[#7A3E12]">
      <ShieldAlert className="h-3 w-3" aria-hidden="true" />
      Needs review
    </span>
  );
}

export function ReviewPanel({ originalText, items }: ReviewPanelProps) {
  const [activeId, setActiveId] = useState<string | null>(null);

  const confirmed = items.filter((i) => i.status === "Confirmed");
  const unclear = items.filter((i) => i.status === "Unclear");
  const missing = items.filter((i) => i.status === "Missing");
  const segments = buildHighlightedSegments(originalText, items);

  return (
    <section
      aria-label="Original request and verified audit breakdown"
      className="grid gap-6 lg:grid-cols-12"
    >
      {/* Left: Unmodified Original Request with Verified Evidence Spans */}
      <div className="lg:col-span-5">
        <div className="sticky top-4 rounded-xl border border-[#203D63]/15 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#203D63]">
              <FileSearch className="h-4 w-4 text-[#203D63]" aria-hidden="true" />
              Original Client Request
            </h2>
            <span className="rounded bg-[#E5EDF5] px-2 py-0.5 text-[11px] font-semibold text-[#203D63]">
              Preserved verbatim
            </span>
          </div>

          <p className="mb-3 text-xs text-slate-600">
            Click any Confirmed or Unclear card on the right to spotlight its exact supporting phrase.
          </p>

          {/* Accessible Legend (Icon + Text + Color) */}
          <div className="mb-3 flex flex-wrap gap-2 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-emerald-900">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              Confirmed
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-[#E9A06A]/35 px-2 py-0.5 text-[#203D63]">
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              Unclear
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-[#E5EDF5] px-2 py-0.5 text-[#203D63]">
              Context
            </span>
          </div>

          <div className="max-h-[460px] overflow-y-auto whitespace-pre-wrap rounded-lg border border-[#203D63]/15 bg-[#F7F5F0]/70 p-4 text-sm leading-7 text-slate-900">
            {segments.map((seg, idx) =>
              seg.item ? (
                <mark
                  key={`${seg.item.id}-${idx}`}
                  onClick={() =>
                    setActiveId((prev) =>
                      prev === seg.item?.id ? null : seg.item?.id ?? null
                    )
                  }
                  className={`cursor-pointer rounded px-1 py-0.5 transition ${getHighlightStyle(
                    seg.item,
                    activeId === seg.item.id
                  )}`}
                  title={`${seg.item.status}: ${seg.item.label}`}
                >
                  {seg.text}
                </mark>
              ) : (
                <span key={idx}>{seg.text}</span>
              )
            )}
          </div>
        </div>
      </div>

      {/* Right: Confirmed / Unclear / Missing Breakdown */}
      <div className="space-y-4 lg:col-span-7">
        {/* Confirmed */}
        <div className="rounded-xl border border-emerald-200 bg-white p-4 shadow-sm">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            Confirmed Requirements ({confirmed.length})
          </h3>
          {confirmed.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-200 p-3 text-xs text-slate-500">
              No explicitly confirmed requirements yet — clarify open decisions before quoting.
            </p>
          ) : (
            <ul className="space-y-2">
              {confirmed.map((item) => {
                const isActive = activeId === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setActiveId(isActive ? null : item.id)}
                      className={`w-full rounded-lg border p-3 text-left transition ${
                        isActive
                          ? "border-[#203D63] bg-[#E5EDF5]/60"
                          : "border-slate-200 bg-slate-50/50 hover:border-emerald-300"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {item.label}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium uppercase text-slate-600">
                            {item.category}
                          </span>
                          <EvidenceBadge item={item} />
                        </div>
                      </div>
                      {item.quote && (
                        <p className="mt-1 text-xs font-medium text-emerald-800">
                          Evidence: &ldquo;{item.quote}&rdquo;
                        </p>
                      )}
                      <p className="mt-1 text-xs text-slate-600">{item.why}</p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Unclear */}
        <div className="rounded-xl border border-[#E9A06A] bg-white p-4 shadow-sm">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#7A3E12]">
            <AlertTriangle className="h-4 w-4 text-[#C26A2B]" aria-hidden="true" />
            Unclear Wording &amp; Risks ({unclear.length})
          </h3>
          {unclear.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-200 p-3 text-xs text-slate-500">
              No vague wording or scope contradictions detected.
            </p>
          ) : (
            <ul className="space-y-2">
              {unclear.map((item) => {
                const isActive = activeId === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setActiveId(isActive ? null : item.id)}
                      className={`w-full rounded-lg border p-3 text-left transition ${
                        isActive
                          ? "border-[#203D63] bg-[#E5EDF5]/60"
                          : "border-[#E9A06A]/50 bg-[#F7F5F0]/60 hover:border-[#C26A2B]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {item.label}
                        </span>
                        <EvidenceBadge item={item} />
                      </div>
                      {item.quote && (
                        <p className="mt-1 text-xs font-medium text-[#8C4615]">
                          Phrase: &ldquo;{item.quote}&rdquo;
                        </p>
                      )}
                      <p className="mt-1 text-xs text-slate-700">
                        {item.note ?? item.why}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Missing */}
        <div className="rounded-xl border border-[#203D63]/20 bg-white p-4 shadow-sm">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#203D63]">
            <HelpCircle className="h-4 w-4 text-[#203D63]" aria-hidden="true" />
            Missing Decisions ({missing.length})
          </h3>
          {missing.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-200 p-3 text-xs text-slate-500">
              All core checklist decisions were addressed.
            </p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {missing.map((item) => (
                <li
                  key={item.id}
                  className="rounded-lg border border-[#203D63]/15 bg-[#E5EDF5]/40 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-[#203D63]">
                      {item.label}
                    </span>
                    <span className="shrink-0 rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                      Not stated
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{item.why}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}