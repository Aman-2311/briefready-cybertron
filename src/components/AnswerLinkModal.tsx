"use client";

import { useMemo, useState } from "react";
import { buildAnswerLinkPayload, encodeAnswerLink } from "@/lib/answerLink";

interface AnswerLinkModalProps {
  open: boolean;
  onClose: () => void;
  questions: Array<{ question: string; options: string[] }>;
  onFallbackCopyWhatsApp: () => Promise<void>;
}

export function AnswerLinkModal({
  open,
  onClose,
  questions,
  onFallbackCopyWhatsApp,
}: AnswerLinkModalProps) {
  const [senderName, setSenderName] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);

  const generatedLink = useMemo(() => {
    if (!open || questions.length === 0) return null;
    try {
      const payload = buildAnswerLinkPayload({
        questions,
        from: senderName,
        whatsappNumber,
      });
      const origin =
        typeof window !== "undefined"
          ? window.location.origin
          : "https://briefready.app";
      return encodeAnswerLink(origin, payload);
    } catch {
      return null;
    }
  }, [open, questions, senderName, whatsappNumber]);

  async function handleCopyAnswerLink() {
    if (!generatedLink) return;
    await navigator.clipboard.writeText(generatedLink.url);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="answer-link-title"
        className="w-full max-w-lg space-y-4 rounded-card border border-border bg-surface p-5 shadow-[var(--shadow-popover)]"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="answer-link-title" className="type-h3">
              Create answer link
            </h2>
            <p className="type-small mt-1 text-secondary">
              Share a private, browser-generated link for the client to answer.
            </p>
          </div>
          <button type="button" onClick={onClose} className="btn-ghost" aria-label="Close">
            Close
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            type="text"
            value={senderName}
            onChange={(event) => setSenderName(event.target.value)}
            placeholder="Your name (optional)"
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
          <input
            type="tel"
            value={whatsappNumber}
            onChange={(event) => setWhatsappNumber(event.target.value)}
            placeholder="Your WhatsApp number (optional, e.g. 9198...)"
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
        </div>

        {generatedLink?.tooLong && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
            This link is {generatedLink.length} characters (over 3000) and may
            get cut off in some apps. {" "}
            <button
              type="button"
              onClick={onFallbackCopyWhatsApp}
              className="font-semibold underline"
            >
              Use Copy WhatsApp instead
            </button>
            .
          </div>
        )}

        {generatedLink && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyAnswerLink}
              className="btn-primary rounded-pill px-4 py-2 text-sm font-medium"
            >
              {copiedLink ? "Link copied!" : "Copy answer link"}
            </button>
            <a
              href={generatedLink.url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary rounded-pill px-4 py-2 text-sm font-medium"
            >
              Preview client page
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
