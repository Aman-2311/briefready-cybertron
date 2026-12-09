"use client";

import { useEffect, useMemo, useState } from "react";
import {
  buildAnswerLinkPayload,
  encodeAnswerLink,
  type RawQuestionInput,
} from "@/lib/answerLink";

interface AnswerLinkModalProps {
  open: boolean;
  onClose: () => void;
  questions: RawQuestionInput[];
  onFallbackCopyWhatsApp: () => void;
}

export function AnswerLinkModal({
  open,
  onClose,
  questions,
  onFallbackCopyWhatsApp,
}: AnswerLinkModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const encoded = useMemo(() => {
    if (!open || questions.length === 0) return null;
    try {
      const payload = buildAnswerLinkPayload({ questions });
      const origin =
        typeof window !== "undefined"
          ? window.location.origin
          : "https://briefready.app";
      return encodeAnswerLink(origin, payload);
    } catch {
      return null;
    }
  }, [open, questions]);

  if (!open) return null;

  async function handleCopyLink() {
    if (!encoded) return;
    await navigator.clipboard.writeText(encoded.url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="relative z-40 mt-2 flex justify-start">
      <div
        role="dialog"
        aria-label="Share answer link"
        className="w-full max-w-sm rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 shadow-xl space-y-3"
      >
        {/* Upper half: small BriefReady logo + title + short description */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--brand)] text-[11px] font-bold text-white">
                BR
              </span>
              <span className="text-sm font-semibold text-[var(--text-ink)]">
                BriefReady Link
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-md px-2 py-0.5 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]"
            >
              ✕
            </button>
          </div>

          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            Send this link on WhatsApp so your client can tap their answers on
            their phone and send back a reply.
          </p>
        </div>

        {/* Below upper half: generated link shown in blue */}
        <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface-subtle)] px-3 py-2">
          {encoded ? (
            <p className="break-all font-mono text-xs font-medium text-blue-600 dark:text-blue-400">
              {encoded.url}
            </p>
          ) : (
            <p className="text-xs text-[var(--text-muted)]">
              Add at least one question to generate a link.
            </p>
          )}
        </div>

        {encoded?.tooLong && (
          <p className="text-[11px] text-amber-700 dark:text-amber-300">
            Link is over 3,000 chars.{" "}
            <button
              type="button"
              onClick={() => {
                onClose();
                onFallbackCopyWhatsApp();
              }}
              className="font-semibold underline"
            >
              Copy for WhatsApp instead
            </button>
          </p>
        )}

        <div className="flex items-center gap-2 pt-0.5">
          <button
            type="button"
            disabled={!encoded}
            onClick={handleCopyLink}
            className="btn-primary rounded-pill px-3.5 py-1.5 text-xs font-medium disabled:opacity-50"
          >
            {copied ? "Copied!" : "Copy link"}
          </button>

          {encoded && (
            <a
              href={encoded.url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary rounded-pill px-3.5 py-1.5 text-xs font-medium"
            >
              Preview client page
            </a>
          )}
        </div>
      </div>
    </div>
  );
}