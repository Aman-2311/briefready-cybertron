"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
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
import { MIC_LOCALES, type Locale } from "@/lib/voiceInput";
import { useVoiceInput } from "./useVoiceInput";
import type { OutputLanguage } from "@/lib/schema";
import { DOCUMENT_ACCEPT, LIMITS } from "@/lib/fileImport";
import { useDocumentImport, type DocumentReceiver } from "./useDocumentImport";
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

const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;

function formatExampleLabel(key: string): string {
  if (
    key.toLowerCase().includes("bakery") ||
    key.toLowerCase().includes("web")
  ) {
    return "Bakery website";
  }
  if (
    key.toLowerCase().includes("cafe") ||
    key.toLowerCase().includes("logo")
  ) {
    return "Cafe logo";
  }
  return key.replace(/[_-]+/g, " ");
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
  onImport: DocumentReceiver;
  importNotice: string;
  onAnalyze: () => void;
  onLoadExample: (key: ExampleKey) => void;
  isLoading: boolean;
  loadingStage?: number;
  errorMessage: string | null;
  requestValidationError: string | null;
  outputLanguage?: OutputLanguage;
  onOutputLanguageChange?: (lang: OutputLanguage) => void;
  onClear?: () => void;
  clientName?: string;
  onClientNameChange?: (name: string) => void;
}

const PIPELINE_STAGES = [
  "Reading",
  "Checking quotes",
  "Building brief",
] as const;

export function PasteBox({
  value,
  onChange,
  onImport,
  importNotice,
  onAnalyze,
  onLoadExample,
  isLoading,
  loadingStage = 0,
  errorMessage,
  requestValidationError,
  outputLanguage = "English",
  onOutputLanguageChange,
  onClear,
  clientName = "",
  onClientNameChange,
}: PasteBoxProps) {
  const voice = useVoiceInput(value, onChange);
  const isListening = voice.active;
  const [isExtractingImage, setIsExtractingImage] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [helperNotice, setHelperNotice] = useState<string | null>(null);
  const documents = useDocumentImport(onImport, setHelperNotice);
  const [debouncedGuide, setDebouncedGuide] =
    useState<LiveGuideSnapshot | null>(null);

  const imageBusy = useRef(false);
  useEffect(
    () => () => {
      imageBusy.current = false;
    },
    [],
  );
  const latestValueRef = useRef(value);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    latestValueRef.current = value;
  }, [value]);

  // Offline 0-API Live Guide (debounced 300ms, only after 20+ chars)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedGuide(
        value.length > MAX_INPUT_CHARS ? null : runLiveGuide(value),
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [value]);

  const liveGuide =
    value.length <= MAX_INPUT_CHARS &&
    value.trim().length >= LIVE_GUIDE_MIN_CHARS
      ? debouncedGuide
      : null;
  const vaguePreviewSegments = liveGuide
    ? renderVaguePreview(value, liveGuide)
    : null;

  const exampleKeys = Object.keys(rawExamples) as ExampleKey[];
  const charCount = value.length;
  const isOverLimit = charCount > MAX_INPUT_CHARS;
  const importing = isLoading || isExtractingImage || documents.reading;
  const isBusy = importing || isListening;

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
    if (voice.busy() || documents.busy() || imageBusy.current || isLoading)
      return;
    if (!file.type.startsWith("image/")) {
      setHelperNotice("Please choose a PNG, JPG, or WEBP screenshot.");
      return;
    }
    if (file.size > MAX_SCREENSHOT_BYTES) {
      setHelperNotice(
        "Screenshot is larger than 5 MB. Please crop or compress it.",
      );
      return;
    }

    imageBusy.current = true;
    setIsExtractingImage(true);
    setHelperNotice("Reading text from screenshot...");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/extract-image", {
        method: "POST",
        body: formData,
        signal: AbortSignal.timeout(35000),
      });

      const data: unknown = await response.json();
      if (!imageBusy.current) return;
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
      if (combined.length > LIMITS.chars)
        return setHelperNotice(
          "Preview exceeds 100,000 characters. Split the screenshot.",
        );
      onChange(combined);
      setHelperNotice(
        "Extracted text from screenshot — check or edit the conversation, then click Review request.",
      );
    } catch {
      setHelperNotice("Network error while reading screenshot. Please retry.");
    } finally {
      imageBusy.current = false;
      setIsExtractingImage(false);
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
    if (
      files &&
      files.length > 0 &&
      !isBusy &&
      !voice.busy() &&
      !imageBusy.current
    ) {
      await documents.read(Array.from(files));
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handlePaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    if (isBusy) return;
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

    if (voice.busy() || imageBusy.current) return;
    if (dropped.length === 1 && dropped[0].type.startsWith("image/")) {
      await extractFromImageFile(dropped[0]);
      return;
    }
    await documents.read(dropped);
  }

  function handleClearClick() {
    setHelperNotice(null);
    if (onClear) onClear();
    else voice.edit("");
  }

  return (
    <section
      aria-label="Client request input"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`composer rounded-card border bg-surface transition-colors ${
        isDragging
          ? "border-2 border-dashed border-brand bg-brand-tint"
          : "border-border"
      }`}
    >
      <div className="compose-grid">
        <div className="writing">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <label htmlFor="client-request-input" className="type-h3">
              Client conversation
            </label>
          </div>

          {/* Optional Client Label (tags local Saved Briefs) */}
          {onClientNameChange && (
            <label className="client-field">
              <User className="h-4 w-4 text-muted" aria-hidden="true" />
              Client name
              <input
                type="text"
                aria-label="Client name or project label (optional)"
                value={clientName}
                onChange={(e) => onClientNameChange(e.target.value)}
                placeholder="Optional"
                className="h-9 w-full max-w-[340px] rounded-control border border-border bg-page px-3 text-[13px] text-body placeholder:text-muted"
              />
            </label>
          )}

          {/* Textarea (accepts text, Ctrl+V screenshots, and drag-and-drop) */}
          <p id="image-privacy" className="type-small text-secondary">
            Screenshots are sent to Gemini through the server without masking.
          </p>
          <div className="relative">
            <textarea
              id="client-request-input"
              readOnly={documents.reading}
              rows={6}
              value={value}
              onChange={(e) => voice.edit(e.target.value)}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              placeholder="Paste a chat or email, or describe the project in your own words…"
              aria-invalid={Boolean(requestValidationError) || isOverLimit}
              aria-describedby={`image-privacy input-meta${requestValidationError ? " request-validation-error" : ""}${isOverLimit ? " request-over-limit-error" : ""}`}
              className={`type-mono-quote w-full resize-y rounded-control border bg-page p-4 text-body placeholder:font-sans placeholder:text-muted ${
                isOverLimit || requestValidationError || errorMessage
                  ? "border-missing-text"
                  : "border-border-strong"
              }`}
            />
            {isDragging && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-control bg-brand-tint/90 text-[14px] font-semibold text-brand">
                Drop PDF, TXT, EML or MD files, or one screenshot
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
                  <Sparkles
                    className="h-3.5 w-3.5 text-brand"
                    aria-hidden="true"
                  />
                  Live Guide — Quick hints, full review runs the AI
                </span>
                <span className="rounded-pill border border-border bg-surface px-2.5 py-0.5 text-[12px] font-semibold text-secondary">
                  Likely: {liveGuide.projectLabel}
                </span>
              </div>

              {vaguePreviewSegments && (
                <div className="rounded-control border border-border bg-surface p-3">
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-unclear-text">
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
                      ),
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
                        className="rounded-pill border border-border bg-surface px-2.5 py-0.5 text-xs font-medium text-secondary"
                      >
                        {hint}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          <div id="input-meta">
            <span>Ctrl+V screenshot · Ctrl+Enter to review</span>
            <span
              className={isOverLimit ? "font-semibold text-missing-text" : ""}
            >
              {charCount.toLocaleString()} / {MAX_INPUT_CHARS.toLocaleString()}{" "}
              chars
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="type-small text-muted">Try a sample</span>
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
        <div className="capture">
          {/* Local document import */}
          <input
            ref={fileInputRef}
            type="file"
            accept={DOCUMENT_ACCEPT}
            multiple
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isBusy}
            className="drop-zone inline-flex min-h-[36px] items-center gap-1.5 rounded-control border border-border-strong bg-surface px-3 text-[13px] font-medium text-ink transition-colors hover:bg-surface-subtle"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <strong>
              {documents.reading
                ? "Importing…"
                : isDragging
                  ? "Drop files here"
                  : "Drop documents or browse files"}
            </strong>
            <span>PDF · TXT · EML · MD</span>
            <span>
              Up to {LIMITS.files} files · {LIMITS.bytes / 1048576} MB each
            </span>
            {value.trim() && <strong>Import replaces the current draft</strong>}
            <span>Local PDF extraction · {LIMITS.pages} pages max</span>
          </button>

          <div className="capture-card">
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
              aria-describedby="image-privacy"
              onClick={() => imageInputRef.current?.click()}
              disabled={isBusy}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-control border border-border-strong bg-surface px-3 text-[13px] font-medium text-ink transition-colors hover:bg-surface-subtle"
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

            <p>Paste or drop one PNG, JPEG or WebP · 5 MB max</p>
          </div>
          <div className="capture-card">
            {/* Mic to Speak */}
            <div className="voice-controls">
              <button
                type="button"
                onClick={() => {
                  if (documents.busy() || imageBusy.current) return;
                  setHelperNotice(null);
                  voice.toggle();
                }}
                disabled={importing || voice.status.phase === "stopping"}
                aria-label={
                  isListening ? "Stop recording" : "Start voice dictation"
                }
                aria-describedby="voice-guidance voice-status"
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
                    {voice.status.phase === "stopping"
                      ? "Stopping…"
                      : "Stop recording"}
                  </>
                ) : (
                  <>
                    <Mic className="h-4 w-4" aria-hidden="true" />
                    Start voice dictation
                  </>
                )}
              </button>
              <select
                aria-label="Microphone language"
                value={voice.locale}
                onChange={(e) => voice.setLocale(e.target.value as Locale)}
                disabled={isBusy}
                className="min-h-[36px] border-l border-border bg-surface px-2.5 text-[13px] text-secondary"
              >
                {MIC_LOCALES.map((loc) => (
                  <option key={loc.code} value={loc.code}>
                    {loc.label}
                  </option>
                ))}
              </select>
            </div>

            <p
              id="voice-status"
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className={
                voice.status.phase === "error"
                  ? "text-missing-text"
                  : "text-ink"
              }
            >
              {voice.status.message}
              {voice.suggestion && (
                <span className="block">
                  Recent speech · Suggested language · {voice.suggestion}
                </span>
              )}
            </p>
            <p id="voice-guidance" className="type-small mt-3 text-secondary">
              Hinglish is best-effort. Stop to switch languages. Your browser
              may send audio to its speech provider. BriefReady does not store
              recordings.
            </p>
          </div>
        </div>
      </div>
      {requestValidationError && (
        <p
          id="request-validation-error" role="alert"
          className="mt-3 text-missing-text"
        >
          {requestValidationError}
        </p>
      )}
      {isOverLimit && (
        <p
          id="request-over-limit-error"
          role="alert"
          className="text-missing-text"
        >
          Edit the preview down to {MAX_INPUT_CHARS.toLocaleString()} characters
          before analysis.
        </p>
      )}
      {(helperNotice || importNotice) && (
        <p
          role="status"
          className="type-small mt-3 rounded-control border border-border bg-surface-subtle px-3 py-2 text-secondary"
        >
          {helperNotice || importNotice}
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
      <div className="compose-actions">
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

        <p className="type-small text-secondary">
          Submitted text may be sent to configured AI providers.
        </p>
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
              <>
                Review request <ArrowRight size={17} aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
