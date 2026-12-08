"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Loader2,
  Mic,
  MicOff,
  RefreshCw,
  Upload,
} from "lucide-react";
import { MAX_INPUT_CHARS } from "@/lib/constants";
import type { OutputLanguage } from "@/lib/schema";
import { consolidateChatTexts } from "@/lib/chatImport";
import rawExamples from "../../data/examples.json";

export type ExampleKey = keyof typeof rawExamples;

const OUTPUT_LANGUAGES: OutputLanguage[] = [
  "English",
  "Hinglish",
  "Hindi",
  "Marathi",
];

const MIC_LOCALES: Array<{ label: string; code: string }> = [
  { label: "EN / Hinglish", code: "en-IN" },
  { label: "Hindi", code: "hi-IN" },
  { label: "Marathi", code: "mr-IN" },
];

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function formatExampleLabel(key: string): string {
  if (key.toLowerCase().includes("bakery") || key.toLowerCase().includes("web")) {
    return "Bakery website";
  }
  if (key.toLowerCase().includes("cafe") || key.toLowerCase().includes("logo")) {
    return "Cafe logo";
  }
  return key.replace(/[_-]+/g, " ");
}

interface PasteBoxProps {
  value: string;
  onChange: (next: string) => void;
  onAnalyze: () => void;
  onLoadExample: (key: ExampleKey) => void;
  isLoading: boolean;
  loadingStage?: number;
  errorMessage: string | null;
  outputLanguage?: OutputLanguage;
  onOutputLanguageChange?: (lang: OutputLanguage) => void;
  onClear?: () => void;
}

const PIPELINE_STAGES = [
  "Reading",
  "Checking quotes",
  "Building brief",
] as const;

export function PasteBox({
  value,
  onChange,
  onAnalyze,
  onLoadExample,
  isLoading,
  loadingStage = 0,
  errorMessage,
  outputLanguage = "English",
  onOutputLanguageChange,
  onClear,
}: PasteBoxProps) {
  const [isListening, setIsListening] = useState(false);
  const [micLocale, setMicLocale] = useState("en-IN");
  const [helperNotice, setHelperNotice] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const latestValueRef = useRef(value);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    latestValueRef.current = value;
  }, [value]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const exampleKeys = Object.keys(rawExamples) as ExampleKey[];
  const charCount = value.length;
  const isOverLimit = charCount > MAX_INPUT_CHARS;

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !isLoading && !isOverLimit) {
      e.preventDefault();
      onAnalyze();
    }
  }

  function handleToggleMic() {
    setHelperNotice(null);
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setHelperNotice(
        "Voice input works in Chrome and Edge. Paste or type the message in this browser."
      );
      return;
    }

    try {
      const recognition = new Ctor();
      recognition.continuous = true;
      recognition.interimResults = false;
      recognition.lang = micLocale;

      recognition.onresult = (event) => {
        let spoken = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) {
            spoken += event.results[i][0].transcript;
          }
        }
        const cleaned = spoken.trim();
        if (cleaned) {
          const current = latestValueRef.current.trim();
          const combined = current ? `${current} ${cleaned}` : cleaned;
          onChange(combined.slice(0, MAX_INPUT_CHARS));
        }
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === "not-allowed") {
          setHelperNotice(
            "Microphone permission blocked. Allow mic access in your browser address bar."
          );
        } else if (event.error !== "no-speech") {
          setHelperNotice(`Voice capture stopped (${event.error}). Try again.`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      setHelperNotice("Could not start microphone. Please try again.");
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    try {
      const texts = await Promise.all(Array.from(files).map((f) => f.text()));
      const result = consolidateChatTexts(texts);
      if (!result.consolidatedText.trim()) {
        setHelperNotice("Selected file(s) did not contain readable messages.");
        return;
      }
      const trimmed = result.consolidatedText.slice(0, MAX_INPUT_CHARS);
      onChange(trimmed);
      const wasClipped = result.consolidatedText.length > MAX_INPUT_CHARS;
      setHelperNotice(
        `Consolidated ${result.messageCount} message(s) from ${result.fileCount} file(s)${
          wasClipped ? ` (trimmed to ${MAX_INPUT_CHARS.toLocaleString()} chars)` : ""
        }.`
      );
    } catch {
      setHelperNotice("Could not read the selected chat file.");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function handleClearClick() {
    setHelperNotice(null);
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }
    if (onClear) onClear();
    else onChange("");
  }

  return (
    <section
      aria-label="Client request input"
      className="rounded-card border border-border bg-surface p-6"
    >
      {/* Top row: Label + Sample links */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <label htmlFor="client-request-input" className="type-h3">
          Client request
        </label>

        <div className="flex flex-wrap items-center gap-2">
          <span className="type-small text-muted">Try a sample:</span>
          {exampleKeys.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setHelperNotice(null);
                onLoadExample(key);
              }}
              disabled={isLoading}
              className="btn-ghost"
            >
              {formatExampleLabel(key)}
            </button>
          ))}
        </div>
      </div>

      {/* Textarea */}
      <textarea
        id="client-request-input"
        rows={6}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder='Paste a WhatsApp message, email, or chat (English, Hinglish, Hindi, or Marathi). Example: "We need a simple website for our bakery with a menu page and contact form by 15 January."'
        aria-invalid={Boolean(errorMessage) || isOverLimit}
        aria-describedby="input-meta"
        className={`type-mono-quote w-full resize-y rounded-control border bg-page p-4 text-body placeholder:font-sans placeholder:text-muted ${
          isOverLimit || errorMessage ? "border-missing-text" : "border-border-strong"
        }`}
      />

      {/* Capture utilities strip */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Mic to Speak */}
          <div className="inline-flex items-center overflow-hidden rounded-control border border-border-strong bg-surface">
            <button
              type="button"
              onClick={handleToggleMic}
              disabled={isLoading}
              aria-pressed={isListening}
              className={`inline-flex min-h-[36px] items-center gap-1.5 px-3 text-[13px] font-medium transition-colors ${
                isListening
                  ? "bg-missing-bg text-missing-text"
                  : "text-ink hover:bg-surface-subtle"
              }`}
            >
              {isListening ? (
                <>
                  <MicOff className="h-4 w-4" aria-hidden="true" />
                  Stop mic
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" aria-hidden="true" />
                  Speak
                </>
              )}
            </button>
            <select
              aria-label="Microphone language"
              value={micLocale}
              onChange={(e) => setMicLocale(e.target.value)}
              disabled={isListening}
              className="min-h-[36px] border-l border-border bg-surface px-2.5 text-[13px] text-secondary"
            >
              {MIC_LOCALES.map((loc) => (
                <option key={loc.code} value={loc.code}>
                  {loc.label}
                </option>
              ))}
            </select>
          </div>

          {/* WhatsApp / Email .txt import */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.eml,text/plain"
            multiple
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoading}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-control border border-border-strong bg-surface px-3 text-[13px] font-medium text-ink transition-colors hover:bg-surface-subtle disabled:bg-disabled-bg disabled:text-disabled-text"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Import chat (.txt)
          </button>
        </div>

        {/* Output Language */}
        {onOutputLanguageChange && (
          <div className="inline-flex items-center gap-2">
            <label
              htmlFor="output-language-select"
              className="type-small text-secondary"
            >
              Brief language
            </label>
            <select
              id="output-language-select"
              value={outputLanguage}
              onChange={(e) =>
                onOutputLanguageChange(e.target.value as OutputLanguage)
              }
              disabled={isLoading}
              className="min-h-[36px] rounded-control border border-border-strong bg-surface px-3 text-[13px] font-medium text-ink"
            >
              {OUTPUT_LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Helper notice */}
      {helperNotice && (
        <p
          role="status"
          className="type-small mt-3 rounded-control border border-border bg-surface-subtle px-3 py-2 text-secondary"
        >
          {helperNotice}
        </p>
      )}

      {/* Error alert with Retry */}
      {errorMessage && (
        <div
          role="alert"
          className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-control border border-missing-border bg-missing-bg px-4 py-3 text-[13px] font-medium text-missing-text"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {errorMessage}
          </span>
          {value.trim().length > 0 && !isOverLimit && (
            <button
              type="button"
              onClick={onAnalyze}
              disabled={isLoading}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-control border border-missing-border bg-surface px-3 text-[13px] font-semibold text-missing-text hover:bg-page"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          )}
        </div>
      )}

      {/* Staged pipeline loading indicator */}
      {isLoading && (
        <div
          role="status"
          aria-live="polite"
          className="mt-4 flex flex-wrap items-center gap-2 rounded-control border border-border bg-surface-subtle px-4 py-3 text-[13px]"
        >
          <Loader2
            className="h-4 w-4 shrink-0 animate-spin text-brand"
            aria-hidden="true"
          />
          <ol className="flex flex-wrap items-center gap-2">
            {PIPELINE_STAGES.map((stage, idx) => {
              const isCurrent = idx === loadingStage;
              const isDone = idx < loadingStage;
              return (
                <li key={stage} className="inline-flex items-center gap-2">
                  <span
                    className={
                      isCurrent
                        ? "font-semibold text-ink"
                        : isDone
                          ? "text-confirmed-text"
                          : "text-muted"
                    }
                  >
                    {stage}
                  </span>
                  {idx < PIPELINE_STAGES.length - 1 && (
                    <span className="text-muted" aria-hidden="true">
                      →
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {/* Bottom Action Bar */}
      <div
        id="input-meta"
        className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex flex-wrap items-center gap-4 text-[13px] text-muted">
          <span>Not saved or logged</span>
          <span className={isOverLimit ? "font-semibold text-missing-text" : ""}>
            {charCount.toLocaleString()} / {MAX_INPUT_CHARS.toLocaleString()} chars
          </span>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {value.length > 0 && (
            <button
              type="button"
              onClick={handleClearClick}
              disabled={isLoading}
              className="btn-secondary w-full sm:w-auto"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onAnalyze}
            disabled={isLoading || isOverLimit}
            className="btn-primary w-full sm:w-auto"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Reviewing…
              </>
            ) : (
              "Review request"
            )}
          </button>
        </div>
      </div>
    </section>
  );
}