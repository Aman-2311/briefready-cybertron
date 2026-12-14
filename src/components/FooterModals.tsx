"use client";

import { useEffect } from "react";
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
      "Stateless backend: /api/analyze processes your request in memory and discards it immediately after returning the response.",
      "Voice dictation may send audio to your browser provider for recognition. BriefReady does not directly store audio recordings. Submitted transcripts can appear in locally saved briefs.",
      "Text analysis masks recognized email and phone patterns before AI processing. This masking does not cover audio or screenshots.",
      "Browser-only history: Saved Briefs, Client Contacts, and Workspace Settings live strictly inside your browser's localStorage and can be wiped anytime in Settings.",
    ],
  },
  terms: {
    title: "Terms of Use",
    subtitle: "Built for freelancers and studios to clarify scope before quoting.",
    points: [
      "BriefReady is an auditing assistant. Always confirm final pricing, legal contracts, and delivery dates directly with your client.",
      "AI-extracted requirements are strictly verified against the exact client text; any unverified claim is automatically demoted to 'Not mentioned'.",
      "You retain 100% ownership of all pasted messages, generated briefs, and exported PDF files.",
    ],
  },
  docs: {
    title: "How BriefReady Works",
    subtitle: "Deterministic verification + 3-tier AI failover.",
    points: [
      "1. Live Guide (0 API calls): While you type, local rules flag vague terms ('modern', 'simple', 'jaldi', 'before the festival'), dates, and budgets instantly.",
      "2. 3-Tier Audit Engine: Runs Google Gemini first, fails over automatically to Groq if busy, and falls back to deterministic Rule-Only mode if offline.",
      "3. Verbatim Quote Verifier: Every Confirmed or Unclear card must match an exact substring in the original message (supporting English, Hinglish, Hindi, and Marathi).",
      "4. Live Edited PDF Export: Exports your current checked deliverables, edited questions, exclusions, and notes—not the raw first draft.",
    ],
  },
  security: {
    title: "Security safeguards",
    subtitle: "Engineering safeguards active on every request.",
    points: [
      "Prompt-injection isolation: Client text is wrapped inside untrusted <client_request> boundaries.",
      "Strict Zod schema validation on every API response before rendering.",
      "Per-IP sliding-window rate limiting and hardened HTTP security headers (X-Frame-Options, X-Content-Type-Options, Permissions-Policy).",
    ],
  },
};

export function FooterModals({ activeModal, onClose }: FooterModalsProps) {
  useEffect(() => {
    if (!activeModal) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeModal, onClose]);

  if (!activeModal) return null;

  const content = MODAL_CONTENT[activeModal];
  const Icon =
    activeModal === "docs"
      ? BookOpen
      : activeModal === "terms"
        ? FileText
        : ShieldCheck;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="footer-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onClick={onClose}
    >
      <div
        className="animate-panel w-full max-w-[520px] rounded-card border border-border bg-surface p-6 shadow-[var(--shadow-popover)]"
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
    </div>
  );
}
