"use client";

import { useState } from "react";
import { AlertCircle, Info, ShieldCheck } from "lucide-react";
import { AuditResultSchema, type AuditResult } from "@/lib/schema";
import { MAX_INPUT_CHARS, MIN_INPUT_CHARS } from "@/lib/constants";
import { PasteBox, type ExampleKey } from "@/components/PasteBox";
import { ReviewPanel } from "@/components/ReviewPanel";
import { QuestionList } from "@/components/QuestionList";
import { BriefEditor } from "@/components/BriefEditor";
import rawExamples from "../../data/examples.json";

const EXAMPLES: Record<ExampleKey, unknown> = rawExamples;

const PROJECT_LABELS: Record<AuditResult["projectType"], string> = {
  website: "Website",
  mobile_app: "Mobile App",
  logo_branding: "Logo & Branding",
  social_media: "Social Media Campaign",
  general: "General Project",
};

export default function HomePage() {
  const [inputText, setInputText] = useState("");
  const [result, setResult] = useState<AuditResult | null>(null);
  const [auditVersion, setAuditVersion] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);

  function handleLoadExample(key: ExampleKey) {
    // Validate even static JSON against Zod so the UI never receives broken data
    const parsed = AuditResultSchema.safeParse(EXAMPLES[key]);
    if (!parsed.success) {
      setErrorMessage("Could not load example data. Schema mismatch.");
      return;
    }
    setErrorMessage(null);
    setInfoBanner("Loaded pre-saved example (0 API calls used).");
    setInputText(parsed.data.originalText);
    setResult(parsed.data);
    setAuditVersion((v) => v + 1);
  }

async function handleAnalyze() {
    const trimmed = inputText.trim();
    setInfoBanner(null);

    if (trimmed.length === 0) {
      setErrorMessage("Please paste a client message first, or click an example above.");
      return;
    }
    if (trimmed.length < MIN_INPUT_CHARS) {
      setErrorMessage("That message is too short to audit. Paste at least a few words.");
      return;
    }
    if (trimmed.length > MAX_INPUT_CHARS) {
      setErrorMessage(`Please keep the request under ${MAX_INPUT_CHARS.toLocaleString()} characters.`);
      return;
    }

    setErrorMessage(null);
    setIsLoading(true);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed }),
      });

      const data: unknown = await response.json();

      if (!response.ok) {
        const apiError =
          typeof data === "object" &&
          data !== null &&
          "error" in data &&
          typeof (data as { error: unknown }).error === "string"
            ? (data as { error: string }).error
            : "Audit failed. Please try again.";
        setErrorMessage(apiError);
        return;
      }

      const parsed = AuditResultSchema.safeParse(data);
      if (!parsed.success) {
        setErrorMessage("Received an unexpected response format from the server.");
        return;
      }

      setResult(parsed.data);
      setAuditVersion((v) => v + 1);
    } catch {
      setErrorMessage("Network error — could not reach the audit server. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {/* Top Bar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-950">
              BriefReady
            </h1>
            <p className="text-xs text-slate-600">
              Audit vague client requests into verified facts, risks, and client questions — zero invented details.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Quote-Verified Audit
          </span>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        <PasteBox
          value={inputText}
          onChange={setInputText}
          onAnalyze={handleAnalyze}
          onLoadExample={handleLoadExample}
          isLoading={isLoading}
          errorMessage={errorMessage}
        />

        {infoBanner && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-medium text-sky-900"
          >
            <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{infoBanner}</span>
          </div>
        )}

        {result && (
          <div className="space-y-6">
            {/* Engine & Project Type Status Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-700">Detected Type:</span>
                <span className="rounded-md bg-slate-900 px-2 py-0.5 font-semibold text-white">
                  {PROJECT_LABELS[result.projectType]}
                </span>
              </div>
              <div className="text-slate-500">
                Engine mode:{" "}
                <span className="font-semibold uppercase text-slate-800">
                  {result.mode}
                </span>
              </div>
            </div>

            {result.warning && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-950"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{result.warning}</span>
              </div>
            )}

            <ReviewPanel
              originalText={result.originalText}
              items={result.items}
            />

            <QuestionList questions={result.questions} />

            {/* key={auditVersion} cleanly resets BriefEditor whenever a new audit loads */}
            <BriefEditor key={auditVersion} initialBrief={result.brief} />
          </div>
        )}
      </main>
    </div>
  );
}