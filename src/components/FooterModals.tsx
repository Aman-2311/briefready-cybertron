"use client";

import { useLayoutEffect, useRef } from "react";
import { openModal } from "@/lib/modalFocus";
import { BookOpen, FileText, ShieldCheck, X } from "lucide-react";

export type FooterModalType = "privacy" | "terms" | "docs" | "security" | null;

interface FooterModalsProps {
  activeModal: FooterModalType;
  onClose: () => void;
}

const MODAL_CONTENT: Record<
  Exclude<FooterModalType, null>,
  { title: string; subtitle: string; points: string[] }
> = {
  privacy: {
    title: "Privacy and data handling",
    subtitle: "Your client messages never touch a BriefReady database.",
    points: [
      "PDF text extraction runs in your browser. When you submit the edited text for analysis, it may be sent to configured AI providers.",
      "Submitted analysis text and scope baselines may be processed by Gemini or Groq. Provider retention policies apply.",
      "Voice dictation may send audio to your browser provider for recognition. BriefReady does not directly store audio recordings. Submitted transcripts can appear in locally saved briefs.",
      "Email and phone masking is best-effort. Screenshots go to Gemini without masking. Recorded approvals are manual records, not verified signatures.",
      "Projects, contacts and preferences use browser storage. Clearing projects in Settings keeps contacts and preferences. JSON backups are unencrypted.",
    ],
  },
  terms: {
    title: "Terms of Use",
    subtitle: "Built for freelancers and studios to clarify scope before quoting.",
    points: [
      "BriefReady is an auditing assistant. Always confirm final pricing, legal contracts, and delivery dates directly with your client.",
      "Check suggested requirements against the original request. AI analysis can miss details or misinterpret the client.",
      "You retain 100% ownership of all pasted messages, generated briefs, and exported PDF files.",
    ],
  },
  docs: {
    title: "How BriefReady Works",
    subtitle: "Deterministic verification + 3-tier AI failover.",
    points: [
      "1. Live Guide (0 API calls): While you type, local rules flag vague terms ('modern', 'simple', 'jaldi', 'before the festival'), dates, and budgets instantly.",
      "2. 3-Tier Audit Engine: Runs Google Gemini first, fails over automatically to Groq if busy, and falls back to deterministic Rule-Only mode when both providers fail.",
      "3. Verbatim Quote Verifier: Every Confirmed or Unclear card must match an exact substring in the original message (supporting English, Hinglish, Hindi, and Marathi).",
      "4. Live Edited PDF Export: Exports your current checked deliverables, edited questions, exclusions, and notes—not the raw first draft.",
    ],
  },
  security: {
    title: "Security safeguards",
    subtitle: "Engineering safeguards active on every request.",
    points: [
      "Providers are instructed to treat imported content as data. Check interpretations against the original evidence.",
      "Structured audit and scope responses are checked before use.",
      "Rate limits apply separately on each server instance.",
    ],
  },
};

export function FooterModals({ activeModal, onClose }: FooterModalsProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const open = Boolean(activeModal);
  useLayoutEffect(() => {
    if (open && dialogRef.current) return openModal(dialogRef.current);
  }, [open]);

  if (!activeModal) return null;

  const content = MODAL_CONTENT[activeModal];
  const Icon =
    activeModal === "docs"
      ? BookOpen
      : activeModal === "terms"
        ? FileText
        : ShieldCheck;

  return (
    <dialog ref={dialogRef}
      aria-modal="true"
      aria-labelledby="footer-modal-title"
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-4 text-body backdrop:bg-black/45 open:flex open:items-center open:justify-center"
      onCancel={onClose}
      onClick={onClose}
    >
      <div
        className="animate-panel max-h-full overflow-y-auto w-full max-w-[520px] rounded-card border border-border bg-surface p-6 shadow-[var(--shadow-popover)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-control bg-brand-tint text-brand">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 id="footer-modal-title" className="type-h3">
                {content.title}
              </h2>
              <p className="type-small text-muted">{content.subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="btn-icon"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ul className="mt-4 space-y-2.5 border-t border-border pt-4">
          {content.points.map((point) => (
            <li
              key={point}
              className="type-small flex items-start gap-2.5 text-secondary"
            >
              <span
                aria-hidden="true"
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-pill bg-brand"
              />
              <span>{point}</span>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex justify-end">
          <button type="button" onClick={onClose} className="btn-primary">
            Got it
          </button>
        </div>
      </div>
    </dialog>
  );
}
