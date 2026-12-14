"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  buildAnswerLinkPayload,
  encodeAnswerLink,
  type RawQuestionInput,
} from "@/lib/answerLink";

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
    if (!onPrepareSend()) { setSaveError(true); return; }
    setCopied(false);
    try { await navigator.clipboard.writeText(encoded.url); }
    catch { window.alert("Clipboard unavailable. Copy the link manually."); return; }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  const modal = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-white/25 p-4 backdrop-blur-xl"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Share answer link"
        className="answer-link-modal-panel w-full max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl"
      >
        {/* Upper half: small BriefReady logo + title + short description */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 text-[11px] font-bold text-white">
                BR
              </span>
              <span className="text-base font-bold text-slate-900">
                BriefReady Link
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-md px-2 py-1 text-sm font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              ✕
            </button>
          </div>

          <p className="text-sm leading-relaxed text-slate-700">
            Send this link on WhatsApp so your client can tap their answers on
            their phone and send back a reply.
          </p>
        </div>

        {/* Below upper half: generated link shown in blue */}
        <p className="text-xs">Each send includes up to 8 questions and 5 choices plus Not sure.</p>
        {saveError && <p role="alert">Could not save the question set. Retry saving before sharing.</p>}
        <div className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2">
          {encoded ? (
            <p className="break-all font-mono text-xs font-medium text-blue-600 dark:text-blue-400">
              {encoded.url}
            </p>
          ) : (
            <p className="text-xs text-slate-500">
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
                Promise.resolve(onFallbackCopyWhatsApp()).catch(() => window.alert("Could not save or copy questions."));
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
            disabled={!encoded || encoded.tooLong}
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

  return typeof document === "undefined" ? null : createPortal(modal, document.body);
}
