"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { openModal } from "@/lib/modalFocus";
import { createPortal } from "react-dom";
import {
  buildAnswerLinkPayload,
  encodeAnswerLink,
  type RawQuestionInput,
} from "@/lib/answerLink";

export { openModal as openAnswerDialog };

interface AnswerLinkModalProps {
  onPrepareSend: () => boolean;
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
  onPrepareSend,
}: AnswerLinkModalProps) {
  const [copied, setCopied] = useState(false);
  const [saveError, setSaveError] = useState(false);

  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    if (open && dialogRef.current) return openModal(dialogRef.current);
  }, [open]);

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
    if (!onPrepareSend()) { setSaveError(true); return; }
    setCopied(false);
    try { await navigator.clipboard.writeText(encoded.url); }
    catch { window.alert("Clipboard unavailable. Copy the link manually."); return; }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  const modal = (
    <dialog
      ref={dialogRef}
      aria-label="Share answer link"
      aria-modal="true"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto overscroll-contain rounded-2xl bg-elevated p-0 text-ink shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-xl"
    >
      <div className="answer-link-modal-panel space-y-4 p-4 sm:p-5">
        {/* Upper half: small BriefReady logo + title + short description */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 text-[11px] font-bold text-white">
                BR
              </span>
              <span className="text-base font-bold text-ink">
                BriefReady Link
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="min-h-11 min-w-11 rounded-md px-2 py-1 text-sm font-semibold text-muted hover:bg-surface-subtle hover:text-ink"
            >
              ✕
            </button>
          </div>

          <p className="text-sm leading-relaxed text-secondary">
            Send this link on WhatsApp so your client can tap their answers on
            their phone and send back a reply. Anyone with the link can read the questions and choices.
          </p>
        </div>

        {/* Below upper half: generated link shown in blue */}
        <p className="text-xs">Each send includes up to 8 questions and 5 choices plus Not sure.</p>
        {saveError && <p role="alert">Could not save the question set. Retry saving before sharing.</p>}
        <div className="rounded-lg border border-border bg-surface-subtle px-3 py-2">
          {encoded ? (
            <p className="break-all font-mono text-xs font-medium text-brand">
              {encoded.url}
            </p>
          ) : (
            <p className="text-xs text-muted">
              Add at least one question to generate a link.
            </p>
          )}
        </div>

        {encoded?.tooLong && (
          <p className="text-sm text-unclear-text">
            Link is over 3,000 chars.{" "}
            <button
              type="button"
              onClick={() => {
                onClose();
                Promise.resolve(onFallbackCopyWhatsApp()).catch(() => window.alert("Could not save or copy questions."));
              }}
              className="font-semibold underline"
            >
              Copy for WhatsApp instead
            </button>
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <button
            type="button"
            disabled={!encoded || encoded.tooLong}
            onClick={handleCopyLink}
            className="btn-primary rounded-pill px-3.5 py-1.5 text-xs font-medium"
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
    </dialog>
  );

  return typeof document === "undefined" ? null : createPortal(modal, document.body);
}
