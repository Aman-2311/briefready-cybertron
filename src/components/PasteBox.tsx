"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  FileText,
  Globe,
  Loader2,
  Mic,
  MicOff,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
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

// Typed browser Web Speech API interfaces (avoids `any`)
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
    return "Bakery Website";
  }
  if (key.toLowerCase().includes("cafe") || key.toLowerCase().includes("logo")) {
    return "Cafe Logo";
  }
  return key.replace(/[_-]+/g, " ");
}

interface PasteBoxProps {
  value: string;
  onChange: (next: string) => void;
  onAnalyze: () => void;
  onLoadExample: (key: ExampleKey) => void;
  isLoading: boolean;
  errorMessage: string | null;
  outputLanguage?: OutputLanguage;
  onOutputLanguageChange?: (lang: OutputLanguage) => void;
  onClear?: () => void;
}

export function PasteBox({
  value,
  onChange,
  onAnalyze,
  onLoadExample,
  isLoading,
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
        "Voice input works in Chrome and Edge. Please type or paste your message in this browser."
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
            "Microphone permission blocked — allow mic access in your browser address bar."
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
      className="rounded-xl border border-[#203D63]/15 bg-white p-5 shadow-sm"
    >
      {/* Top Toolbar: Label + Sample Loaders */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor="client-request-input"
          className="text-sm font-bold text-[#203D63]"
        >
          Paste, speak, or import a client request (English, Hinglish, Hindi, Marathi)
        </label>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-slate-500">Load sample:</span>
          {exampleKeys.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setHelperNotice(null);
                onLoadExample(key);
              }}
              disabled={isLoading}
              className="inline-flex items-center gap-1 rounded-md border border-[#203D63]/20 bg-[#E5EDF5]/60 px-2.5 py-1 text-xs font-semibold text-[#203D63] transition hover:bg-[#E5EDF5] disabled:opacity-50"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              {formatExampleLabel(key)}
            </button>
          ))}
        </div>
      </div>

      {/* Main Textarea */}
      <textarea
        id="client-request-input"
        rows={5}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder='e.g. "Mujhe apne restaurant ke liye modern website chahiye, Swiggy jaisa but simpler, menu aur food ordering ke saath — before the festival."'
        aria-invalid={Boolean(errorMessage) || isOverLimit}
        className={`w-full resize-y rounded-lg border bg-[#F7F5F0]/40 p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none ${
          isOverLimit || errorMessage
            ? "border-rose-400 focus:border-rose-600"
            : "border-slate-300 focus:border-[#203D63]"
        }`}
      />

      {/* Capture Tools Strip: Mic + WhatsApp/Email Import + Output Language */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#203D63]/10 bg-[#F7F5F0] px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          {/* Mic to Speak */}
          <div className="inline-flex items-center overflow-hidden rounded-lg border border-[#203D63]/20 bg-white">
            <button
              type="button"
              onClick={handleToggleMic}
              disabled={isLoading}
              aria-pressed={isListening}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold transition ${
                isListening
                  ? "bg-rose-600 text-white"
                  : "text-[#203D63] hover:bg-[#E5EDF5]"
              }`}
            >
              {isListening ? (
                <>
                  <MicOff className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
                  Stop Mic
                </>
              ) : (
                <>
                  <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                  Speak
                </>
              )}
            </button>
            <select
              aria-label="Microphone language"
              value={micLocale}
              onChange={(e) => setMicLocale(e.target.value)}
              disabled={isListening}
              className="border-l border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 focus:outline-none"
            >
              {MIC_LOCALES.map((loc) => (
                <option key={loc.code} value={loc.code}>
                  {loc.label}
                </option>
              ))}
            </select>
          </div>

          {/* WhatsApp / Email .txt Import */}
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
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#203D63]/20 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#203D63] transition hover:bg-[#E5EDF5] disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Import WhatsApp / Email (.txt)
          </button>
        </div>

        {/* Output Language Selector */}
        {onOutputLanguageChange && (
          <div className="inline-flex items-center gap-1.5">
            <Globe className="h-3.5 w-3.5 text-[#203D63]" aria-hidden="true" />
            <label
              htmlFor="output-language-select"
              className="text-xs font-semibold text-[#203D63]"
            >
              Brief language:
            </label>
            <select
              id="output-language-select"
              value={outputLanguage}
              onChange={(e) =>
                onOutputLanguageChange(e.target.value as OutputLanguage)
              }
              disabled={isLoading}
              className="rounded-md border border-[#203D63]/20 bg-white px-2 py-1 text-xs font-medium text-slate-800 focus:border-[#203D63] focus:outline-none"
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

      {/* Helper Notice (Mic / Chat Import feedback) */}
      {helperNotice && (
        <p
          role="status"
          className="mt-2.5 rounded-md border border-[#203D63]/15 bg-[#E5EDF5] px-3 py-1.5 text-xs font-medium text-[#203D63]"
        >
          {helperNotice}
        </p>
      )}

      {/* Error Alert with Retry */}
      {errorMessage && (
        <div
          role="alert"
          className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
        >
          <span className="inline-flex items-center gap-1.5">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {errorMessage}
          </span>
          {value.trim().length > 0 && !isOverLimit && (
            <button
              type="button"
              onClick={onAnalyze}
              disabled={isLoading}
              className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-white px-2.5 py-1 text-xs font-semibold text-rose-800 hover:bg-rose-100"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              Retry
            </button>
          )}
        </div>
      )}

      {/* Bottom Action Bar */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1 font-medium text-[#203D63]">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            Stateless &amp; PII-masked
          </span>
          <span
            className={
              isOverLimit ? "font-semibold text-rose-700" : "text-slate-500"
            }
          >
            {charCount.toLocaleString()} / {MAX_INPUT_CHARS.toLocaleString()} chars
          </span>
        </div>

        <div className="flex items-center gap-2">
          {value.length > 0 && (
            <button
              type="button"
              onClick={handleClearClick}
              disabled={isLoading}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          )}

          <button
            type="button"
            onClick={onAnalyze}
            disabled={isLoading || isOverLimit}
            className="inline-flex items-center gap-2 rounded-lg bg-[#203D63] px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#182F4D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#203D63] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Auditing Request...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 text-[#E9A06A]" aria-hidden="true" />
                Analyse a Request
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}