"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Check, Copy, FileDown } from "lucide-react";
import {
  AuditResultSchema,
  type AuditQuestion,
  type AuditResult,
  type BriefDraft,
  type OutputLanguage,
} from "@/lib/schema";
import { MAX_INPUT_CHARS, MIN_INPUT_CHARS } from "@/lib/constants";
import { exportBriefToPdf, type DeliverableEntry } from "@/lib/pdfExport";
import { PasteBox, type ExampleKey } from "@/components/PasteBox";
import { OriginalRequestPane, ReviewPanel } from "@/components/ReviewPanel";
import { QuestionList } from "@/components/QuestionList";
import { BriefEditor, formatBriefAsText } from "@/components/BriefEditor";
import rawExamples from "../../data/examples.json";

const EXAMPLES: Record<ExampleKey, unknown> = rawExamples;

const PROJECT_LABELS: Record<AuditResult["projectType"], string> = {
  website: "Website",
  mobile_app: "Mobile app",
  logo_branding: "Logo & branding",
  social_media: "Social media campaign",
  general: "General project",
};

type WorkbenchTab = "review" | "brief" | "questions";
type MobileTab = "original" | WorkbenchTab;

export default function HomePage() {
  const [inputText, setInputText] = useState("");
  const [outputLanguage, setOutputLanguage] =
    useState<OutputLanguage>("English");

  const [result, setResult] = useState<AuditResult | null>(null);
  const [liveQuestions, setLiveQuestions] = useState<AuditQuestion[]>([]);

  // Lifted brief state so switching tabs preserves edits and sticky bar exports live edits
  const [draft, setDraft] = useState<BriefDraft | null>(null);
  const [deliverables, setDeliverables] = useState<DeliverableEntry[]>([]);
  const [exclusions, setExclusions] = useState("");
  const [notes, setNotes] = useState("");

  // Active tabs & quote spotlighting
  const [activeTab, setActiveTab] = useState<WorkbenchTab>("review");
  const [mobileTab, setMobileTab] = useState<MobileTab>("review");
  const [activeQuoteId, setActiveQuoteId] = useState<string | null>(null);
  const [pulseTick, setPulseTick] = useState(0);

  // Request lifecycle
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [pdfSaved, setPdfSaved] = useState(false);

  // Advance pipeline stage labels while waiting on /api/analyze
  useEffect(() => {
    if (!isLoading) return;
    const t1 = setTimeout(() => setLoadingStage(1), 650);
    const t2 = setTimeout(() => setLoadingStage(2), 1400);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isLoading]);

  function hydrateResult(next: AuditResult) {
    setResult(next);
    setLiveQuestions(next.questions);
    setDraft(next.brief);
    setDeliverables(
      next.brief.confirmedDeliverables.map((text) => ({
        text,
        completed: false,
      }))
    );
    setExclusions("");
    setNotes("");
    setActiveQuoteId(null);
    setActiveTab("review");
    setMobileTab("review");
  }

  function handleLoadExample(key: ExampleKey) {
    const parsed = AuditResultSchema.safeParse(EXAMPLES[key]);
    if (!parsed.success) {
      setErrorMessage("Could not load sample data.");
      return;
    }
    setErrorMessage(null);
    setInputText(parsed.data.originalText);
    hydrateResult(parsed.data);
  }

  function handleNewRequest() {
    setInputText("");
    setResult(null);
    setLiveQuestions([]);
    setDraft(null);
    setDeliverables([]);
    setExclusions("");
    setNotes("");
    setActiveQuoteId(null);
    setErrorMessage(null);
    setActiveTab("review");
    setMobileTab("review");
  }

  function handleResetBrief() {
    if (!result) return;
    setDraft(result.brief);
    setDeliverables(
      result.brief.confirmedDeliverables.map((text) => ({
        text,
        completed: false,
      }))
    );
    setExclusions("");
    setNotes("");
  }

  function handleSelectQuote(id: string | null) {
    setActiveQuoteId(id);
    if (id) {
      setPulseTick((t) => t + 1);
    }
  }

  async function handleAnalyze() {
    const trimmed = inputText.trim();

    if (trimmed.length === 0) {
      setErrorMessage(
        "Paste, speak, or import a client message first, or try a sample above."
      );
      return;
    }
    if (trimmed.length < MIN_INPUT_CHARS) {
      setErrorMessage(
        "That message is too short to review. Paste at least a few words."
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
    setLoadingStage(0);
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
            : "Review failed. Please try again.";
        setErrorMessage(apiError);
        return;
      }

      const parsed = AuditResultSchema.safeParse(data);
      if (!parsed.success) {
        setErrorMessage("Received an unexpected response format from the server.");
        return;
      }

      hydrateResult(parsed.data);
    } catch {
      setErrorMessage("Network error. Could not reach the server. Please retry.");
    } finally {
      setIsLoading(false);
      setLoadingStage(0);
    }
  }

  async function handleCopyCurrentBrief() {
    if (!draft) return;
    try {
      const syncedBrief: BriefDraft = {
        ...draft,
        confirmedDeliverables: deliverables.map((d) => d.text),
      };
      await navigator.clipboard.writeText(
        formatBriefAsText(
          syncedBrief,
          deliverables,
          exclusions,
          notes,
          liveQuestions
        )
      );
      setCopiedBrief(true);
      setTimeout(() => setCopiedBrief(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  }

  function handleExportPdf() {
    if (!result || !draft) return;
    const syncedBrief: BriefDraft = {
      ...draft,
      confirmedDeliverables: deliverables.map((d) => d.text),
    };
    exportBriefToPdf({
      brief: syncedBrief,
      deliverables,
      questions: liveQuestions,
      items: result.items,
      originalText: result.originalText,
      exclusions,
      notes,
      detectedLanguage: result.detectedLanguage,
      outputLanguage: result.outputLanguage,
    });
    setPdfSaved(true);
    setTimeout(() => setPdfSaved(false), 2500);
  }

  const confirmedCount = result
    ? result.items.filter(
        (i) => i.status === "Confirmed" && i.category !== "context"
      ).length
    : 0;
  const unclearCount = result
    ? result.items.filter((i) => i.status === "Unclear").length
    : 0;
  const missingCount = result
    ? result.items.filter((i) => i.status === "Missing").length
    : 0;

  return (
    <div className="min-h-screen bg-page text-body">
      {/* Top Bar: 56px tall, logo left, "New request" right, nothing else */}
      <header className="h-14 border-b border-border bg-surface">
        <div className="mx-auto flex h-full max-w-[1200px] items-center justify-between px-6">
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              handleNewRequest();
            }}
            className="text-[18px] font-bold tracking-tight text-ink hover:text-brand"
          >
            BriefReady
          </a>

          <button
            type="button"
            onClick={handleNewRequest}
            className="btn-ghost"
          >
            New request
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[1200px] px-6 py-8">
        {/* Landing / Input View */}
        {!result && (
          <div className="space-y-6">
            <div className="max-w-[72ch] space-y-2">
              <h1 className="type-display">
                Turn vague requests into verified project briefs.
              </h1>
              <p className="type-body text-secondary">
                Paste a client message to separate confirmed facts, unclear wording,
                and decisions not mentioned — with verbatim quotes and zero invented details.
              </p>
            </div>

            <PasteBox
              value={inputText}
              onChange={setInputText}
              onAnalyze={handleAnalyze}
              onLoadExample={handleLoadExample}
              isLoading={isLoading}
              loadingStage={loadingStage}
              errorMessage={errorMessage}
              outputLanguage={outputLanguage}
              onOutputLanguageChange={setOutputLanguage}
              onClear={handleNewRequest}
            />
          </div>
        )}

        {/* Results Workbench */}
        <div aria-live="polite">
          {result && draft && (
            <div className="animate-panel space-y-6">
              {/* Summary Bar (plain text counts, no gauge) */}
              <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border pb-4">
                <div className="space-y-1">
                  <h1 className="type-h1">
                    {PROJECT_LABELS[result.projectType]} brief
                  </h1>
                  <p className="type-body text-secondary">
                    <span className="font-semibold text-confirmed-text">
                      {confirmedCount} confirmed
                    </span>
                    <span className="mx-2 text-muted">·</span>
                    <span className="font-semibold text-unclear-text">
                      {unclearCount} unclear
                    </span>
                    <span className="mx-2 text-muted">·</span>
                    <span className="font-semibold text-missing-text">
                      {missingCount} not mentioned
                    </span>
                  </p>
                </div>

                <p className="type-small text-muted">
                  {result.detectedLanguage} → {result.outputLanguage} ·{" "}
                  <span className="uppercase">{result.mode}</span>
                </p>
              </div>

              {/* Provider failover warning if Groq or Rule-Only ran */}
              {result.warning && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-control border border-unclear-border bg-unclear-bg px-4 py-3 text-[13px] font-medium text-unclear-text"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{result.warning}</span>
                </div>
              )}

              {/* Mobile Tab Switcher (<768px) */}
              <div
                role="tablist"
                aria-label="Mobile workbench views"
                className="flex gap-1 overflow-x-auto border-b border-border md:hidden"
              >
                {(
                  [
                    { id: "original", label: "Original" },
                    { id: "review", label: "Review" },
                    { id: "brief", label: "Brief" },
                    { id: "questions", label: `Questions (${liveQuestions.length})` },
                  ] as const
                ).map((tab) => {
                  const isSelected = mobileTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      type="button"
                      aria-selected={isSelected}
                      onClick={() => {
                        setMobileTab(tab.id);
                        if (tab.id !== "original") {
                          setActiveTab(tab.id);
                        }
                      }}
                      className={`min-h-[44px] shrink-0 border-b-2 px-3 text-[14px] font-semibold transition-colors ${
                        isSelected
                          ? "border-brand text-brand"
                          : "border-transparent text-secondary hover:text-ink"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Two-Pane Workbench (Desktop >=768px) / Single Column (Mobile) */}
              <div className="grid gap-6 md:grid-cols-12 md:items-start">
                {/* Left Pane: Original Request (Mono, highlighted) */}
                <div
                  className={`md:sticky md:top-6 md:col-span-5 ${
                    mobileTab === "original" ? "block" : "hidden md:block"
                  }`}
                >
                  <OriginalRequestPane
                    originalText={result.originalText}
                    items={result.items}
                    activeId={activeQuoteId}
                    pulseTick={pulseTick}
                    onSelectItem={handleSelectQuote}
                  />
                </div>

                {/* Right Pane: Tabs [Review | Brief | Questions] + Sticky Bottom Bar */}
                <div
                  className={`flex flex-col md:col-span-7 ${
                    mobileTab === "original" ? "hidden md:flex" : "flex"
                  }`}
                >
                  {/* Desktop Tabs */}
                  <div
                    role="tablist"
                    aria-label="Audit workbench sections"
                    className="mb-6 hidden gap-2 border-b border-border md:flex"
                  >
                    {(
                      [
                        { id: "review", label: "Review" },
                        { id: "brief", label: "Brief" },
                        {
                          id: "questions",
                          label: `Questions (${liveQuestions.length})`,
                        },
                      ] as const
                    ).map((tab) => {
                      const isSelected = activeTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          role="tab"
                          type="button"
                          aria-selected={isSelected}
                          onClick={() => {
                            setActiveTab(tab.id);
                            setMobileTab(tab.id);
                          }}
                          className={`min-h-[44px] border-b-2 px-4 text-[15px] font-semibold transition-colors ${
                            isSelected
                              ? "border-brand text-brand"
                              : "border-transparent text-secondary hover:text-ink"
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Active Panel Content */}
                  <div className="pb-24">
                    {activeTab === "review" && (
                      <ReviewPanel
                        items={result.items}
                        activeId={activeQuoteId}
                        onSelectItem={(id) => handleSelectQuote(id)}
                      />
                    )}

                    {activeTab === "brief" && (
                      <BriefEditor
                        draft={draft}
                        onDraftChange={setDraft}
                        deliverables={deliverables}
                        onDeliverablesChange={setDeliverables}
                        exclusions={exclusions}
                        onExclusionsChange={setExclusions}
                        notes={notes}
                        onNotesChange={setNotes}
                        items={result.items}
                        onReset={handleResetBrief}
                      />
                    )}

                    {activeTab === "questions" && (
                      <QuestionList
                        questions={liveQuestions}
                        onChange={setLiveQuestions}
                      />
                    )}
                  </div>

                  {/* Sticky Bottom Action Bar (Copy + Export PDF) */}
                  <div className="sticky bottom-0 z-10 mt-auto flex flex-col gap-2 rounded-card border border-border bg-surface p-3 sm:flex-row sm:items-center sm:justify-end">
                    <button
                      type="button"
                      onClick={handleCopyCurrentBrief}
                      className="btn-secondary w-full sm:w-auto"
                    >
                      {copiedBrief ? (
                        <>
                          <Check
                            className="h-4 w-4 text-confirmed-text"
                            aria-hidden="true"
                          />
                          Brief copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4" aria-hidden="true" />
                          Copy brief
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleExportPdf}
                      className="btn-primary w-full sm:w-auto"
                    >
                      {pdfSaved ? (
                        <>
                          <Check className="h-4 w-4" aria-hidden="true" />
                          PDF downloaded
                        </>
                      ) : (
                        <>
                          <FileDown className="h-4 w-4" aria-hidden="true" />
                          Export PDF
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}