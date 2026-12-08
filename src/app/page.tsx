"use client";

import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Gauge,
  Globe,
  HelpCircle,
  Info,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import {
  AuditResultSchema,
  type AuditQuestion,
  type AuditResult,
  type OutputLanguage,
} from "@/lib/schema";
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

function computeReadiness(result: AuditResult, questions: AuditQuestion[]) {
  const confirmedCount = result.items.filter(
    (i) => i.status === "Confirmed"
  ).length;
  const unclearCount = result.items.filter(
    (i) => i.status === "Unclear"
  ).length;
  const missingCount = result.items.filter(
    (i) => i.status === "Missing"
  ).length;
  const highBlockers = questions.filter((q) => q.priority === "high").length;

  const totalSignals = confirmedCount + unclearCount + missingCount;
  const rawScore =
    totalSignals === 0
      ? 0
      : Math.round((confirmedCount / (confirmedCount + unclearCount + missingCount * 1.2)) * 100);
  const score = Math.max(5, Math.min(100, rawScore));

  return {
    confirmedCount,
    unclearCount,
    missingCount,
    highBlockers,
    score,
  };
}

export default function HomePage() {
  const [inputText, setInputText] = useState("");
  const [outputLanguage, setOutputLanguage] =
    useState<OutputLanguage>("English");
  const [result, setResult] = useState<AuditResult | null>(null);
  const [liveQuestions, setLiveQuestions] = useState<AuditQuestion[]>([]);
  const [auditVersion, setAuditVersion] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);

  function handleLoadExample(key: ExampleKey) {
    const parsed = AuditResultSchema.safeParse(EXAMPLES[key]);
    if (!parsed.success) {
      setErrorMessage("Could not load example data. Schema mismatch.");
      return;
    }
    setErrorMessage(null);
    setInfoBanner("Loaded verified sample audit (0 API calls used).");
    setInputText(parsed.data.originalText);
    setResult(parsed.data);
    setLiveQuestions(parsed.data.questions);
    setAuditVersion((v) => v + 1);
  }

  function handleStartNewAnalysis() {
    setInputText("");
    setResult(null);
    setLiveQuestions([]);
    setErrorMessage(null);
    setInfoBanner(null);
    setAuditVersion((v) => v + 1);
  }

  async function handleAnalyze() {
    const trimmed = inputText.trim();
    setInfoBanner(null);

    if (trimmed.length === 0) {
      setErrorMessage(
        "Please paste, speak, or import a client message first, or load a sample above."
      );
      return;
    }
    if (trimmed.length < MIN_INPUT_CHARS) {
      setErrorMessage(
        "That message is too short to audit. Paste at least a few words."
      );
      return;
    }
    if (trimmed.length > MAX_INPUT_CHARS) {
      setErrorMessage(
        `Please keep the request under ${MAX_INPUT_CHARS.toLocaleString()} characters.`
      );
      return;
    }

    setErrorMessage(null);
    setIsLoading(true);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed, outputLanguage }),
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
        setErrorMessage(
          "Received an unexpected response format from the server."
        );
        return;
      }

      setResult(parsed.data);
      setLiveQuestions(parsed.data.questions);
      setAuditVersion((v) => v + 1);
    } catch {
      setErrorMessage(
        "Network error — could not reach the audit server. Please retry."
      );
    } finally {
      setIsLoading(false);
    }
  }

  const metrics = result ? computeReadiness(result, liveQuestions) : null;

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-slate-900">
      {/* Brand Header */}
      <header className="border-b-4 border-[#E9A06A] bg-[#203D63] text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="text-xl font-extrabold tracking-tight text-white">
                BriefReady
              </span>
              <span className="rounded-full bg-[#E9A06A]/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#E9A06A]">
                From vague requests to verified project scope
              </span>
            </div>
            <h1 className="mt-1 text-base font-medium text-[#E5EDF5] sm:text-lg">
              Turn vague requests into clear project briefs.
            </h1>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-[#E5EDF5]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#E9A06A]" aria-hidden="true" />
            Quote-Verified Evidence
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
          outputLanguage={outputLanguage}
          onOutputLanguageChange={setOutputLanguage}
          onClear={handleStartNewAnalysis}
        />

        {infoBanner && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-lg border border-[#203D63]/20 bg-[#E5EDF5] px-4 py-2.5 text-xs font-medium text-[#203D63]"
          >
            <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{infoBanner}</span>
          </div>
        )}

        {/* Helpful Empty State before first audit */}
        {!result && !isLoading && (
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#203D63]/10 bg-white p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-[#203D63]">
                1. Exact Evidence Only
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Every confirmed fact is verified word-for-word against the client message. Unverified AI claims are demoted automatically.
              </p>
            </div>
            <div className="rounded-xl border border-[#203D63]/10 bg-white p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-[#203D63]">
                2. Multilingual + Voice + Chats
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Paste English, Hinglish, Hindi, or Marathi — dictate via mic or import exported WhatsApp/email threads.
              </p>
            </div>
            <div className="rounded-xl border border-[#203D63]/10 bg-white p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-[#203D63]">
                3. Edit &amp; Export Live PDF
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Refine questions, check off confirmed deliverables, and download a branded PDF reflecting your latest edits.
              </p>
            </div>
          </div>
        )}

        {result && metrics && (
          <div className="space-y-6">
            {/* Summary Strip + Readiness Meter + Start New Analysis */}
            <div className="rounded-xl border border-[#203D63]/15 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-md bg-[#203D63] px-2.5 py-1 font-bold text-white">
                    {PROJECT_LABELS[result.projectType]}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#E5EDF5] px-2.5 py-1 font-semibold text-[#203D63]">
                    <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                    {result.detectedLanguage} → {result.outputLanguage}
                  </span>
                  <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-semibold uppercase text-slate-700">
                    Engine: {result.mode}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleStartNewAnalysis}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#203D63]/25 bg-white px-3 py-1.5 text-xs font-semibold text-[#203D63] transition hover:bg-[#E5EDF5]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Start New Analysis
                </button>
              </div>

              {/* Counts & Scope Readiness Bar */}
              <div className="mt-3 grid gap-3 sm:grid-cols-4">
                <div className="flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2">
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-emerald-700"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-lg font-extrabold leading-none text-emerald-900">
                      {metrics.confirmedCount}
                    </p>
                    <p className="text-[11px] font-semibold text-emerald-800">
                      Confirmed
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 rounded-lg border border-[#E9A06A] bg-[#E9A06A]/15 px-3 py-2">
                  <AlertTriangle
                    className="h-4 w-4 shrink-0 text-[#C26A2B]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-lg font-extrabold leading-none text-[#7A3E12]">
                      {metrics.unclearCount}
                    </p>
                    <p className="text-[11px] font-semibold text-[#7A3E12]">
                      Unclear
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 rounded-lg border border-[#203D63]/20 bg-[#E5EDF5]/60 px-3 py-2">
                  <HelpCircle
                    className="h-4 w-4 shrink-0 text-[#203D63]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-lg font-extrabold leading-none text-[#203D63]">
                      {metrics.missingCount}
                    </p>
                    <p className="text-[11px] font-semibold text-[#203D63]">
                      Missing
                    </p>
                  </div>
                </div>

                <div className="rounded-lg border border-[#203D63]/15 bg-[#F7F5F0] px-3 py-2">
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#203D63]">
                    <span className="inline-flex items-center gap-1">
                      <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
                      Scope Readiness
                    </span>
                    <span>{metrics.score}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-[#203D63] transition-all"
                      style={{ width: `${metrics.score}%` }}
                    />
                  </div>
                  <p className="mt-1 text-[10px] font-medium text-slate-600">
                    {metrics.highBlockers} high-priority blocker(s) open
                  </p>
                </div>
              </div>
            </div>

            {result.warning && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-lg border border-[#E9A06A] bg-[#E9A06A]/20 px-4 py-2.5 text-xs font-semibold text-[#7A3E12]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{result.warning}</span>
              </div>
            )}

            <ReviewPanel
              originalText={result.originalText}
              items={result.items}
            />

            <QuestionList
              questions={liveQuestions}
              onChange={setLiveQuestions}
            />

            <BriefEditor
              key={auditVersion}
              initialBrief={result.brief}
              items={result.items}
              liveQuestions={liveQuestions}
              originalText={result.originalText}
              detectedLanguage={result.detectedLanguage}
              outputLanguage={result.outputLanguage}
            />
          </div>
        )}
      </main>
    </div>
  );
}