"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  RefreshCw,
  Sparkles,
  Upload,
  User,
} from "lucide-react";
import { MAX_INPUT_CHARS } from "@/lib/constants";
import type { OutputLanguage } from "@/lib/schema";
import { consolidateChatTexts } from "@/lib/chatImport";
import {
  LIVE_GUIDE_MIN_CHARS,
  runLiveGuide,
  type LiveGuideSnapshot,
} from "@/lib/liveGuide";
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

const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;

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

function isSupportedTextFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  return (
    file.type.startsWith("text/") ||
    lower.endsWith(".txt") ||
    lower.endsWith(".md") ||
    lower.endsWith(".eml")
  );
}

function renderVaguePreview(text: string, snapshot: LiveGuideSnapshot) {
  if (snapshot.vagueHits.length === 0) return null;

  const segments: Array<{ text: string; isVague: boolean; reason?: string }> =
    [];
  let cursor = 0;

  for (const hit of snapshot.vagueHits) {
    if (hit.start < cursor || hit.end > text.length) continue;
    if (hit.start > cursor) {
      segments.push({ text: text.slice(cursor, hit.start), isVague: false });
    }
    segments.push({
      text: text.slice(hit.start, hit.end),
      isVague: true,
      reason: hit.reason,
    });
    cursor = hit.end;
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), isVague: false });
  }

  return segments;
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
  clientName?: string;
  onClientNameChange?: (name: string) => void;
  isTourTarget?: boolean;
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
  clientName = "",
  onClientNameChange,
  isTourTarget = false,
}: PasteBoxProps) {
  const [isListening, setIsListening] = useState(false);
  const [isExtractingImage, setIsExtractingImage] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [micLocale, setMicLocale] = useState("en-IN");
  const [helperNotice, setHelperNotice] = useState<string | null>(null);
  const [debouncedGuide, setDebouncedGuide] =
    useState<LiveGuideSnapshot | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const latestValueRef = useRef(value);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    latestValueRef.current = value;
  }, [value]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  // Offline 0-API Live Guide (debounced 300ms, only after 20+ chars)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedGuide(runLiveGuide(value));
    }, 300);
    return () => clearTimeout(timer);
  }, [value]);

  const liveGuide =
    value.trim().length >= LIVE_GUIDE_MIN_CHARS ? debouncedGuide : null;
  const vaguePreviewSegments = liveGuide
    ? renderVaguePreview(value, liveGuide)
    : null;

  const exampleKeys = Object.keys(rawExamples) as ExampleKey[];
  const charCount = value.length;
  const isOverLimit = charCount > MAX_INPUT_CHARS;
  const isBusy = isLoading || isExtractingImage;

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (
      (e.ctrlKey || e.metaKey) &&
      e.key === "Enter" &&
      !isBusy &&
      !isOverLimit
    ) {
      e.preventDefault();
      onAnalyze();
    }
  }

  async function extractFromImageFile(file: File) {
    if (!file.type.startsWith("image/")) {
      setHelperNotice("Please choose a PNG, JPG, or WEBP screenshot.");
      return;
    }
    if (file.size > MAX_SCREENSHOT_BYTES) {
      setHelperNotice(
        "Screenshot is larger than 5 MB. Please crop or compress it."
      );
      return;
    }

    setIsExtractingImage(true);
    setHelperNotice("Reading text from screenshot...");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/extract-image", {
        method: "POST",
        body: formData,
      });

      const data: unknown = await response.json();
      if (!response.ok) {
        const msg =
          typeof data === "object" &&
          data !== null &&
          "error" in data &&
          typeof (data as { error: unknown }).error === "string"
            ? (data as { error: string }).error
            : "Could not read text from screenshot.";
        setHelperNotice(msg);
        return;
      }

      const extracted =
        typeof data === "object" &&
        data !== null &&
        "text" in data &&
        typeof (data as { text: unknown }).text === "string"
          ? (data as { text: string }).text
          : "";

      if (!extracted.trim()) {
        setHelperNotice("No readable text found in that screenshot.");
        return;
      }

      const existing = latestValueRef.current.trim();
      const combined = existing ? `${existing}\n\n${extracted}` : extracted;
      onChange(combined.slice(0, MAX_INPUT_CHARS));
      setHelperNotice(
        "Extracted text from screenshot — check or edit below, then click Review request."
      );
    } catch {
      setHelperNotice("Network error while reading screenshot. Please retry.");
    } finally {
      setIsExtractingImage(false);
    }
  }

  async function importTextFiles(files: File[]) {
    if (files.length === 0) return;
    try {
      const texts = await Promise.all(files.map((f) => f.text()));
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
          wasClipped
            ? ` (trimmed to ${MAX_INPUT_CHARS.toLocaleString()} chars)`
            : ""
        }.`
      );
    } catch {
      setHelperNotice("Could not read the selected file.");
    }
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      await extractFromImageFile(file);
    }
    if (imageInputRef.current) imageInputRef.current.value = "";
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (files && files.length > 0) {
      await importTextFiles(Array.from(files));
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handlePaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (const item of Array.from(items)) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          void extractFromImageFile(file);
          return;
        }
      }
    }
  }

  function handleDragOver(e: React.DragEvent<HTMLElement>) {
    e.preventDefault();
    if (!isBusy) setIsDragging(true);
  }

  function handleDragLeave(e: React.DragEvent<HTMLElement>) {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDragging(false);
  }

  async function handleDrop(e: React.DragEvent<HTMLElement>) {
    e.preventDefault();
    setIsDragging(false);
    if (isBusy) return;

    const dropped = Array.from(e.dataTransfer.files);
    if (dropped.length === 0) return;

    const imageFile = dropped.find((f) => f.type.startsWith("image/"));
    if (imageFile) {
      await extractFromImageFile(imageFile);
      return;
    }

    const textFiles = dropped.filter(isSupportedTextFile);
    if (textFiles.length > 0) {
      await importTextFiles(textFiles);
      return;
    }

    setHelperNotice(
      "Drop a PNG/JPG/WEBP screenshot, or a WhatsApp (.txt), Gmail (.eml), or Notepad (.txt/.md) file."
    );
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
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`rounded-card border bg-surface p-6 transition-colors ${
        isDragging ? "border-2 border-dashed border-brand bg-brand-tint" : "border-border"
      } ${isTourTarget ? "tour-spotlight" : ""}`}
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
              disabled={isBusy}
              className="btn-ghost"
            >
              {formatExampleLabel(key)}
            </button>
          ))}
        </div>
      </div>

      {/* Optional Client Label (tags local Saved Briefs) */}
      {onClientNameChange && (
        <div className="mb-3 flex items-center gap-2">
          <User className="h-4 w-4 text-muted" aria-hidden="true" />
          <input
            type="text"
            aria-label="Client or project label (optional)"
            value={clientName}
            onChange={(e) => onClientNameChange(e.target.value)}
            placeholder="Client name or project tag (optional, e.g. Pune Bakery)"
            className="h-9 w-full max-w-[340px] rounded-control border border-border bg-page px-3 text-[13px] text-body placeholder:text-muted"
          />
        </div>
      )}

      {/* Textarea (accepts text, Ctrl+V screenshots, and drag-and-drop) */}
      <div className="relative">
        <textarea
          id="client-request-input"
          rows={6}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder='Paste text, press Ctrl+V with a screenshot, or drag & drop a WhatsApp (.txt), Gmail (.eml), or Notepad (.txt/.md) file.'
          aria-invalid={Boolean(errorMessage) || isOverLimit}
          aria-describedby="input-meta"
          className={`type-mono-quote w-full resize-y rounded-control border bg-page p-4 text-body placeholder:font-sans placeholder:text-muted ${
            isOverLimit || errorMessage
              ? "border-missing-text"
              : "border-border-strong"
          }`}
        />
        {isDragging && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-control bg-brand-tint/90 text-[14px] font-semibold text-brand">
            Drop screenshot (PNG/JPG) or WhatsApp / Gmail / Notepad file here
          </div>
        )}
      </div>

      {/* Offline Live Guide (0 API calls) */}
      {liveGuide && !isBusy && (
        <div
          aria-live="polite"
          className="animate-panel mt-3 space-y-3 rounded-control border border-border bg-surface-subtle p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-ink">
              <Sparkles className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              Live Guide — Quick hints, full review runs the AI
            </span>
            <span className="rounded-pill border border-border bg-surface px-2.5 py-0.5 text-[12px] font-semibold text-secondary">
              Likely: {liveGuide.projectLabel}
            </span>
          </div>

          {vaguePreviewSegments && (
            <div className="rounded-control border border-border bg-surface p-3">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-unclear-text">
                Vague phrases spotted ({liveGuide.vagueHits.length})
              </p>
              <p className="type-mono-quote max-h-[110px] overflow-y-auto whitespace-pre-wrap text-[13px] text-body">
                {vaguePreviewSegments.map((seg, idx) =>
                  seg.isVague ? (
                    <span
                      key={idx}
                      title={seg.reason}
                      className="vague-underline font-medium"
                    >
                      {seg.text}
                    </span>
                  ) : (
                    <span key={idx}>{seg.text}</span>
                  )
                )}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {liveGuide.factChips.map((chip, idx) => (
              <span
                key={`${chip.label}-${idx}`}
                className="rounded-pill border border-confirmed-border bg-confirmed-bg px-2.5 py-0.5 text-[12px] font-semibold text-confirmed-text"
              >
                {chip.label}
              </span>
            ))}

            {liveGuide.tensions.map((t) => (
              <span
                key={t.id}
                className="rounded-pill border border-missing-border bg-missing-bg px-2.5 py-0.5 text-[12px] font-semibold text-missing-text"
              >
                Conflict: {t.summary}
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-[12px]">
            <span className="font-semibold text-ink">
              Mentions {liveGuide.mentionedCount} of{" "}
              {liveGuide.totalKeyDecisions} key decisions
            </span>
            {liveGuide.uncoveredHints.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {liveGuide.uncoveredHints.map((hint) => (
                  <span
                    key={hint}
                    className="rounded-pill border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-secondary"
                  >
                    {hint}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Capture utilities strip */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Mic to Speak */}
          <div className="inline-flex items-center overflow-hidden rounded-control border border-border-strong bg-surface">
            <button
              type="button"
              onClick={handleToggleMic}
              disabled={isBusy}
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
              disabled={isListening || isBusy}
              className="min-h-[36px] border-l border-border bg-surface px-2.5 text-[13px] text-secondary"
            >
              {MIC_LOCALES.map((loc) => (
                <option key={loc.code} value={loc.code}>
                  {loc.label}
                </option>
              ))}
            </select>
          </div>

          {/* Screenshot Upload (AI Vision Reader) */}
          <input
            ref={imageInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleImageUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            disabled={isBusy}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-control border border-border-strong bg-surface px-3 text-[13px] font-medium text-ink transition-colors hover:bg-surface-subtle disabled:opacity-50"
          >
            {isExtractingImage ? (
              <>
                <Loader2
                  className="h-4 w-4 animate-spin text-brand"
                  aria-hidden="true"
                />
                Reading screenshot...
              </>
            ) : (
              <>
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                Upload screenshot
              </>
            )}
          </button>

          {/* WhatsApp / Gmail / Notepad import */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.eml,.md,text/plain,text/markdown"
            multiple
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isBusy}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-control border border-border-strong bg-surface px-3 text-[13px] font-medium text-ink transition-colors hover:bg-surface-subtle disabled:opacity-50"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            WhatsApp / Gmail / Note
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
              disabled={isBusy}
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
          className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-control border border-missing-border bg-missing-bg px-3.5 py-2.5 text-[13px] font-medium text-missing-text"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {errorMessage}
          </span>
          {value.trim().length > 0 && !isOverLimit && (
            <button
              type="button"
              onClick={onAnalyze}
              disabled={isBusy}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-control border border-missing-border bg-surface px-3 text-[13px] font-semibold text-missing-text hover:bg-surface-subtle"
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
          className="mt-4 flex flex-wrap items-center gap-2 rounded-control border border-border bg-surface-subtle px-3.5 py-2.5 text-[13px]"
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
          <span>
            Drag &amp; drop files • Ctrl+V screenshot • Ctrl+Enter to review
          </span>
          <span className={isOverLimit ? "font-semibold text-missing-text" : ""}>
            {charCount.toLocaleString()} / {MAX_INPUT_CHARS.toLocaleString()}{" "}
            chars
          </span>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {value.length > 0 && (
            <button
              type="button"
              onClick={handleClearClick}
              disabled={isBusy}
              className="btn-secondary w-full sm:w-auto"
            >
              Clear
            </button>
          )}

          <button
            type="button"
            onClick={onAnalyze}
            disabled={isBusy || isOverLimit}
            className="btn-primary w-full sm:w-auto"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Reviewing...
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
