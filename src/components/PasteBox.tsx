"use client";

import { Sparkles, ShieldCheck, FileText, Coffee } from "lucide-react";
import { MAX_INPUT_CHARS } from "@/lib/constants";

export type ExampleKey = "bakery" | "cafeLogo";

interface PasteBoxProps {
  value: string;
  onChange: (text: string) => void;
  onAnalyze: () => void;
  onLoadExample: (key: ExampleKey) => void;
  isLoading: boolean;
  errorMessage?: string | null;
}

export function PasteBox({
  value,
  onChange,
  onAnalyze,
  onLoadExample,
  isLoading,
  errorMessage,
}: PasteBoxProps) {
  const isNearLimit = value.length > MAX_INPUT_CHARS * 0.9;

  // Allow Ctrl+Enter / Cmd+Enter to run the audit from the keyboard
  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !isLoading) {
      e.preventDefault();
      onAnalyze();
    }
  }

  return (
    <section
      aria-label="Client request input"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor="client-request"
          className="text-sm font-semibold text-slate-900"
        >
          Paste client message (WhatsApp, email, or chat)
        </label>

        {/* Pre-saved examples: 0 API calls so demos never hit rate limits */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500">Try an example:</span>
          <button
            type="button"
            onClick={() => onLoadExample("bakery")}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Bakery Website
          </button>
          <button
            type="button"
            onClick={() => onLoadExample("cafeLogo")}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          >
            <Coffee className="h-3.5 w-3.5" aria-hidden="true" />
            Cafe Logo
          </button>
        </div>
      </div>

      <textarea
        id="client-request"
        rows={4}
        maxLength={MAX_INPUT_CHARS}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        aria-invalid={Boolean(errorMessage)}
        aria-describedby="input-meta"
        placeholder='e.g. "Build a modern website for my bakery quickly with a menu page..."'
        className="w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
      />

      {/* Inline validation / error banner (never fails silently) */}
      {errorMessage && (
        <p role="alert" className="mt-2 text-xs font-medium text-rose-700">
          {errorMessage}
        </p>
      )}

      <div
        id="input-meta"
        className="mt-3 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            Stateless — not saved or logged
          </span>
          <span className={isNearLimit ? "font-semibold text-amber-700" : ""}>
            {value.length.toLocaleString()} / {MAX_INPUT_CHARS.toLocaleString()} chars
          </span>
        </div>

        <button
          type="button"
          onClick={onAnalyze}
          disabled={isLoading}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          {isLoading ? "Auditing..." : "Audit Request"}
        </button>
      </div>
    </section>
  );
}